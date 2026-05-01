import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { reservationService } from '../../services/reservation.service.js';
import { paymentGateway } from '../../services/gateway/index.js';
import { hashPassword, comparePassword } from '../../utils/hash.js';
import { env } from '../../config/env.js';
import { addMinutes } from 'date-fns';
import { isCpfBanned } from '../../services/cpf-ban.service.js';
import { calcularTotais } from '../../services/preco.service.js';
import { cacheService } from '../../services/cache.service.js';
import { decrementarEstoqueItemEvento } from '../../services/estoque-item.service.js';

const CACHE_TTL_EVENTO    = 30; // segundos — dados de evento mudam raramente durante burst
const CACHE_TTL_CATEGORIA = 30; // segundos — valor/limites mudam raramente durante burst

// ─── Helpers (copiados de inscricoes.routes.ts) ───────────────────────────────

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

// ─── Schema ──────────────────────────────────────────────────────────────────

const guestInscricaoSchema = z.object({
  eventoId: z.string().min(1),
  categoriaId: z.string().min(1),
  cupomCodigo: z.string().optional(),
  nomeAtleta: z.string().min(3, 'Nome deve ter pelo menos 3 caracteres'),
  cpf: z.string().length(11, 'CPF deve ter 11 dígitos'),
  email: z.string().email('Email inválido'),
  telefone: z.string().min(10, 'Telefone inválido'),
  dataNascimento: z.string().transform((str) => new Date(str)),
  sexo: z.enum(['M', 'F']),
  cidade: z.string().min(2),
  estado: z.string().length(2),
  equipe: z.string().optional(),
  pcd: z.boolean().optional(),
  tipoPcd: z.string().optional(),
  tempoEstimado: z.string().optional(),
  tamanhoKit: z.string().optional(),
  kitId: z.string().optional(),
  senha: z.string().min(6, 'Senha deve ter pelo menos 6 caracteres'),
  extras: z.array(z.object({
    itemId: z.string(),
    tamanho: z.string().optional(),
  })).optional().default([]),
  iniciadoEm: z.string().datetime().optional(),
});

// ─── Rotas ────────────────────────────────────────────────────────────────────

export async function inscricoesGuestRoutes(app: FastifyInstance) {

  /**
   * POST /api/inscricoes/guest
   * Cria inscrição + PIX sem exigir conta existente.
   * Cria/vincula usuário por email e envia magic link de acesso.
   */
  app.post(
    '/guest',
    { config: { rateLimit: { max: 3, timeWindow: '15 minutes' } } },
    async (request, reply) => {
      try {
        const body = guestInscricaoSchema.parse(request.body);

        // ── 1. Validar CPF ────────────────────────────────────────────────────
        if (!validarCPF(body.cpf)) {
          return reply.status(400).send({ error: 'CPF inválido', statusCode: 400 });
        }

        // ── 1b. Verificar se CPF está banido ──────────────────────────────────
        if (await isCpfBanned(body.cpf)) {
          return reply.status(403).send({ error: 'Não foi possível prosseguir com a inscrição.', statusCode: 403 });
        }

        // ── 2. Validar idade ──────────────────────────────────────────────────
        const idade = calcularIdade(body.dataNascimento);
        if (idade < 18) {
          return reply.status(400).send({
            error: 'É necessário ter pelo menos 18 anos para se inscrever.',
            statusCode: 400,
          });
        }

        // ── 3. Verificar evento (com cache 30s) ───────────────────────────────
        const cacheKeyEvento = `evento:${body.eventoId}`;
        let evento = await cacheService.get<Awaited<ReturnType<typeof prisma.evento.findUnique>>>(cacheKeyEvento);
        if (!evento) {
          evento = await prisma.evento.findUnique({ where: { id: body.eventoId } });
          if (evento) await cacheService.set(cacheKeyEvento, evento, CACHE_TTL_EVENTO);
        }
        if (!evento) {
          return reply.status(404).send({ error: 'Evento não encontrado', statusCode: 404 });
        }
        const statusPermitidos = ['PRE_VENDA', 'INSCRICOES_ABERTAS', 'ULTIMAS_UNIDADES'];
        if (!statusPermitidos.includes(evento.status)) {
          return reply.status(400).send({ error: 'Evento não está aberto para inscrições', statusCode: 400 });
        }

        if (evento.dataEncerramentoInscricoes && evento.dataEncerramentoInscricoes <= new Date()) {
          return reply.status(409).send({ error: 'Inscrições encerradas', code: 'INSCRICOES_ENCERRADAS', statusCode: 409 });
        }

        if (evento.idadeMinima && idade < evento.idadeMinima) {
          return reply.status(400).send({
            error: `Idade mínima para este evento é ${evento.idadeMinima} anos.`,
            statusCode: 400,
          });
        }

        // ── 4. Verificar categoria (com cache 30s) ────────────────────────────
        const cacheKeyCategoria = `categoria:${body.categoriaId}:${body.eventoId}`;
        let categoria = await cacheService.get<Awaited<ReturnType<typeof prisma.categoria.findFirst>>>(cacheKeyCategoria);
        if (!categoria) {
          categoria = await prisma.categoria.findFirst({
            where: { id: body.categoriaId, eventoId: body.eventoId, ativo: true },
          });
          if (categoria) await cacheService.set(cacheKeyCategoria, categoria, CACHE_TTL_CATEGORIA);
        }
        if (!categoria) {
          return reply.status(404).send({ error: 'Categoria não encontrada ou inativa', statusCode: 404 });
        }
        if (categoria.idadeMinima && idade < categoria.idadeMinima) {
          return reply.status(400).send({
            error: `Esta categoria exige idade mínima de ${categoria.idadeMinima} anos.`,
            statusCode: 400,
          });
        }
        if (categoria.idadeMaxima && idade > categoria.idadeMaxima) {
          return reply.status(400).send({
            error: `Esta categoria exige idade máxima de ${categoria.idadeMaxima} anos.`,
            statusCode: 400,
          });
        }

        // ── 5. Verificar disponibilidade no kit ───────────────────────────────
        const disponibilidade = await reservationService.verificarDisponibilidade(body.kitId ?? null);
        if (!disponibilidade.disponivel) {
          return reply.status(400).send({ error: 'Kit sem vagas disponíveis', statusCode: 400 });
        }

        // ── 7. Resolver usuário (criar se não existe) ─────────────────────────
        let usuario = await prisma.usuario.findUnique({
          where: { email: body.email },
          select: { id: true, email: true, status: true },
        });

        if (!usuario) {
          // Verificar se CPF já está cadastrado com outro email
          const cpfExiste = await prisma.usuario.findUnique({ where: { cpf: body.cpf } });
          if (cpfExiste) {
            return reply.status(409).send({
              error: 'CPF já cadastrado com outro email. Faça login para prosseguir.',
              code: 'CPF_DUPLICADO',
              statusCode: 409,
            });
          }

          // Criar usuário com senha
          const senhaHash = await hashPassword(body.senha);
          usuario = await prisma.usuario.create({
            data: {
              email: body.email,
              nome: body.nomeAtleta,
              cpf: body.cpf,
              telefone: body.telefone,
              dataNascimento: body.dataNascimento,
              sexo: body.sexo,
              cidade: body.cidade,
              estado: body.estado.toUpperCase(),
              senha: senhaHash,
              emailVerificado: false,
              status: 'ATIVO',
              tipo: 'ATLETA',
            },
            select: { id: true, email: true, status: true },
          });
        } else if (usuario.status !== 'ATIVO') {
          return reply.status(403).send({ error: 'Conta bloqueada. Entre em contato com o suporte.', statusCode: 403 });
        } else {
          // Usuário existente — verificar senha e CPF
          const dadosUsuario = await prisma.usuario.findUnique({
            where: { id: usuario.id },
            select: { senha: true, cpf: true },
          });

          if (!dadosUsuario?.senha) {
            return reply.status(401).send({
              error: 'Esta conta usa acesso por link. Acesse /login e solicite um novo link.',
              code: 'USE_MAGIC_LINK',
              statusCode: 401,
            });
          }

          const senhaValida = await comparePassword(body.senha, dadosUsuario.senha);
          if (!senhaValida) {
            return reply.status(401).send({
              error: 'Senha incorreta para este email.',
              code: 'SENHA_INCORRETA',
              statusCode: 401,
            });
          }

          const cpfBody = body.cpf.replace(/\D/g, '');
          if (dadosUsuario.cpf !== cpfBody) {
            return reply.status(409).send({
              error: 'CPF não corresponde ao cadastrado para este email. Verifique os dados e tente novamente.',
              code: 'CPF_DIVERGENTE',
              statusCode: 409,
            });
          }
        }

        const usuarioId = usuario.id;

        // ── 8. Verificar inscrição duplicada ──────────────────────────────────
        const inscricaoExistente = await prisma.inscricao.findFirst({
          where: {
            usuarioId,
            eventoId: body.eventoId,
            categoriaId: body.categoriaId,
            status: { in: ['RESERVADA', 'PENDENTE_PAGAMENTO', 'AGUARDANDO_CONFIRMACAO', 'CONFIRMADA'] },
          },
        });
        if (inscricaoExistente) {
          return reply.status(409).send({
            error: 'Já existe uma inscrição ativa nesta categoria para este email.',
            code: 'INSCRICAO_DUPLICADA',
            statusCode: 409,
          });
        }

        // ── 8b. Verificar disponibilidade do kit ──────────────────────────────
        let kitParaUsarId: string | null = null;
        let kitEncontrado: { id: string; quantidade: number | null; quantidadeUsada: number; valor: number } | null = null;
        if (body.kitId) {
          const kit = await prisma.kit.findFirst({
            where: { id: body.kitId, eventoId: body.eventoId },
            select: { id: true, quantidade: true, quantidadeUsada: true, valor: true },
          });
          if (!kit) {
            return reply.status(404).send({ error: 'Kit não encontrado.', statusCode: 404 });
          }
          if (kit.quantidade !== null && kit.quantidadeUsada >= kit.quantidade) {
            return reply.status(400).send({ error: 'Kit esgotado para este evento.', statusCode: 400 });
          }
          kitEncontrado = kit;
          kitParaUsarId = kit.id;
        }

        // ── 9. Reservar vaga atomicamente no kit ──────────────────────────────
        const vagaReservada = await reservationService.reservarVagaAtomica(kitParaUsarId);
        if (!vagaReservada) {
          return reply.status(400).send({ error: 'Não foi possível reservar vaga. Tente novamente.', statusCode: 400 });
        }

        // ── 10. Calcular valor a partir do kit ────────────────────────────────
        let valorInscricao = kitEncontrado?.valor ?? 0;

        let valorDesconto = 0;
        let cupomId: string | null = null;
        if (body.cupomCodigo) {
          const cupom = await prisma.cupom.findFirst({
            where: {
              codigo: body.cupomCodigo.toUpperCase(),
              ativo: true,
              OR: [{ eventoId: body.eventoId }, { eventoId: null }],
            },
          });
          const agora = new Date();
          const fimDoDia = cupom ? new Date(cupom.dataFim) : null;
          if (fimDoDia) fimDoDia.setUTCHours(23, 59, 59, 999);
          if (cupom && fimDoDia && agora >= cupom.dataInicio && agora <= fimDoDia) {
            if (!cupom.quantidadeTotal || cupom.quantidadeUsada < cupom.quantidadeTotal) {
              if (!cupom.valorMinimo || valorInscricao >= cupom.valorMinimo) {
                valorDesconto = cupom.tipo === 'PORCENTAGEM'
                  ? Math.floor(valorInscricao * (cupom.valor / 100))
                  : cupom.valor;
                cupomId = cupom.id;
              }
            }
          }
        }

        // ── Calcular extras opcionais ─────────────────────────────────────────
        let valorExtras = 0;
        const extrasComDetalhes: { itemId: string; nome: string; tamanho?: string; preco: number }[] = [];
        for (const extra of body.extras ?? []) {
          const itemExtra = await prisma.itemKit.findUnique({ where: { id: extra.itemId } });
          if (!itemExtra) continue;
          const preco = itemExtra.preco ?? 0;
          extrasComDetalhes.push({ itemId: itemExtra.id, nome: itemExtra.nome, tamanho: extra.tamanho, preco });
          valorExtras += preco;
        }

        const { valorTaxaServico, valorFinal } = calcularTotais({ valorInscricao, valorDesconto, valorExtras });

        // ── Calcular reservaExpiraEm com base no tempo já decorrido desde o início da página ──
        const JANELA_MS = env.TEMPO_RESERVA_MINUTOS * 60 * 1000;
        const inicioMs = body.iniciadoEm ? new Date(body.iniciadoEm).getTime() : Date.now();
        const decorrido = Date.now() - inicioMs;

        if (decorrido >= JANELA_MS) {
          await reservationService.liberarVagaReservada(kitParaUsarId);
          return reply.status(400).send({
            error: 'Tempo de reserva expirado. Inicie uma nova inscrição.',
            code: 'RESERVA_EXPIRADA',
            statusCode: 400,
          });
        }

        const reservaExpiraEm = new Date(inicioMs + JANELA_MS);

        // ── 11. Criar inscrição em transação ──────────────────────────────────
        let inscricao;
        try {
          inscricao = await prisma.$transaction(async (tx) => {
            // Limpar inscrição inativa anterior para liberar a unique constraint
            await tx.inscricao.deleteMany({
              where: {
                usuarioId,
                eventoId: body.eventoId,
                categoriaId: body.categoriaId,
                status: { in: ['CANCELADA', 'EXPIRADA', 'REEMBOLSADA'] },
              },
            });

            const nova = await tx.inscricao.create({
              data: {
                usuarioId,
                eventoId: body.eventoId,
                categoriaId: body.categoriaId,
                cupomId,
                nomeAtleta: body.nomeAtleta,
                cpf: body.cpf,
                email: body.email,
                telefone: body.telefone,
                dataNascimento: body.dataNascimento,
                sexo: body.sexo,
                cidade: body.cidade,
                estado: body.estado.toUpperCase(),
                equipe: body.equipe,
                pcd: body.pcd ?? false,
                tipoPcd: body.tipoPcd,
                tempoEstimado: body.tempoEstimado,
                tamanhoKit: body.tamanhoKit,
                kitId: kitParaUsarId,
                valorInscricao,
                valorDesconto,
                valorExtras,
                extrasJson: extrasComDetalhes.length > 0 ? extrasComDetalhes : undefined,
                valorFinal,
                valorTaxaServico,
                status: 'RESERVADA',
                reservaExpiraEm,
              },
              include: {
                evento: { select: { id: true, titulo: true, slug: true, dataEvento: true } },
                categoria: { select: { id: true, nome: true, distancia: true, tipo: true } },
              },
            });

            if (cupomId) {
              await tx.cupom.update({
                where: { id: cupomId },
                data: { quantidadeUsada: { increment: 1 } },
              });
            }

            // A3 — Kit obrigatório dentro da tx para garantir atomicidade com a inscrição
            if (kitParaUsarId) {
              await tx.kit.update({
                where: { id: kitParaUsarId },
                data: { quantidadeUsada: { increment: 1 } },
              });
              const itensObrigatorios = await tx.itemKit.findMany({
                where: { kitId: kitParaUsarId, isOpcional: false },
                select: { id: true, temTamanhos: true },
              });
              for (const item of itensObrigatorios) {
                await tx.inscricaoItemKit.upsert({
                  where: { inscricaoId_itemKitId: { inscricaoId: nova.id, itemKitId: item.id } },
                  create: {
                    inscricaoId: nova.id,
                    itemKitId: item.id,
                    tamanho: item.temTamanhos ? (body.tamanhoKit ?? null) : null,
                  },
                  update: {},
                });
                await decrementarEstoqueItemEvento(
                  item.id,
                  item.temTamanhos ? (body.tamanhoKit ?? null) : null,
                  tx as unknown as Prisma.TransactionClient
                );
              }
            }

            // A3 — Extras opcionais dentro da tx para garantir atomicidade com a inscrição
            for (const extra of extrasComDetalhes) {
              await tx.inscricaoItemKit.upsert({
                where: { inscricaoId_itemKitId: { inscricaoId: nova.id, itemKitId: extra.itemId } },
                create: {
                  inscricaoId: nova.id,
                  itemKitId: extra.itemId,
                  tamanho: extra.tamanho ?? null,
                },
                update: {},
              });
              await tx.itemKit.updateMany({
                where: { id: extra.itemId },
                data: { quantidadeUsada: { increment: 1 } },
              });
              await decrementarEstoqueItemEvento(extra.itemId, extra.tamanho ?? null, tx as unknown as Prisma.TransactionClient);
            }

            return nova;
          }, { maxWait: 30000, timeout: 30000 });
        } catch (err) {
          await reservationService.liberarVagaReservada(kitParaUsarId);
          throw err;
        }

        // ── 12. Criar pagamento PIX (com retry em caso de rate limit) ────────
        const descricao = `${inscricao.evento.titulo} - ${inscricao.categoria.nome} ${inscricao.categoria.distancia}`;
        const pixArgs = {
          inscricaoId: inscricao.id,
          valorCentavos: inscricao.valorFinal,
          email: inscricao.email,
          cpf: inscricao.cpf,
          nomeCompleto: inscricao.nomeAtleta,
          descricao,
          vencimentoMinutos: Math.max(1, Math.round((reservaExpiraEm.getTime() - Date.now()) / 60_000)),
        };

        let pixResult;
        let pixFalhou = false;
        for (let tentativa = 1; tentativa <= 3; tentativa++) {
          try {
            pixResult = await paymentGateway.criarPagamentoPix(pixArgs);
            break;
          } catch (err) {
            if (tentativa < 3) {
              await new Promise(r => setTimeout(r, 2000));
            } else {
              pixFalhou = true;
            }
          }
        }

        if (pixFalhou || !pixResult) {
          // Gateway indisponível: criar pagamento pendente e deixar worker gerar o PIX assincronamente
          console.error(`[GuestInscricao] PIX falhou após 3 tentativas — pagamento pendente criado: inscricaoId=${inscricao.id}`);
          const pagamentoPendente = await prisma.pagamento.create({
            data: {
              inscricaoId: inscricao.id,
              gatewaySource: env.PAYMENT_GATEWAY === 'asaas' ? 'ASAAS' : 'MERCADOPAGO',
              valor: inscricao.valorFinal,
              valorLiquido: inscricao.valorFinal,
              metodoPagamento: 'PIX',
              status: 'PENDENTE',
              expiresEm: reservaExpiraEm,
            },
          });
          return reply.status(202).send({
            pixPendente: true,
            inscricaoId: inscricao.id,
            pagamentoId: pagamentoPendente.id,
            reservaExpiraEm,
            statusCode: 202,
          });
        }

        const pagamento = await prisma.pagamento.create({
          data: {
            inscricaoId: inscricao.id,
            ...(env.PAYMENT_GATEWAY === 'asaas'
              ? { mercadopagoId: null, gatewayId: pixResult.gatewayId, gatewaySource: 'ASAAS' }
              : { mercadopagoId: pixResult.gatewayId, gatewaySource: 'MERCADOPAGO' }),
            valor: inscricao.valorFinal,
            valorLiquido: inscricao.valorFinal,
            metodoPagamento: 'PIX',
            status: 'PENDENTE',
            pixQrCode: pixResult.qrCode,
            pixQrCodeBase64: pixResult.qrCode,
            pixCopiaECola: pixResult.copiaECola,
            pixExpiresEm: pixResult.vencimento,
            expiresEm: pixResult.vencimento,
          },
        });

        await prisma.inscricao.update({
          where: { id: inscricao.id },
          data: { status: 'PENDENTE_PAGAMENTO' },
        });

        // Magic link NÃO é enviado aqui.
        // Será enviado apenas após confirmação do pagamento (webhook MP → INSCRICAO_CONFIRMADA).

        console.log(`[GuestInscricao] Criada: ${inscricao.id} → usuário ${usuarioId}`);

        return reply.status(201).send({
          inscricaoId: inscricao.id,
          reservaExpiraEm,
          pix: {
            id: pagamento.id,
            qrCode: pagamento.pixQrCode,
            qrCodeBase64: pagamento.pixQrCodeBase64,
            copiaECola: pagamento.pixCopiaECola,
            vencimento: pagamento.pixExpiresEm,
            valorCentavos: pagamento.valor,
          },
        });

      } catch (error: any) {
        if (error instanceof z.ZodError) {
          return reply.status(400).send({ error: 'Dados inválidos', details: error.errors, statusCode: 400 });
        }
        // Capturar violação de constraint única (inscrição duplicada via race condition)
        if (error?.code === 'P2002') {
          return reply.status(409).send({ error: 'Já existe uma inscrição ativa nesta categoria.', code: 'INSCRICAO_DUPLICADA', statusCode: 409 });
        }
        console.error('[GuestInscricao] Erro:', error);
        return reply.status(500).send({ error: 'Erro interno do servidor', statusCode: 500 });
      }
    }
  );

  /**
   * POST /api/inscricoes/guest/retry-pix
   * Tenta gerar PIX para uma inscrição RESERVADA que não tem pagamento ativo.
   * Usado como fallback quando a geração de PIX falha no fluxo principal.
   */
  app.post('/guest/retry-pix', async (request, reply) => {
    try {
      const { inscricaoId, email } = z.object({
        inscricaoId: z.string().min(1),
        email: z.string().email(),
      }).parse(request.body);

      // Buscar inscrição com evento e categoria
      const inscricao = await prisma.inscricao.findFirst({
        where: {
          id: inscricaoId,
          email: email.toLowerCase(),
          status: 'RESERVADA',
        },
        include: {
          evento: { select: { titulo: true } },
          categoria: { select: { nome: true, distancia: true } },
        },
      });

      if (!inscricao) {
        return reply.status(404).send({
          error: 'Inscrição não encontrada ou não elegível para retry de PIX.',
          statusCode: 404,
        });
      }

      // Verificar se já não existe um pagamento ativo para esta inscrição
      const pagamentoExistente = await prisma.pagamento.findFirst({
        where: {
          inscricaoId,
          status: { in: ['PENDENTE', 'APROVADO'] },
        },
      });

      if (pagamentoExistente) {
        return reply.status(409).send({
          error: 'Já existe um pagamento ativo para esta inscrição.',
          code: 'PAGAMENTO_JA_EXISTE',
          statusCode: 409,
        });
      }

      // Gerar PIX com retry
      const descricao = `${inscricao.evento.titulo} - ${inscricao.categoria.nome} ${inscricao.categoria.distancia}`;
      const pixArgs = {
        inscricaoId: inscricao.id,
        valorCentavos: inscricao.valorFinal,
        email: inscricao.email,
        cpf: inscricao.cpf,
        nomeCompleto: inscricao.nomeAtleta,
        descricao,
        vencimentoMinutos: Math.max(1, Math.round(((inscricao.reservaExpiraEm ?? addMinutes(new Date(), 15)).getTime() - Date.now()) / 60_000)),
      };

      let pixResult;
      for (let tentativa = 1; tentativa <= 3; tentativa++) {
        try {
          pixResult = await paymentGateway.criarPagamentoPix(pixArgs);
          break;
        } catch (err) {
          if (tentativa < 3) {
            await new Promise(r => setTimeout(r, 2000));
          } else {
            throw err;
          }
        }
      }

      if (!pixResult) throw new Error('PIX não gerado');

      const pagamento = await prisma.pagamento.create({
        data: {
          inscricaoId: inscricao.id,
          ...(env.PAYMENT_GATEWAY === 'asaas'
            ? { mercadopagoId: null, gatewayId: pixResult.gatewayId, gatewaySource: 'ASAAS' }
            : { mercadopagoId: pixResult.gatewayId, gatewaySource: 'MERCADOPAGO' }),
          valor: inscricao.valorFinal,
          valorLiquido: inscricao.valorFinal,
          metodoPagamento: 'PIX',
          status: 'PENDENTE',
          pixQrCode: pixResult.qrCode,
          pixQrCodeBase64: pixResult.qrCode,
          pixCopiaECola: pixResult.copiaECola,
          pixExpiresEm: pixResult.vencimento,
          expiresEm: pixResult.vencimento,
        },
      });

      await prisma.inscricao.update({
        where: { id: inscricao.id },
        data: { status: 'PENDENTE_PAGAMENTO' },
      });

      console.log(`[GuestRetryPix] PIX gerado: inscricaoId=${inscricao.id}`);

      return reply.status(201).send({
        pix: {
          id: pagamento.id,
          qrCode: pagamento.pixQrCode,
          qrCodeBase64: pagamento.pixQrCodeBase64,
          copiaECola: pagamento.pixCopiaECola,
          vencimento: pagamento.pixExpiresEm,
          valorCentavos: pagamento.valor,
        },
      });

    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({ error: 'Dados inválidos', statusCode: 400 });
      }
      console.error('[GuestRetryPix] Erro:', error);
      return reply.status(500).send({ error: 'Não foi possível gerar o PIX. Tente novamente em alguns instantes.', statusCode: 500 });
    }
  });
}
