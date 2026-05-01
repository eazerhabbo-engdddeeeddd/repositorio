import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { reservationService } from '../../services/reservation.service.js';
import { paymentGateway } from '../../services/gateway/index.js';
import { optionalAuthMiddleware, authMiddleware } from '../../middlewares/auth.middleware.js';
import { isCpfBanned } from '../../services/cpf-ban.service.js';
import { calcularTotais } from '../../services/preco.service.js';
import { env } from '../../config/env.js';

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Cookie name para o carrinho deste evento */
function nomeCookiePedido(eventoSlug: string): string {
  return `cp_pedido_${eventoSlug}`;
}

/**
 * Verifica que o cookie do carrinho coincide com o pedidoId da URL.
 * Retorna false e envia 403 se inválido.
 */
async function validarCookiePedido(
  request: any,
  reply: any,
  pedidoId: string
): Promise<boolean> {
  // Buscar slug do evento a partir do pedido
  const pedidoSlug = await prisma.pedido.findUnique({
    where: { id: pedidoId },
    select: { evento: { select: { slug: true } } },
  });
  if (!pedidoSlug) {
    await reply.status(404).send({ error: 'Pedido não encontrado', statusCode: 404 });
    return false;
  }
  const cookieName = nomeCookiePedido(pedidoSlug.evento.slug);
  const cookieVal = request.cookies[cookieName];
  if (cookieVal !== pedidoId) {
    await reply.status(403).send({ error: 'Acesso negado ao carrinho', statusCode: 403 });
    return false;
  }
  return true;
}

function validarCPF(cpf: string): boolean {
  const c = cpf.replace(/\D/g, '');
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  let soma = 0;
  for (let i = 0; i < 9; i++) soma += parseInt(c[i]) * (10 - i);
  let r = (soma * 10) % 11;
  if (r === 10 || r === 11) r = 0;
  if (r !== parseInt(c[9])) return false;
  soma = 0;
  for (let i = 0; i < 10; i++) soma += parseInt(c[i]) * (11 - i);
  r = (soma * 10) % 11;
  if (r === 10 || r === 11) r = 0;
  return r === parseInt(c[10]);
}

function calcularIdade(dataNascimento: Date): number {
  const hoje = new Date();
  let idade = hoje.getFullYear() - dataNascimento.getFullYear();
  if (
    hoje.getMonth() < dataNascimento.getMonth() ||
    (hoje.getMonth() === dataNascimento.getMonth() && hoje.getDate() < dataNascimento.getDate())
  ) idade--;
  return idade;
}

// Recalcula e persiste valorBruto/valorDesconto/valorFinal do Pedido com base nas inscrições ativas
async function recalcularTotaisPedido(pedidoId: string, tx?: any): Promise<void> {
  const db = tx ?? prisma;
  const pedido = await db.pedido.findUnique({
    where: { id: pedidoId },
    include: {
      inscricoes: {
        where: { status: { notIn: ['CANCELADA', 'EXPIRADA'] } },
        select: { valorInscricao: true, valorDesconto: true, valorExtras: true, valorFinal: true },
      },
      cupom: { select: { tipo: true, valor: true } },
    },
  });
  if (!pedido) return;

  const valorBruto = pedido.inscricoes.reduce((s: number, i: any) => s + i.valorInscricao + i.valorExtras, 0);

  let valorDesconto = 0;
  if (pedido.cupom) {
    valorDesconto = pedido.cupom.tipo === 'PORCENTAGEM'
      ? Math.floor(valorBruto * (pedido.cupom.valor / 100))
      : pedido.cupom.valor;
  }

  const subtotalComDesconto = Math.max(0, valorBruto - valorDesconto);
  const valorTaxaServico = Math.ceil(subtotalComDesconto * 0.10);
  const valorFinal = subtotalComDesconto + valorTaxaServico;

  await db.pedido.update({
    where: { id: pedidoId },
    data: { valorBruto, valorDesconto, valorFinal },
  });
}

// ─── Schemas Zod ─────────────────────────────────────────────────────────────

const beneficiarioSchema = z.object({
  nome: z.string().min(3, 'Nome deve ter pelo menos 3 caracteres'),
  email: z.string().email('Email inválido'),
  cpf: z.string().length(11, 'CPF deve ter 11 dígitos'),
  dataNascimento: z.string().transform((s) => new Date(s)),
  telefone: z.string().min(10, 'Telefone inválido'),
  sexo: z.string().default('NAO_INFORMAR'),
  cidade: z.string().min(2).optional(),
  estado: z.string().length(2).optional(),
});

const adicionarInscricaoSchema = z.object({
  categoriaId: z.string().min(1),
  beneficiario: beneficiarioSchema,
  kitId: z.string().optional(),
  kitSelecoes: z.record(z.string()).optional(), // itemKitId → tamanho
  extrasSelecao: z.array(z.object({ itemId: z.string(), tamanho: z.string().optional() })).optional().default([]),
  vincularCpfAoCadastro: z.boolean().optional(),
});

const checkoutSchema = z.object({
  metodoPagamento: z.enum(['PIX', 'CARTAO_CREDITO']),
  tokenCartao: z.string().optional(),
  parcelas: z.number().min(1).max(12).default(1),
});

export async function pedidosRoutes(app: FastifyInstance) {

  /**
   * POST /api/pedidos/iniciar
   * Cria um Pedido RASCUNHO para o evento. Auth opcional (preenche compradorId se logado).
   */
  app.post(
    '/iniciar',
    { preHandler: [optionalAuthMiddleware], config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const { eventoId } = z.object({ eventoId: z.string().min(1) }).parse(request.body);
      const usuarioId = (request as any).usuario?.id ?? null;

      const evento = await prisma.evento.findUnique({
        where: { id: eventoId },
        select: { id: true, status: true, dataEncerramentoInscricoes: true },
      });
      if (!evento) return reply.status(404).send({ error: 'Evento não encontrado', statusCode: 404 });

      const statusPermitidos = ['PRE_VENDA', 'INSCRICOES_ABERTAS', 'ULTIMAS_UNIDADES'];
      if (!statusPermitidos.includes(evento.status)) {
        return reply.status(400).send({ error: 'Evento não está aberto para inscrições', statusCode: 400 });
      }

      if (evento.dataEncerramentoInscricoes && evento.dataEncerramentoInscricoes <= new Date()) {
        return reply.status(409).send({ error: 'Inscrições encerradas', code: 'INSCRICOES_ENCERRADAS', statusCode: 409 });
      }

      const expiraEm = new Date(Date.now() + env.TEMPO_RESERVA_MINUTOS * 60_000);

      const pedido = await prisma.pedido.create({
        data: {
          eventoId,
          compradorId: usuarioId,
          expiraEm,
        },
        include: { evento: { select: { slug: true } } },
      });

      // Definir cookie de ownership.
      // Nota de segurança: httpOnly: false (desvio intencional da spec original) permite que o
      // frontend leia o pedidoId via document.cookie para restaurar o carrinho após refresh.
      // CSRF é mitigado por SameSite=Lax. O risco XSS é aceito: o cookie é um ID opaco que
      // só é válido para acessar o próprio carrinho do usuário — sem privilegios elevados.
      const cookieName = nomeCookiePedido(pedido.evento.slug);
      reply.setCookie(cookieName, pedido.id, {
        httpOnly: false,
        secure: env.COOKIE_SECURE,
        sameSite: 'lax',
        path: '/',
        expires: expiraEm,
      });

      return reply.status(201).send({ pedidoId: pedido.id, expiraEm: pedido.expiraEm, eventoSlug: pedido.evento.slug });
    }
  );

  /**
   * GET /api/pedidos/:pedidoId
   * Retorna pedido com inscrições, totais e status.
   */
  app.get(
    '/:pedidoId',
    { preHandler: [optionalAuthMiddleware] },
    async (request, reply) => {
      const { pedidoId } = request.params as { pedidoId: string };
      const usuarioId = (request as any).usuario?.id ?? null;

      const pedido = await prisma.pedido.findUnique({
        where: { id: pedidoId },
        include: {
          inscricoes: {
            where: { status: { notIn: ['CANCELADA', 'EXPIRADA'] } },
            select: {
              id: true, nomeAtleta: true, email: true, cpf: true,
              categoriaId: true, valorInscricao: true, valorDesconto: true,
              valorExtras: true, valorFinal: true, status: true,
              kitId: true, tamanhoKit: true,
              categoria: { select: { id: true, nome: true, distancia: true } },
            },
          },
          pagamento: { select: { id: true, status: true, metodoPagamento: true, pixQrCode: true, pixQrCodeBase64: true, pixCopiaECola: true, pixExpiresEm: true, valor: true } },
        },
      });

      if (!pedido) return reply.status(404).send({ error: 'Pedido não encontrado', statusCode: 404 });

      // Validar propriedade: cookie para guests, compradorId para logados
      if (usuarioId) {
        if (pedido.compradorId !== null && pedido.compradorId !== usuarioId) {
          return reply.status(403).send({ error: 'Acesso negado', statusCode: 403 });
        }
        // Cart not yet claimed by any user: still require cookie
        if (pedido.compradorId === null) {
          if (!await validarCookiePedido(request, reply, pedidoId)) return;
        }
      } else {
        // Guest: exigir cookie cp_pedido_{slug}
        if (!await validarCookiePedido(request, reply, pedidoId)) return;
      }

      if (pedido.status === 'EXPIRADO' || (pedido.expiraEm && pedido.expiraEm < new Date() && pedido.status === 'RASCUNHO')) {
        return reply.status(410).send({ error: 'Pedido expirado', statusCode: 410 });
      }

      return reply.send(pedido);
    }
  );

  /**
   * POST /api/pedidos/:pedidoId/adicionar-inscricao
   * Valida beneficiário, reserva vaga e adiciona inscrição ao pedido.
   */
  app.post(
    '/:pedidoId/adicionar-inscricao',
    { preHandler: [optionalAuthMiddleware], config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const { pedidoId } = request.params as { pedidoId: string };
      const body = adicionarInscricaoSchema.parse(request.body);
      const usuarioId = (request as any).usuario?.id ?? null;

      // ── Validar ownership via cookie ──────────────────────────────────────
      if (!await validarCookiePedido(request, reply, pedidoId)) return;

      // ── Validar pedido ────────────────────────────────────────────────────
      const pedido = await prisma.pedido.findUnique({
        where: { id: pedidoId },
        include: { evento: { select: { id: true, status: true, idadeMinima: true, permiteIdoso: true, titulo: true, dataEncerramentoInscricoes: true } } },
      });
      if (!pedido) return reply.status(404).send({ error: 'Pedido não encontrado', statusCode: 404 });
      if (pedido.status !== 'RASCUNHO') {
        return reply.status(400).send({ error: 'Pedido não está em rascunho', statusCode: 400 });
      }
      if (pedido.expiraEm && pedido.expiraEm < new Date()) {
        return reply.status(400).send({ error: 'Pedido expirado', code: 'PEDIDO_EXPIRADO', statusCode: 400 });
      }
      if (pedido.evento.dataEncerramentoInscricoes && pedido.evento.dataEncerramentoInscricoes <= new Date()) {
        return reply.status(409).send({ error: 'Inscrições encerradas', code: 'INSCRICOES_ENCERRADAS', statusCode: 409 });
      }

      // ── Validar CPF ───────────────────────────────────────────────────────
      const cpfLimpo = body.beneficiario.cpf.replace(/\D/g, '');
      if (!validarCPF(cpfLimpo)) {
        return reply.status(400).send({ error: 'CPF inválido', statusCode: 400 });
      }
      if (await isCpfBanned(cpfLimpo)) {
        return reply.status(403).send({ error: 'Não foi possível prosseguir com a inscrição.', statusCode: 403 });
      }

      // ── Validar idade ─────────────────────────────────────────────────────
      const idade = calcularIdade(body.beneficiario.dataNascimento);
      const idadeMinEvento = pedido.evento.idadeMinima ?? 18;
      if (idade < idadeMinEvento) {
        return reply.status(400).send({ error: `Idade mínima para este evento é ${idadeMinEvento} anos.`, statusCode: 400 });
      }

      // ── Validar categoria ─────────────────────────────────────────────────
      const categoria = await prisma.categoria.findFirst({
        where: { id: body.categoriaId, eventoId: pedido.eventoId, ativo: true },
      });
      if (!categoria) return reply.status(404).send({ error: 'Categoria não encontrada ou inativa', statusCode: 404 });
      if (categoria.idadeMinima && idade < categoria.idadeMinima) {
        return reply.status(400).send({ error: `Esta categoria exige idade mínima de ${categoria.idadeMinima} anos.`, statusCode: 400 });
      }
      if (categoria.idadeMaxima && idade > categoria.idadeMaxima) {
        return reply.status(400).send({ error: `Esta categoria exige idade máxima de ${categoria.idadeMaxima} anos.`, statusCode: 400 });
      }

      // ── Resolver/criar usuário do beneficiário ────────────────────────────
      let benefUsuario = await prisma.usuario.findUnique({
        where: { email: body.beneficiario.email },
        select: { id: true, cpf: true, status: true, senha: true },
      });

      let contaNova = false;
      if (!benefUsuario) {
        const cpfExiste = await prisma.usuario.findUnique({ where: { cpf: cpfLimpo } });
        if (cpfExiste) {
          return reply.status(409).send({
            error: 'CPF já cadastrado com outro email.',
            code: 'CPF_DUPLICADO',
            statusCode: 409,
          });
        }
        try {
          benefUsuario = await prisma.usuario.create({
            data: {
              email: body.beneficiario.email,
              nome: body.beneficiario.nome,
              cpf: cpfLimpo,
              telefone: body.beneficiario.telefone,
              dataNascimento: body.beneficiario.dataNascimento,
              sexo: body.beneficiario.sexo === 'NAO_INFORMAR' ? null : body.beneficiario.sexo,
              cidade: body.beneficiario.cidade ?? null,
              estado: body.beneficiario.estado?.toUpperCase() ?? null,
              status: 'ATIVO',
              tipo: 'ATLETA',
            },
            select: { id: true, cpf: true, status: true, senha: true },
          });
          contaNova = true;
        } catch (err: any) {
          if (err?.code !== 'P2002') throw err;
          // Race condition: another request created the user first
          benefUsuario = await prisma.usuario.findUnique({
            where: { email: body.beneficiario.email },
            select: { id: true, cpf: true, status: true, senha: true },
          });
          if (!benefUsuario) throw err; // Unexpected
          if (benefUsuario.cpf !== cpfLimpo) {
            return reply.status(409).send({ error: 'CPF não corresponde ao cadastrado para este email.', code: 'CPF_DIVERGENTE', statusCode: 409 });
          }
          if (benefUsuario.status !== 'ATIVO') {
            return reply.status(403).send({ error: 'Conta bloqueada. Entre em contato com o suporte.', statusCode: 403 });
          }
          contaNova = false; // User already existed
        }
      } else {
        if (benefUsuario.cpf !== cpfLimpo) {
          return reply.status(409).send({ error: 'CPF não corresponde ao cadastrado para este email.', code: 'CPF_DIVERGENTE', statusCode: 409 });
        }
        if (benefUsuario.status !== 'ATIVO') {
          return reply.status(403).send({ error: 'Conta bloqueada. Entre em contato com o suporte.', statusCode: 403 });
        }
      }

      const benefUsuarioId = benefUsuario.id;

      // ── Verificar duplicata no evento/categoria ───────────────────────────
      const inscricaoExistente = await prisma.inscricao.findFirst({
        where: {
          usuarioId: benefUsuarioId,
          eventoId: pedido.eventoId,
          categoriaId: body.categoriaId,
          status: { in: ['RESERVADA', 'PENDENTE_PAGAMENTO', 'AGUARDANDO_CONFIRMACAO', 'CONFIRMADA'] },
        },
      });
      if (inscricaoExistente) {
        return reply.status(409).send({
          error: 'Este participante já possui inscrição ativa nesta categoria.',
          code: 'INSCRICAO_DUPLICADA',
          statusCode: 409,
        });
      }

      // ── Validar disponibilidade no kit ───────────────────────────────────
      const disponibilidade = await reservationService.verificarDisponibilidade(body.kitId ?? null);
      if (!disponibilidade.disponivel) {
        return reply.status(400).send({ error: 'Kit sem vagas disponíveis', statusCode: 400 });
      }

      // ── Validar kit ───────────────────────────────────────────────────────
      let kitId: string | null = null;
      let kitEncontrado: { id: string; quantidade: number | null; quantidadeUsada: number; valor: number } | null = null;
      if (body.kitId) {
        const kit = await prisma.kit.findFirst({
          where: { id: body.kitId, eventoId: pedido.eventoId },
          select: { id: true, quantidade: true, quantidadeUsada: true, valor: true },
        });
        if (!kit) return reply.status(404).send({ error: 'Kit não encontrado.', statusCode: 404 });
        if (kit.quantidade !== null && kit.quantidadeUsada >= kit.quantidade) {
          return reply.status(400).send({ error: 'Kit esgotado.', statusCode: 400 });
        }
        kitEncontrado = kit;
        kitId = kit.id;
      }

      // ── Calcular extras ───────────────────────────────────────────────────
      let valorExtras = 0;
      const extrasComDetalhes: { itemId: string; nome: string; tamanho?: string; preco: number }[] = [];
      for (const extra of body.extrasSelecao) {
        const item = await prisma.itemKit.findUnique({ where: { id: extra.itemId } });
        if (!item) continue;
        const preco = item.preco ?? 0;
        extrasComDetalhes.push({ itemId: item.id, nome: item.nome, tamanho: extra.tamanho, preco });
        valorExtras += preco;
      }

      // ── Reservar vaga atomicamente no kit ────────────────────────────────
      const vagaReservada = await reservationService.reservarVagaAtomica(kitId);
      if (!vagaReservada) {
        return reply.status(400).send({ error: 'Não foi possível reservar vaga. Tente novamente.', statusCode: 400 });
      }

      // ── Criar inscrição + atualizar pedido em transação ───────────────────
      try {
        await prisma.$transaction(async (tx) => {
          // Limpar inscrições inativas anteriores (libera unique constraint)
          await tx.inscricao.deleteMany({
            where: {
              usuarioId: benefUsuarioId,
              eventoId: pedido.eventoId,
              categoriaId: body.categoriaId,
              status: { in: ['CANCELADA', 'EXPIRADA', 'REEMBOLSADA'] },
            },
          });

          const valorInscricao = kitEncontrado?.valor ?? 0;
          const { valorFinal } = calcularTotais({ valorInscricao, valorDesconto: 0, valorExtras });

          const novaInscricao = await tx.inscricao.create({
            data: {
              usuarioId: benefUsuarioId,
              eventoId: pedido.eventoId,
              categoriaId: body.categoriaId,
              pedidoId,
              nomeAtleta: body.beneficiario.nome,
              cpf: cpfLimpo,
              email: body.beneficiario.email,
              telefone: body.beneficiario.telefone,
              dataNascimento: body.beneficiario.dataNascimento,
              sexo: body.beneficiario.sexo === 'NAO_INFORMAR' ? 'NAO_INFORMAR' : body.beneficiario.sexo,
              cidade: body.beneficiario.cidade ?? null,
              estado: body.beneficiario.estado?.toUpperCase() ?? null,
              kitId,
              tamanhoKit: null,
              valorInscricao,
              valorDesconto: 0,
              valorExtras,
              extrasJson: extrasComDetalhes.length > 0 ? extrasComDetalhes : undefined,
              valorFinal,
              valorTaxaServico: 0,
              status: 'RESERVADA',
              reservaExpiraEm: null, // gerenciado pelo Pedido
            },
          });

          // Kit obrigatório
          if (kitId) {
            await tx.kit.update({ where: { id: kitId }, data: { quantidadeUsada: { increment: 1 } } });
            const itensObrigatorios = await tx.itemKit.findMany({
              where: { kitId, isOpcional: false },
              select: { id: true, temTamanhos: true },
            });
            for (const item of itensObrigatorios) {
              const tamanho = body.kitSelecoes?.[item.id] ?? null;
              await tx.inscricaoItemKit.upsert({
                where: { inscricaoId_itemKitId: { inscricaoId: novaInscricao.id, itemKitId: item.id } },
                create: { inscricaoId: novaInscricao.id, itemKitId: item.id, tamanho: item.temTamanhos ? tamanho : null },
                update: {},
              });
            }
          }

          // Extras opcionais
          for (const extra of extrasComDetalhes) {
            await tx.inscricaoItemKit.upsert({
              where: { inscricaoId_itemKitId: { inscricaoId: novaInscricao.id, itemKitId: extra.itemId } },
              create: { inscricaoId: novaInscricao.id, itemKitId: extra.itemId, tamanho: extra.tamanho ?? null },
              update: {},
            });
            await tx.itemKit.updateMany({ where: { id: extra.itemId }, data: { quantidadeUsada: { increment: 1 } } });
          }

          // Associar compradorId se usuário logado e pedido ainda não tem comprador
          if (usuarioId && !pedido.compradorId) {
            await tx.pedido.update({ where: { id: pedidoId }, data: { compradorId: usuarioId } });
          }

          // Recalcular totais dentro da transação para garantir consistência
          await recalcularTotaisPedido(pedidoId, tx);

          // Vincular CPF ao cadastro do usuário Google (sem CPF ainda)
          if (usuarioId && body.vincularCpfAoCadastro === true) {
            const usuarioAtual = await tx.usuario.findUnique({
              where: { id: usuarioId },
              select: { cpf: true },
            });
            if (!usuarioAtual?.cpf) {
              // Verificar se CPF já pertence a outra conta
              const cpfEmUso = await tx.usuario.findFirst({
                where: { cpf: cpfLimpo, NOT: { id: usuarioId } },
              });
              if (!cpfEmUso) {
                await tx.usuario.update({
                  where: { id: usuarioId },
                  data: { cpf: cpfLimpo },
                });
              }
            }
          }
        }, { maxWait: 30000, timeout: 30000 });
      } catch (err: any) {
        // Best-effort: liberar vaga reservada; ignora falha para não esconder o erro original
        await reservationService.liberarVagaReservada(kitId).catch(() => {});
        if (err?.code === 'P2002') {
          return reply.status(409).send({ error: 'Inscrição duplicada.', code: 'INSCRICAO_DUPLICADA', statusCode: 409 });
        }
        throw err;
      }

      // Retornar pedido atualizado
      const pedidoAtualizado = await prisma.pedido.findUnique({
        where: { id: pedidoId },
        include: {
          inscricoes: {
            where: { status: { notIn: ['CANCELADA', 'EXPIRADA'] } },
            select: { id: true, nomeAtleta: true, categoriaId: true, valorFinal: true, status: true, categoria: { select: { nome: true, distancia: true } } },
          },
        },
      });

      return reply.status(201).send(pedidoAtualizado);
    }
  );

  /**
   * POST /api/pedidos/:pedidoId/adicionar-inscricao-terceiro
   * Inscrição de terceiro — requer autenticação. O comprador fica registrado no pedido.
   */
  app.post(
    '/:pedidoId/adicionar-inscricao-terceiro',
    { preHandler: [authMiddleware], config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const { pedidoId } = request.params as { pedidoId: string };
      const body = adicionarInscricaoSchema.parse(request.body);
      const usuarioId = (request as any).usuario.id as string;

      // ── Validar ownership via cookie ──────────────────────────────────────
      if (!await validarCookiePedido(request, reply, pedidoId)) return;

      // ── Validar pedido ────────────────────────────────────────────────────
      const pedido = await prisma.pedido.findUnique({
        where: { id: pedidoId },
        include: { evento: { select: { id: true, status: true, idadeMinima: true, permiteIdoso: true, titulo: true, dataEncerramentoInscricoes: true } } },
      });
      if (!pedido) return reply.status(404).send({ error: 'Pedido não encontrado', statusCode: 404 });
      if (pedido.status !== 'RASCUNHO') {
        return reply.status(400).send({ error: 'Pedido não está em rascunho', statusCode: 400 });
      }
      if (pedido.expiraEm && pedido.expiraEm < new Date()) {
        return reply.status(400).send({ error: 'Pedido expirado', code: 'PEDIDO_EXPIRADO', statusCode: 400 });
      }
      if (pedido.evento.dataEncerramentoInscricoes && pedido.evento.dataEncerramentoInscricoes <= new Date()) {
        return reply.status(409).send({ error: 'Inscrições encerradas', code: 'INSCRICOES_ENCERRADAS', statusCode: 409 });
      }

      // ── Validar propriedade do pedido ─────────────────────────────────────
      if (pedido.compradorId !== null && pedido.compradorId !== usuarioId) {
        return reply.status(403).send({ error: 'Pedido pertence a outro usuário', statusCode: 403 });
      }

      // ── Validar CPF ───────────────────────────────────────────────────────
      const cpfLimpo = body.beneficiario.cpf.replace(/\D/g, '');
      if (!validarCPF(cpfLimpo)) {
        return reply.status(400).send({ error: 'CPF inválido', statusCode: 400 });
      }
      if (await isCpfBanned(cpfLimpo)) {
        return reply.status(403).send({ error: 'Não foi possível prosseguir com a inscrição.', statusCode: 403 });
      }

      // ── Validar CPF ≠ comprador ───────────────────────────────────────────
      const comprador = await prisma.usuario.findUnique({ where: { id: usuarioId }, select: { cpf: true } });
      if (comprador?.cpf && comprador.cpf === cpfLimpo) {
        return reply.status(400).send({ error: "Use 'Para mim' para se inscrever", statusCode: 400 });
      }

      // ── Validar idade ─────────────────────────────────────────────────────
      const idade = calcularIdade(body.beneficiario.dataNascimento);
      const idadeMinEvento = pedido.evento.idadeMinima ?? 18;
      if (idade < idadeMinEvento) {
        return reply.status(400).send({ error: `Idade mínima para este evento é ${idadeMinEvento} anos.`, statusCode: 400 });
      }

      // ── Validar categoria ─────────────────────────────────────────────────
      const categoria = await prisma.categoria.findFirst({
        where: { id: body.categoriaId, eventoId: pedido.eventoId, ativo: true },
      });
      if (!categoria) return reply.status(404).send({ error: 'Categoria não encontrada ou inativa', statusCode: 404 });
      if (categoria.idadeMinima && idade < categoria.idadeMinima) {
        return reply.status(400).send({ error: `Esta categoria exige idade mínima de ${categoria.idadeMinima} anos.`, statusCode: 400 });
      }
      if (categoria.idadeMaxima && idade > categoria.idadeMaxima) {
        return reply.status(400).send({ error: `Esta categoria exige idade máxima de ${categoria.idadeMaxima} anos.`, statusCode: 400 });
      }

      // ── Resolver/criar usuário do beneficiário ────────────────────────────
      let benefUsuario = await prisma.usuario.findUnique({
        where: { email: body.beneficiario.email },
        select: { id: true, cpf: true, status: true, senha: true },
      });

      if (!benefUsuario) {
        const cpfExiste = await prisma.usuario.findUnique({ where: { cpf: cpfLimpo } });
        if (cpfExiste) {
          return reply.status(409).send({ error: 'CPF já cadastrado com outro email.', code: 'CPF_DUPLICADO', statusCode: 409 });
        }
        try {
          benefUsuario = await prisma.usuario.create({
            data: {
              email: body.beneficiario.email,
              nome: body.beneficiario.nome,
              cpf: cpfLimpo,
              telefone: body.beneficiario.telefone,
              dataNascimento: body.beneficiario.dataNascimento,
              sexo: body.beneficiario.sexo === 'NAO_INFORMAR' ? null : body.beneficiario.sexo,
              cidade: body.beneficiario.cidade ?? null,
              estado: body.beneficiario.estado?.toUpperCase() ?? null,
              status: 'ATIVO',
              tipo: 'ATLETA',
            },
            select: { id: true, cpf: true, status: true, senha: true },
          });
        } catch (err: any) {
          if (err?.code !== 'P2002') throw err;
          benefUsuario = await prisma.usuario.findUnique({
            where: { email: body.beneficiario.email },
            select: { id: true, cpf: true, status: true, senha: true },
          });
          if (!benefUsuario) throw err;
          if (benefUsuario.cpf !== cpfLimpo) {
            return reply.status(409).send({ error: 'CPF não corresponde ao cadastrado para este email.', code: 'CPF_DIVERGENTE', statusCode: 409 });
          }
        }
      } else {
        if (benefUsuario.cpf !== cpfLimpo) {
          return reply.status(409).send({ error: 'CPF não corresponde ao cadastrado para este email.', code: 'CPF_DIVERGENTE', statusCode: 409 });
        }
        if (benefUsuario.status !== 'ATIVO') {
          return reply.status(403).send({ error: 'Conta bloqueada. Entre em contato com o suporte.', statusCode: 403 });
        }
      }

      const benefUsuarioId = benefUsuario!.id;

      // ── Verificar duplicata ───────────────────────────────────────────────
      const inscricaoExistente = await prisma.inscricao.findFirst({
        where: {
          usuarioId: benefUsuarioId,
          eventoId: pedido.eventoId,
          categoriaId: body.categoriaId,
          status: { in: ['RESERVADA', 'PENDENTE_PAGAMENTO', 'AGUARDANDO_CONFIRMACAO', 'CONFIRMADA'] },
        },
      });
      if (inscricaoExistente) {
        return reply.status(409).send({ error: 'Este participante já possui inscrição ativa nesta categoria.', code: 'INSCRICAO_DUPLICADA', statusCode: 409 });
      }

      // ── Validar disponibilidade no kit ───────────────────────────────────
      const disponibilidade = await reservationService.verificarDisponibilidade(body.kitId ?? null);
      if (!disponibilidade.disponivel) {
        return reply.status(400).send({ error: 'Kit sem vagas disponíveis', statusCode: 400 });
      }

      // ── Validar kit ───────────────────────────────────────────────────────
      let kitId: string | null = null;
      let kitEncontrado: { id: string; quantidade: number | null; quantidadeUsada: number; valor: number } | null = null;
      if (body.kitId) {
        const kit = await prisma.kit.findFirst({
          where: { id: body.kitId, eventoId: pedido.eventoId },
          select: { id: true, quantidade: true, quantidadeUsada: true, valor: true },
        });
        if (!kit) return reply.status(404).send({ error: 'Kit não encontrado.', statusCode: 404 });
        if (kit.quantidade !== null && kit.quantidadeUsada >= kit.quantidade) {
          return reply.status(400).send({ error: 'Kit esgotado.', statusCode: 400 });
        }
        kitEncontrado = kit;
        kitId = kit.id;
      }

      // ── Calcular extras ───────────────────────────────────────────────────
      let valorExtras = 0;
      const extrasComDetalhes: { itemId: string; nome: string; tamanho?: string; preco: number }[] = [];
      for (const extra of body.extrasSelecao) {
        const item = await prisma.itemKit.findUnique({ where: { id: extra.itemId } });
        if (!item) continue;
        const preco = item.preco ?? 0;
        extrasComDetalhes.push({ itemId: item.id, nome: item.nome, tamanho: extra.tamanho, preco });
        valorExtras += preco;
      }

      // ── Reservar vaga atomicamente no kit ────────────────────────────────
      const vagaReservada = await reservationService.reservarVagaAtomica(kitId);
      if (!vagaReservada) {
        return reply.status(400).send({ error: 'Não foi possível reservar vaga. Tente novamente.', statusCode: 400 });
      }

      // ── Criar inscrição + atualizar pedido em transação ───────────────────
      try {
        await prisma.$transaction(async (tx) => {
          await tx.inscricao.deleteMany({
            where: {
              usuarioId: benefUsuarioId,
              eventoId: pedido.eventoId,
              categoriaId: body.categoriaId,
              status: { in: ['CANCELADA', 'EXPIRADA', 'REEMBOLSADA'] },
            },
          });

          const valorInscricao = kitEncontrado?.valor ?? 0;
          const { valorFinal } = calcularTotais({ valorInscricao, valorDesconto: 0, valorExtras });

          const novaInscricao = await tx.inscricao.create({
            data: {
              usuarioId: benefUsuarioId,
              eventoId: pedido.eventoId,
              categoriaId: body.categoriaId,
              pedidoId,
              nomeAtleta: body.beneficiario.nome,
              cpf: cpfLimpo,
              email: body.beneficiario.email,
              telefone: body.beneficiario.telefone,
              dataNascimento: body.beneficiario.dataNascimento,
              sexo: body.beneficiario.sexo === 'NAO_INFORMAR' ? 'NAO_INFORMAR' : body.beneficiario.sexo,
              cidade: body.beneficiario.cidade ?? null,
              estado: body.beneficiario.estado?.toUpperCase() ?? null,
              kitId,
              tamanhoKit: null,
              valorInscricao,
              valorDesconto: 0,
              valorExtras,
              extrasJson: extrasComDetalhes.length > 0 ? extrasComDetalhes : undefined,
              valorFinal,
              valorTaxaServico: 0,
              status: 'RESERVADA',
              reservaExpiraEm: null,
            },
          });

          if (kitId) {
            await tx.kit.update({ where: { id: kitId }, data: { quantidadeUsada: { increment: 1 } } });
            const itensObrigatorios = await tx.itemKit.findMany({
              where: { kitId, isOpcional: false },
              select: { id: true, temTamanhos: true },
            });
            for (const item of itensObrigatorios) {
              const tamanho = body.kitSelecoes?.[item.id] ?? null;
              await tx.inscricaoItemKit.upsert({
                where: { inscricaoId_itemKitId: { inscricaoId: novaInscricao.id, itemKitId: item.id } },
                create: { inscricaoId: novaInscricao.id, itemKitId: item.id, tamanho: item.temTamanhos ? tamanho : null },
                update: {},
              });
            }
          }

          for (const extra of extrasComDetalhes) {
            await tx.inscricaoItemKit.upsert({
              where: { inscricaoId_itemKitId: { inscricaoId: novaInscricao.id, itemKitId: extra.itemId } },
              create: { inscricaoId: novaInscricao.id, itemKitId: extra.itemId, tamanho: extra.tamanho ?? null },
              update: {},
            });
            await tx.itemKit.updateMany({ where: { id: extra.itemId }, data: { quantidadeUsada: { increment: 1 } } });
          }

          // Sempre garantir compradorId = usuário logado
          await tx.pedido.update({ where: { id: pedidoId }, data: { compradorId: usuarioId } });

          await recalcularTotaisPedido(pedidoId, tx);
        }, { maxWait: 30000, timeout: 30000 });
      } catch (err: any) {
        await reservationService.liberarVagaReservada(kitId).catch(() => {});
        if (err?.code === 'P2002') {
          return reply.status(409).send({ error: 'Inscrição duplicada.', code: 'INSCRICAO_DUPLICADA', statusCode: 409 });
        }
        throw err;
      }

      const pedidoAtualizado = await prisma.pedido.findUnique({
        where: { id: pedidoId },
        include: {
          inscricoes: {
            where: { status: { notIn: ['CANCELADA', 'EXPIRADA'] } },
            select: { id: true, nomeAtleta: true, categoriaId: true, valorFinal: true, status: true, categoria: { select: { nome: true, distancia: true } } },
          },
        },
      });

      return reply.status(201).send(pedidoAtualizado);
    }
  );

  /**
   * DELETE /api/pedidos/:pedidoId/inscricoes/:inscricaoId
   * Remove inscrição do carrinho, libera vaga e kit.
   */
  app.delete(
    '/:pedidoId/inscricoes/:inscricaoId',
    { preHandler: [optionalAuthMiddleware] },
    async (request, reply) => {
      const { pedidoId, inscricaoId } = request.params as { pedidoId: string; inscricaoId: string };
      const usuarioId = (request as any).usuario?.id ?? null;

      if (!await validarCookiePedido(request, reply, pedidoId)) return;

      const pedido = await prisma.pedido.findUnique({ where: { id: pedidoId }, select: { compradorId: true, status: true } });
      if (!pedido) return reply.status(404).send({ error: 'Pedido não encontrado', statusCode: 404 });
      if (pedido.status !== 'RASCUNHO') {
        return reply.status(400).send({ error: 'Pedido não está em rascunho', statusCode: 400 });
      }

      const inscricao = await prisma.inscricao.findFirst({
        where: { id: inscricaoId, pedidoId },
        select: { id: true, categoriaId: true, kitId: true, status: true },
      });
      if (!inscricao) return reply.status(404).send({ error: 'Inscrição não encontrada no pedido', statusCode: 404 });
      if (!['RESERVADA', 'PENDENTE_PAGAMENTO'].includes(inscricao.status)) {
        return reply.status(400).send({ error: 'Inscrição não pode ser removida', statusCode: 400 });
      }

      await prisma.$transaction(async (tx) => {
        await tx.inscricao.update({
          where: { id: inscricaoId },
          data: { status: 'CANCELADA', canceladaEm: new Date() },
        });
        await reservationService.liberarVagaReservada(inscricao.kitId, tx);
        
        if (inscricao.kitId) {
          await tx.kit.update({ where: { id: inscricao.kitId }, data: { quantidadeUsada: { decrement: 1 } } });
        }
        
        // Devolver estoque dos itens opcionais (Extras)
        const itens = await tx.inscricaoItemKit.findMany({ where: { inscricaoId } });
        if (itens.length > 0) {
          for (const item of itens) {
            await tx.itemKit.updateMany({
              where: { id: item.itemKitId },
              data: { quantidadeUsada: { decrement: 1 } }
            });
          }
          await tx.inscricaoItemKit.deleteMany({ where: { inscricaoId } });
        }
        
        await recalcularTotaisPedido(pedidoId, tx);
      });

      const pedidoAtualizado = await prisma.pedido.findUnique({
        where: { id: pedidoId },
        include: {
          inscricoes: {
            where: { status: { notIn: ['CANCELADA', 'EXPIRADA'] } },
            select: { id: true, nomeAtleta: true, categoriaId: true, valorFinal: true, status: true, categoria: { select: { nome: true, distancia: true } } },
          },
        },
      });

      return reply.send(pedidoAtualizado);
    }
  );

  /**
   * POST /api/pedidos/:pedidoId/cupom
   * Aplica cupom ao pedido (NÃO incrementa quantidadeUsada aqui).
   */
  app.post(
    '/:pedidoId/cupom',
    { preHandler: [optionalAuthMiddleware] },
    async (request, reply) => {
      const { pedidoId } = request.params as { pedidoId: string };
      const { codigo } = z.object({ codigo: z.string().min(1) }).parse(request.body);
      const usuarioId = (request as any).usuario?.id ?? null;

      if (!await validarCookiePedido(request, reply, pedidoId)) return;

      const pedido = await prisma.pedido.findUnique({
        where: { id: pedidoId },
        select: { compradorId: true, status: true, expiraEm: true, eventoId: true, valorBruto: true },
      });
      if (!pedido) return reply.status(404).send({ error: 'Pedido não encontrado', statusCode: 404 });
      if (pedido.status !== 'RASCUNHO') {
        return reply.status(400).send({ error: 'Pedido não está em rascunho', statusCode: 400 });
      }

      const agora = new Date();
      const cupom = await prisma.cupom.findFirst({
        where: {
          codigo: codigo.toUpperCase(),
          ativo: true,
          OR: [{ eventoId: pedido.eventoId }, { eventoId: null }],
        },
      });

      if (!cupom) return reply.status(404).send({ error: 'Cupom inválido ou não encontrado', statusCode: 404 });

      const fimDoDia = new Date(cupom.dataFim);
      fimDoDia.setUTCHours(23, 59, 59, 999);
      if (agora < cupom.dataInicio || agora > fimDoDia) {
        return reply.status(400).send({ error: 'Cupom fora do período de validade', statusCode: 400 });
      }
      if (cupom.quantidadeTotal && cupom.quantidadeUsada >= cupom.quantidadeTotal) {
        return reply.status(400).send({ error: 'Cupom esgotado', statusCode: 400 });
      }
      if (cupom.valorMinimo && pedido.valorBruto < cupom.valorMinimo) {
        return reply.status(400).send({ error: `Valor mínimo para este cupom é R$ ${(cupom.valorMinimo / 100).toFixed(2)}`, statusCode: 400 });
      }
      if (cupom.primeiraCompra && pedido.compradorId) {
        // Verificar se o comprador já teve algum pedido CONFIRMADO antes
        const comprasAnteriores = await prisma.pedido.count({
          where: { compradorId: pedido.compradorId, status: 'CONFIRMADO' },
        });
        if (comprasAnteriores > 0) {
          return reply.status(400).send({ error: 'Este cupom é válido apenas para a primeira compra', statusCode: 400 });
        }
      }

      await prisma.pedido.update({ where: { id: pedidoId }, data: { cupomId: cupom.id } });
      await recalcularTotaisPedido(pedidoId);

      const pedidoAtualizado = await prisma.pedido.findUnique({ where: { id: pedidoId } });
      return reply.send(pedidoAtualizado);
    }
  );

  /**
   * DELETE /api/pedidos/:pedidoId/cupom
   * Remove cupom do pedido.
   */
  app.delete(
    '/:pedidoId/cupom',
    { preHandler: [optionalAuthMiddleware] },
    async (request, reply) => {
      const { pedidoId } = request.params as { pedidoId: string };

      if (!await validarCookiePedido(request, reply, pedidoId)) return;

      const pedido = await prisma.pedido.findUnique({ where: { id: pedidoId }, select: { compradorId: true, status: true } });
      if (!pedido) return reply.status(404).send({ error: 'Pedido não encontrado', statusCode: 404 });
      if (pedido.status !== 'RASCUNHO') {
        return reply.status(400).send({ error: 'Pedido não está em rascunho', statusCode: 400 });
      }

      await prisma.pedido.update({ where: { id: pedidoId }, data: { cupomId: null } });
      await recalcularTotaisPedido(pedidoId);

      const pedidoAtualizado = await prisma.pedido.findUnique({ where: { id: pedidoId } });
      return reply.send(pedidoAtualizado);
    }
  );

  /**
   * POST /api/pedidos/:pedidoId/checkout
   * Confirma o pedido e cria o pagamento (PIX ou Cartão).
   */
  app.post(
    '/:pedidoId/checkout',
    { preHandler: [optionalAuthMiddleware], config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const { pedidoId } = request.params as { pedidoId: string };
      const body = checkoutSchema.parse(request.body);

      if (!await validarCookiePedido(request, reply, pedidoId)) return;

      const pedido = await prisma.pedido.findUnique({
        where: { id: pedidoId },
        include: {
          inscricoes: {
            where: { status: 'RESERVADA' },
            select: { id: true, nomeAtleta: true, email: true, cpf: true, categoriaId: true, valorFinal: true },
          },
          evento: { select: { titulo: true, slug: true } },
          cupom: { select: { id: true, quantidadeUsada: true } },
        },
      });

      if (!pedido) return reply.status(404).send({ error: 'Pedido não encontrado', statusCode: 404 });
      if (pedido.status !== 'RASCUNHO') {
        return reply.status(400).send({ error: 'Pedido já foi processado', statusCode: 400 });
      }
      if (!pedido.expiraEm || pedido.expiraEm < new Date()) {
        return reply.status(400).send({ error: 'Pedido expirado', code: 'PEDIDO_EXPIRADO', statusCode: 400 });
      }
      if (pedido.inscricoes.length === 0) {
        return reply.status(400).send({ error: 'Pedido não tem inscrições', statusCode: 400 });
      }

      // Para PIX: estender expiraEm para 30 minutos para coincidir com o QR
      const pixExpiraEm = new Date(Date.now() + 30 * 60_000);
      const primeiroBenef = pedido.inscricoes[0];

      // Transação atômica: status → AGUARDANDO_PAGAMENTO + cupom++
      try {
        await prisma.$transaction(async (tx) => {
          await tx.pedido.update({
            where: { id: pedidoId },
            data: {
              status: 'AGUARDANDO_PAGAMENTO',
              expiraEm: body.metodoPagamento === 'PIX' ? pixExpiraEm : pedido.expiraEm,
            },
          });
          if (pedido.cupom) {
            const rowsUpdated = await tx.$executeRaw`
              UPDATE cupons
              SET quantidade_usada = quantidade_usada + 1
              WHERE id = ${pedido.cupom.id}
                AND (quantidade_total IS NULL OR quantidade_usada < quantidade_total)
            `;
            if (rowsUpdated === 0) {
              throw new Error('CUPOM_ESGOTADO');
            }
          }
        });
      } catch (err: any) {
        if (err?.message === 'CUPOM_ESGOTADO') {
          return reply.status(409).send({ error: 'Cupom esgotado. Remova o cupom e tente novamente.', code: 'CUPOM_ESGOTADO', statusCode: 409 });
        }
        throw err;
      }

      const descricao = `${pedido.evento.titulo} — ${pedido.inscricoes.length} ingresso(s)`;

      // ── PIX ───────────────────────────────────────────────────────────────
      if (body.metodoPagamento === 'PIX') {
        let pixResult;
        let pixFalhou = false;
        for (let tentativa = 1; tentativa <= 3; tentativa++) {
          try {
            pixResult = await paymentGateway.criarPagamentoPix({
              inscricaoId: pedidoId,
              valorCentavos: pedido.valorFinal,
              email: primeiroBenef.email,
              cpf: primeiroBenef.cpf,
              nomeCompleto: primeiroBenef.nomeAtleta,
              descricao,
              vencimentoMinutos: Math.max(1, Math.round((pixExpiraEm.getTime() - Date.now()) / 60_000)),
            });
            break;
          } catch {
            if (tentativa === 3) pixFalhou = true;
            else await new Promise(r => setTimeout(r, 2000));
          }
        }

        if (pixFalhou || !pixResult) {
          // Gateway indisponível: criar pagamento pendente e deixar worker gerar o PIX assincronamente
          console.error(`[Pedido] PIX falhou após 3 tentativas — pagamento pendente criado: pedidoId=${pedidoId}`);
          const pagamentoPendente = await prisma.pagamento.create({
            data: {
              pedidoId,
              gatewaySource: env.PAYMENT_GATEWAY === 'asaas' ? 'ASAAS' : 'MERCADOPAGO',
              valor: pedido.valorFinal,
              valorLiquido: pedido.valorFinal,
              metodoPagamento: 'PIX',
              status: 'PENDENTE',
              expiresEm: pixExpiraEm,
            },
          });
          return reply.status(202).send({
            pixPendente: true,
            pagamentoId: pagamentoPendente.id,
            expiraEm: pixExpiraEm,
            pix: null,
            status: 'PENDENTE',
          });
        }

        const pagamento = await prisma.pagamento.create({
          data: {
            pedidoId,
            ...(env.PAYMENT_GATEWAY === 'asaas'
              ? { mercadopagoId: null, gatewayId: pixResult.gatewayId, gatewaySource: 'ASAAS' }
              : { mercadopagoId: pixResult.gatewayId, gatewaySource: 'MERCADOPAGO' }),
            valor: pedido.valorFinal,
            valorLiquido: pedido.valorFinal,
            metodoPagamento: 'PIX',
            status: 'PENDENTE',
            pixQrCode: pixResult.qrCode,
            pixQrCodeBase64: pixResult.qrCode,
            pixCopiaECola: pixResult.copiaECola,
            pixExpiresEm: pixResult.vencimento,
            expiresEm: pixResult.vencimento,
          },
        });

        return reply.status(201).send({
          pagamentoId: pagamento.id,
          status: pagamento.status,
          expiraEm: pixExpiraEm,
          pix: {
            qrCode: pagamento.pixQrCode,
            qrCodeBase64: pagamento.pixQrCodeBase64,
            copiaECola: pagamento.pixCopiaECola,
            vencimento: pagamento.pixExpiresEm,
            valorCentavos: pagamento.valor,
          },
        });
      }

      // ── Cartão ────────────────────────────────────────────────────────────
      if (body.metodoPagamento === 'CARTAO_CREDITO') {
        if (!body.tokenCartao) {
          return reply.status(400).send({ error: 'tokenCartao é obrigatório para cartão de crédito', statusCode: 400 });
        }

        let cartaoResult;
        try {
          cartaoResult = await paymentGateway.criarPagamentoCartao({
            inscricaoId: pedidoId,
            valorCentavos: pedido.valorFinal,
            email: primeiroBenef.email,
            cpf: primeiroBenef.cpf,
            nomeCompleto: primeiroBenef.nomeAtleta,
            token: body.tokenCartao,
            parcelas: body.parcelas,
            descricao,
          });
        } catch {
          // Reverter status e cupom
          await prisma.$transaction(async (tx) => {
            await tx.pedido.update({ where: { id: pedidoId }, data: { status: 'RASCUNHO', expiraEm: pedido.expiraEm } });
            if (pedido.cupom) {
              await tx.$executeRaw`
                UPDATE cupons SET quantidade_usada = GREATEST(quantidade_usada - 1, 0) WHERE id = ${pedido.cupom.id}
              `;
            }
          }).catch(() => {});
          return reply.status(500).send({ error: 'Não foi possível processar o pagamento. Tente novamente.', code: 'CARTAO_FALHOU', statusCode: 500 });
        }

        const pagamento = await prisma.pagamento.create({
          data: {
            pedidoId,
            ...(env.PAYMENT_GATEWAY === 'asaas'
              ? { mercadopagoId: null, gatewayId: cartaoResult.gatewayId, gatewaySource: 'ASAAS' }
              : { mercadopagoId: cartaoResult.gatewayId, gatewaySource: 'MERCADOPAGO' }),
            valor: pedido.valorFinal,
            valorLiquido: pedido.valorFinal,
            metodoPagamento: 'CARTAO_CREDITO',
            status: cartaoResult.aprovado ? 'APROVADO' : (cartaoResult.pendingChallenge ? 'PROCESSANDO' : 'RECUSADO'),
            cartaoUltimosDigitos: cartaoResult.cartaoUltimosDigitos,
            cartaoBandeira: cartaoResult.cartaoBandeira,
          },
        });

        return reply.status(201).send({
          pagamentoId: pagamento.id,
          status: pagamento.status,
          aprovado: cartaoResult.aprovado,
          pendingChallenge: cartaoResult.pendingChallenge,
          externalResourceUrl: cartaoResult.externalResourceUrl,
          creq: cartaoResult.creq,
        });
      }

      return reply.status(400).send({ error: 'Método de pagamento inválido', statusCode: 400 });
    }
  );

} // fim pedidosRoutes
