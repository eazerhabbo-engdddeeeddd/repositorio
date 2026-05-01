import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { authMiddleware, adminMiddleware, colaboradorPdvMiddleware } from '../../middlewares/auth.middleware.js';
import { reservationService } from '../../services/reservation.service.js';
import { numeroPeitoService } from '../../services/numero-peito.service.js';
import { env } from '../../config/env.js';
import { addMinutes } from 'date-fns';
import { isCpfBanned } from '../../services/cpf-ban.service.js';
import { calcularTotais } from '../../services/preco.service.js';
import { cacheService } from '../../services/cache.service.js';
import { invalidarCacheRelatorio } from '../../services/kits-cache.js';
import { uploadsService } from '../uploads/uploads.service.js';
import { notificarInscricaoConfirmada } from '../notificacoes/notificacoes.service.js';
import { criarTokenMagicLink } from '../auth/magic-link.service.js';
import { passwordResetService } from '../auth/password-reset.service.js';
import { enqueueEmailJob } from '../../queues/email.queue.js';
import { Prisma } from '@prisma/client';
import { decrementarEstoqueItemEvento } from '../../services/estoque-item.service.js';

const minhasKey = (userId: string) => `inscricoes:usuario:${userId}`;

// Validação matemática do CPF
function validarCPF(cpf: string): boolean {
  const cpfLimpo = cpf.replace(/\D/g, '');

  if (cpfLimpo.length !== 11) return false;
  if (/^(\d)\1+$/.test(cpfLimpo)) return false;

  let soma = 0;
  for (let i = 0; i < 9; i++) {
    soma += parseInt(cpfLimpo.charAt(i)) * (10 - i);
  }
  let resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== parseInt(cpfLimpo.charAt(9))) return false;

  soma = 0;
  for (let i = 0; i < 10; i++) {
    soma += parseInt(cpfLimpo.charAt(i)) * (11 - i);
  }
  resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== parseInt(cpfLimpo.charAt(10))) return false;

  return true;
}

// Calcula idade a partir da data de nascimento
function calcularIdade(dataNascimento: Date): number {
  const hoje = new Date();
  let idade = hoje.getFullYear() - dataNascimento.getFullYear();
  const mesAtual = hoje.getMonth();
  const mesNascimento = dataNascimento.getMonth();

  if (mesAtual < mesNascimento || (mesAtual === mesNascimento && hoje.getDate() < dataNascimento.getDate())) {
    idade--;
  }

  return idade;
}

// Schema de validação para criar inscrição
const criarInscricaoSchema = z.object({
  eventoId: z.string().min(1, 'ID do evento é obrigatório'),
  categoriaId: z.string().min(1, 'ID da categoria é obrigatório'),
  cupomCodigo: z.string().optional(),
  // Dados do atleta
  nomeAtleta: z.string().min(3, 'Nome deve ter pelo menos 3 caracteres'),
  cpf: z.string().length(11, 'CPF deve ter 11 dígitos'),
  email: z.string().email('Email inválido'),
  telefone: z.string().min(10, 'Telefone inválido'),
  dataNascimento: z.string().transform((str) => new Date(str)),
  sexo: z.enum(['M', 'F'], { message: 'Sexo deve ser M ou F' }),
  cidade: z.string().min(2, 'Cidade é obrigatória'),
  estado: z.string().length(2, 'Estado deve ter 2 caracteres'),
  // Opcionais
  equipe: z.string().optional(),
  pcd: z.boolean().optional(),
  tipoPcd: z.string().optional(),
  tempoEstimado: z.string().optional(),
  tamanhoKit: z.string().optional(),
  kitId: z.string().optional(),
  extras: z.array(z.object({
    itemId: z.string(),
    tamanho: z.string().optional(),
  })).optional().default([]),
  iniciadoEm: z.string().datetime().optional(),
});

export async function inscricoesRoutes(app: FastifyInstance) {
  // GET /api/inscricoes/check-duplicata?eventoId=xxx&email=xxx
  app.get('/check-duplicata', {
    config: { rateLimit: { max: 30, timeWindow: '15 minutes' } },
  }, async (request, reply) => {
    const { eventoId, email } = request.query as { eventoId?: string; email?: string };

    if (!eventoId || !email) {
      return reply.status(400).send({ error: 'eventoId e email são obrigatórios', statusCode: 400 });
    }

    // Tempo mínimo de 20ms para impedir enumeração de emails por timing
    const [usuario] = await Promise.all([
      prisma.usuario.findUnique({ where: { email }, select: { id: true } }),
      new Promise(resolve => setTimeout(resolve, 20)),
    ]);

    if (!usuario) {
      return reply.send({ duplicata: false });
    }

    const inscricaoExistente = await (prisma as any).$primary().inscricao.findFirst({
      where: {
        usuarioId: usuario.id,
        eventoId,
        status: { in: ['RESERVADA', 'PENDENTE_PAGAMENTO', 'AGUARDANDO_CONFIRMACAO', 'CONFIRMADA'] },
      },
      select: { id: true, status: true },
    });

    if (!inscricaoExistente) {
      return reply.send({ duplicata: false });
    }

    return reply.send({ duplicata: true, status: inscricaoExistente.status, inscricaoId: inscricaoExistente.id });
  });

  // POST /api/inscricoes - Criar inscrição
  app.post('/', { preHandler: [authMiddleware] }, async (request, reply) => {
    try {
      const body = criarInscricaoSchema.parse(request.body);

      // Resolver usuário pelo email do formulário (não pelo JWT)
      let usuarioResolvido = await prisma.usuario.findUnique({
        where: { email: body.email },
        select: { id: true, status: true },
      });

      if (!usuarioResolvido) {
        // CPF já existe com outro email?
        const cpfExiste = await prisma.usuario.findUnique({ where: { cpf: body.cpf } });
        if (cpfExiste) {
          return reply.status(409).send({
            error: 'CPF já cadastrado com outro email.',
            code: 'CPF_DUPLICADO',
            statusCode: 409,
          });
        }
        // Criar usuário sem senha (acesso via magic link)
        usuarioResolvido = await prisma.usuario.create({
          data: {
            email: body.email,
            nome: body.nomeAtleta,
            cpf: body.cpf,
            telefone: body.telefone,
            dataNascimento: body.dataNascimento,
            sexo: body.sexo,
            cidade: body.cidade,
            estado: body.estado.toUpperCase(),
            emailVerificado: false,
            status: 'ATIVO',
            tipo: 'ATLETA',
          },
          select: { id: true, status: true },
        });
      } else if (usuarioResolvido.status !== 'ATIVO') {
        return reply.status(403).send({ error: 'Conta bloqueada. Entre em contato com o suporte.', statusCode: 403 });
      }

      const usuarioId = usuarioResolvido.id;

      // Verificar se evento existe e está aberto para inscrições
      const evento = await prisma.evento.findUnique({
        where: { id: body.eventoId },
      });

      if (!evento) {
        return reply.status(404).send({
          error: 'Evento não encontrado',
          statusCode: 404,
        });
      }

      // Verificar se status permite inscrições
      const statusPermitidos = ['PRE_VENDA', 'INSCRICOES_ABERTAS', 'ULTIMAS_UNIDADES'];
      if (!statusPermitidos.includes(evento.status)) {
        return reply.status(400).send({
          error: 'Evento não está aberto para inscrições',
          statusCode: 400,
        });
      }

      if (evento.dataEncerramentoInscricoes && evento.dataEncerramentoInscricoes <= new Date()) {
        return reply.status(409).send({ error: 'Inscrições encerradas', code: 'INSCRICOES_ENCERRADAS', statusCode: 409 });
      }

      // Validar CPF matematicamente
      if (!validarCPF(body.cpf)) {
        return reply.status(400).send({
          error: 'CPF inválido',
          statusCode: 400,
        });
      }

      // Verificar se CPF está banido
      if (await isCpfBanned(body.cpf)) {
        return reply.status(403).send({
          error: 'Não foi possível prosseguir com a inscrição.',
          statusCode: 403,
        });
      }

      // Calcular e validar idade
      const idade = calcularIdade(body.dataNascimento);

      // Validar idade mínima do evento
      if (evento.idadeMinima && idade < evento.idadeMinima) {
        return reply.status(400).send({
          error: `Idade mínima para este evento é ${evento.idadeMinima} anos. Sua idade: ${idade} anos.`,
          statusCode: 400,
        });
      }

      // Validar menor de idade (18 anos)
      if (idade < 18) {
        return reply.status(400).send({
          error: 'É necessário ter pelo menos 18 anos para se inscrever.',
          statusCode: 400,
        });
      }

      // Verificar se categoria existe e pertence ao evento
      const categoria = await prisma.categoria.findFirst({
        where: {
          id: body.categoriaId,
          eventoId: body.eventoId,
          ativo: true,
        },
      });

      if (!categoria) {
        return reply.status(404).send({
          error: 'Categoria não encontrada ou inativa',
          statusCode: 404,
        });
      }

      // Verificar vagas disponiveis no kit selecionado
      const disponibilidade = await reservationService.verificarDisponibilidade(body.kitId ?? null);
      if (!disponibilidade.disponivel) {
        return reply.status(400).send({
          error: 'Kit sem vagas disponíveis',
          statusCode: 400,
          vagasInfo: {
            total: disponibilidade.vagasTotal,
            confirmadas: disponibilidade.vagasConfirmadas,
            reservadas: disponibilidade.vagasReservadasAtivas,
          }
        });
      }

      // Validar idade mínima da categoria
      if (categoria.idadeMinima && idade < categoria.idadeMinima) {
        return reply.status(400).send({
          error: `Esta categoria exige idade mínima de ${categoria.idadeMinima} anos. Sua idade: ${idade} anos.`,
          statusCode: 400,
        });
      }

      // Validar idade máxima da categoria
      if (categoria.idadeMaxima && idade > categoria.idadeMaxima) {
        return reply.status(400).send({
          error: `Esta categoria exige idade máxima de ${categoria.idadeMaxima} anos. Sua idade: ${idade} anos.`,
          statusCode: 400,
        });
      }

      // Validar categorias de idoso (60+ anos)
      const nomeCategoria = categoria.nome.toLowerCase();
      if ((nomeCategoria.includes('idoso') || nomeCategoria.includes('60+') || nomeCategoria.includes('melhor idade')) && idade < 60) {
        return reply.status(400).send({
          error: `Esta categoria é exclusiva para idosos (60+ anos). Sua idade: ${idade} anos.`,
          statusCode: 400,
        });
      }

      // Verificar se usuario ja esta inscrito neste evento
      const inscricaoExistente = await prisma.inscricao.findFirst({
        where: {
          usuarioId,
          eventoId: body.eventoId,
          status: {
            in: ['RESERVADA', 'PENDENTE_PAGAMENTO', 'AGUARDANDO_CONFIRMACAO', 'CONFIRMADA'],
          },
        },
      });

      if (inscricaoExistente) {
        return reply.status(400).send({
          error: 'Voce ja possui uma inscricao ativa neste evento',
          statusCode: 400,
        });
      }

      // Verificar disponibilidade do kit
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

      // RESERVA ATOMICA: Tentar reservar vaga no kit
      const vagaReservada = await reservationService.reservarVagaAtomica(kitParaUsarId);
      if (!vagaReservada) {
        return reply.status(400).send({
          error: 'Nao foi possivel reservar vaga. Tente novamente.',
          statusCode: 400,
        });
      }

      // Calcular valor a partir do kit
      let valorInscricao = kitEncontrado?.valor ?? 0;

      let valorDesconto = 0;
      let cupomId: string | null = null;

      // Aplicar cupom se fornecido
      if (body.cupomCodigo) {
        const cupom = await prisma.cupom.findFirst({
          where: {
            codigo: body.cupomCodigo.toUpperCase(),
            ativo: true,
            OR: [
              { eventoId: body.eventoId },
              { eventoId: null }, // Cupom global
            ],
          },
        });

        if (cupom) {
          const agora = new Date();
          const fimDoDia = new Date(cupom.dataFim);
          fimDoDia.setUTCHours(23, 59, 59, 999);
          if (agora >= cupom.dataInicio && agora <= fimDoDia) {
            // Verificar quantidade disponível
            if (!cupom.quantidadeTotal || cupom.quantidadeUsada < cupom.quantidadeTotal) {
              // Verificar valor mínimo
              if (!cupom.valorMinimo || valorInscricao >= cupom.valorMinimo) {
                if (cupom.tipo === 'PORCENTAGEM') {
                  valorDesconto = Math.floor(valorInscricao * (cupom.valor / 100));
                } else {
                  valorDesconto = cupom.valor;
                }
                cupomId = cupom.id;
              }
            }
          }
        }
      }

      // Calcular extras opcionais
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

      // Calcular reservaExpiraEm com base no tempo já decorrido desde o início da página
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

      // Criar inscricao em transacao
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

          // Criar inscricao com status RESERVADA
          const novaInscricao = await tx.inscricao.create({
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
              evento: {
                select: {
                  id: true,
                  titulo: true,
                  slug: true,
                  dataEvento: true,
                },
              },
              categoria: {
                select: {
                  id: true,
                  nome: true,
                  distancia: true,
                  tipo: true,
                },
              },
            },
          });

          // Incrementar uso do cupom se aplicavel
          if (cupomId) {
            await tx.cupom.update({
              where: { id: cupomId },
              data: {
                quantidadeUsada: {
                  increment: 1,
                },
              },
            });
          }

          return novaInscricao;
        }, { maxWait: 30000, timeout: 30000 });
      } catch (error) {
        // Se falhou ao criar inscricao, liberar a vaga reservada
        await reservationService.liberarVagaReservada(kitParaUsarId);
        throw error;
      }

      // Registrar itens do kit na inscrição e incrementar contadores
      if (kitParaUsarId) {
        await prisma.kit.update({
          where: { id: kitParaUsarId },
          data: { quantidadeUsada: { increment: 1 } },
        });

        // Buscar itens base do kit
        const itensBase = await prisma.itemKit.findMany({
          where: { kitId: kitParaUsarId, isOpcional: false },
          select: { id: true, temTamanhos: true },
        });

        // Gravar InscricaoItemKit para itens base
        if (itensBase.length > 0) {
          await prisma.inscricaoItemKit.createMany({
            data: itensBase.map(item => ({ inscricaoId: inscricao.id, itemKitId: item.id })),
            skipDuplicates: true,
          });
          await prisma.itemKit.updateMany({
            where: { id: { in: itensBase.map(i => i.id) } },
            data: { quantidadeUsada: { increment: 1 } },
          });
        }
        // Decremento de estoque compartilhado para itens base vinculados a ItemEvento
        for (const item of itensBase) {
          await decrementarEstoqueItemEvento(
            item.id,
            item.temTamanhos ? (body.tamanhoKit ?? null) : null,
            prisma as unknown as Prisma.TransactionClient
          );
        }
      }

      // Gravar InscricaoItemKit para opcionais selecionados + incrementar
      for (const extra of extrasComDetalhes) {
        await prisma.inscricaoItemKit.upsert({
          where: { inscricaoId_itemKitId: { inscricaoId: inscricao.id, itemKitId: extra.itemId } },
          create: { inscricaoId: inscricao.id, itemKitId: extra.itemId, tamanho: extra.tamanho },
          update: {},
        });
        await prisma.itemKit.update({
          where: { id: extra.itemId },
          data: { quantidadeUsada: { increment: 1 } },
        });
        await decrementarEstoqueItemEvento(extra.itemId, extra.tamanho ?? null, prisma as unknown as Prisma.TransactionClient);
      }

      console.log(`[Inscricao] Reservada: ${inscricao.id} - Expira em: ${reservaExpiraEm.toISOString()}`);

      await cacheService.del(minhasKey(usuarioResolvido!.id));

      return reply.status(201).send({
        message: `Vaga reservada por ${env.TEMPO_RESERVA_MINUTOS} minutos. Complete o pagamento para confirmar.`,
        inscricao,
        reservaExpiraEm,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({
          error: 'Dados invalidos',
          details: error.errors,
          statusCode: 400,
        });
      }
      if ((error as any)?.code === 'P2002') {
        return reply.status(409).send({
          error: 'Já existe uma inscrição ativa nesta categoria.',
          statusCode: 409,
        });
      }
      console.error('Erro ao criar inscricao:', error);
      return reply.status(500).send({
        error: 'Erro interno do servidor',
        statusCode: 500,
      });
    }
  });

  // GET /api/inscricoes/:id - Buscar inscrição por ID
  app.get<{ Params: { id: string } }>('/:id', { preHandler: [authMiddleware] }, async (request, reply) => {
    try {
      const { id } = request.params;
      const usuarioId = request.usuario!.id;
      const isAdmin = request.usuario!.tipo === 'ADMIN';

      const inscricao = await prisma.inscricao.findUnique({
        where: { id },
        include: {
          evento: {
            select: {
              id: true,
              titulo: true,
              slug: true,
              dataEvento: true,
              horarioLargada: true,
              localNome: true,
              endereco: true,
              cidade: true,
              estado: true,
              coordenadas: true,
              imagemCapa: true,
              localRetirada: true,
              dataRetiradaInicio: true,
              dataRetiradaFim: true,
              horarioRetirada: true,
              informacoesEntregaKit: true,
            },
          },
          categoria: {
            select: {
              id: true,
              nome: true,
              distancia: true,
              genero: true,
            },
          },
          kit: {
            select: {
              id: true,
              nome: true,
              descricao: true,
              itens: {
                select: { id: true, nome: true, descricao: true, temTamanhos: true },
                orderBy: { ordem: 'asc' },
              },
            },
          },
          pagamentos: true,
          cupom: {
            select: {
              id: true,
              codigo: true,
              tipo: true,
              valor: true,
            },
          },
        },
      });

      if (!inscricao) {
        return reply.status(404).send({
          error: 'Inscrição não encontrada',
          statusCode: 404,
        });
      }

      // Verificar se usuário pode ver esta inscrição
      if (!isAdmin && inscricao.usuarioId !== usuarioId) {
        return reply.status(403).send({
          error: 'Acesso negado',
          statusCode: 403,
        });
      }

      return { inscricao };
    } catch (error) {
      console.error('Erro ao buscar inscrição:', error);
      return reply.status(500).send({
        error: 'Erro interno do servidor',
        statusCode: 500,
      });
    }
  });

  // GET /api/inscricoes/usuario/minhas - Listar inscrições do usuário logado
  app.get('/usuario/minhas', { preHandler: [authMiddleware] }, async (request, reply) => {
    try {
      const usuarioId = request.usuario!.id;

      const cached = await cacheService.get<object>(minhasKey(usuarioId));
      if (cached) return cached;

      const inscricoes = await prisma.inscricao.findMany({
        where: { usuarioId },
        include: {
          evento: {
            select: {
              id: true,
              titulo: true,
              slug: true,
              dataEvento: true,
              localNome: true,
              cidade: true,
              estado: true,
              cardImagemKey: true,
            },
          },
          categoria: {
            select: {
              id: true,
              nome: true,
              distancia: true,
            },
          },
          pagamentos: {
            select: {
              id: true,
              status: true,
              metodoPagamento: true,
            },
            orderBy: { criadoEm: 'desc' },
            take: 1,
          },
        },
        orderBy: {
          criadoEm: 'desc',
        },
      });

      const inscricoesComUrls = inscricoes.map(i => ({
        ...i,
        evento: uploadsService.formatarEventoComUrls(i.evento),
      }));

      const result = { inscricoes: inscricoesComUrls };
      await cacheService.set(minhasKey(usuarioId), result);
      return result;
    } catch (error) {
      console.error('Erro ao listar inscricoes:', error);
      return reply.status(500).send({
        error: 'Erro interno do servidor',
        statusCode: 500,
      });
    }
  });

  // GET /api/inscricoes/evento/:eventoId - Listar inscrições de um evento (admin)
  app.get<{ Params: { eventoId: string }; Querystring: { status?: string; categoriaId?: string; busca?: string; page?: string; limit?: string } }>(
    '/evento/:eventoId',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      try {
        const { eventoId } = request.params;
        const { status, categoriaId, busca, page: pageStr, limit: limitStr } = request.query;

        // Paginação — padrão 100 registros por página (sem paginação = retrocompatível)
        const page = Math.max(1, parseInt(pageStr ?? '1', 10));
        const limit = Math.min(200, Math.max(1, parseInt(limitStr ?? '100', 10)));
        const skip = (page - 1) * limit;

        // Verificar se evento existe — apenas campos necessários (evitar overfetch)
        const evento = await prisma.evento.findUnique({
          where: { id: eventoId },
          select: { id: true, titulo: true, status: true },
        });

        if (!evento) {
          return reply.status(404).send({
            error: 'Evento não encontrado',
            statusCode: 404,
          });
        }

        // Montar filtros
        const where: any = { eventoId };

        if (status) {
          where.status = status;
        }

        if (categoriaId) {
          where.categoriaId = categoriaId;
        }

        if (busca) {
          where.OR = [
            { nomeAtleta: { contains: busca, mode: 'insensitive' } },
            { cpf: { contains: busca } },
            { email: { contains: busca, mode: 'insensitive' } },
          ];
        }

        // Buscar inscrições + count + estatísticas em paralelo
        const [inscricoes, totalCount, estatisticas] = await Promise.all([
          prisma.inscricao.findMany({
            where,
            include: {
              categoria: {
                select: {
                  id: true,
                  nome: true,
                  distancia: true,
                },
              },
              pagamentos: {
                select: {
                  id: true,
                  status: true,
                  metodoPagamento: true,
                },
                orderBy: { criadoEm: 'desc' },
                take: 1,
              },
              kit: {
                select: { id: true, nome: true },
              },
              itensKit: {
                select: {
                  itemKitId: true,
                  tamanho: true,
                  itemKit: { select: { id: true, nome: true, isOpcional: true } },
                },
              },
            },
            orderBy: {
              criadoEm: 'desc',
            },
            skip,
            take: limit,
          }),
          prisma.inscricao.count({ where }),
          prisma.inscricao.groupBy({
            by: ['status'],
            where: { eventoId },
            _count: true,
          }),
        ]);

        return {
          inscricoes,
          estatisticas,
          total: totalCount,
          page,
          limit,
          totalPages: Math.ceil(totalCount / limit),
          hasNextPage: skip + limit < totalCount,
        };
      } catch (error) {
        console.error('Erro ao listar inscricoes do evento:', error);
        return reply.status(500).send({
          error: 'Erro interno do servidor',
          statusCode: 500,
        });
      }
    }
  );

  // GET /api/inscricoes/evento/:eventoId/terceiros/:usuarioId — inscrições feitas como terceiro (admin)
  app.get<{ Params: { eventoId: string; usuarioId: string } }>(
    '/evento/:eventoId/terceiros/:usuarioId',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      try {
        const { eventoId, usuarioId } = request.params;

        const inscricoes = await prisma.inscricao.findMany({
          where: {
            eventoId,
            pedido: { compradorId: usuarioId },
            usuarioId: { not: usuarioId },
          },
          include: {
            categoria: { select: { id: true, nome: true, distancia: true } },
            kit: { select: { id: true, nome: true } },
            itensKit: {
              select: {
                itemKitId: true,
                tamanho: true,
                itemKit: { select: { id: true, nome: true, isOpcional: true } },
              },
            },
            pagamentos: {
              select: { id: true, status: true, metodoPagamento: true },
              orderBy: { criadoEm: 'desc' },
              take: 1,
            },
          },
          orderBy: { criadoEm: 'desc' },
        });

        return reply.send({ inscricoes });
      } catch (error) {
        console.error('Erro ao listar inscrições de terceiros:', error);
        return reply.status(500).send({ error: 'Erro interno do servidor', statusCode: 500 });
      }
    }
  );

  // PATCH /api/inscricoes/:id/concluir - Atleta marca corrida como concluída
  app.patch<{ Params: { id: string } }>('/:id/concluir', { preHandler: [authMiddleware] }, async (request, reply) => {
    try {
      const { id } = request.params;
      const usuarioId = request.usuario!.id;

      const inscricao = await prisma.inscricao.findFirst({ where: { id, usuarioId } });

      if (!inscricao) {
        return reply.status(404).send({ error: 'Inscrição não encontrada' });
      }
      if (inscricao.status !== 'CONFIRMADA') {
        return reply.status(400).send({ error: 'Apenas inscrições confirmadas podem ser marcadas como concluídas' });
      }
      if (inscricao.concluidaPeloAtleta) {
        return reply.status(400).send({ error: 'Corrida já marcada como concluída' });
      }

      const updated = await prisma.inscricao.update({
        where: { id },
        data: { concluidaPeloAtleta: true, concluidaEm: new Date() },
      });

      return reply.send(updated);
    } catch (error) {
      console.error('Erro ao concluir inscrição:', error);
      return reply.status(500).send({ error: 'Erro interno do servidor' });
    }
  });

  // PUT /api/inscricoes/:id/confirmar - Confirmar inscrição manualmente (admin)
  app.put<{ Params: { id: string } }>('/:id/confirmar', { preHandler: [adminMiddleware] }, async (request, reply) => {
    try {
      const { id } = request.params;

      const inscricao = await prisma.inscricao.findUnique({
        where: { id },
      });

      if (!inscricao) {
        return reply.status(404).send({
          error: 'Inscrição não encontrada',
          statusCode: 404,
        });
      }

      if (inscricao.status === 'CONFIRMADA') {
        return reply.status(400).send({
          error: 'Inscrição já está confirmada',
          statusCode: 400,
        });
      }

      // Atualizar status para CONFIRMADA
      await prisma.inscricao.update({
        where: { id },
        data: {
          status: 'CONFIRMADA',
          confirmadaEm: new Date(),
        },
      });

      // Atualizar contadores do kit (se estava reservada)
      if (['RESERVADA', 'PENDENTE_PAGAMENTO'].includes(inscricao.status)) {
        await reservationService.confirmarInscricao(inscricao.kitId);
      }

      invalidarCacheRelatorio(inscricao.eventoId);

      // Marcar pagamento(s) pendentes como APROVADO
      await prisma.pagamento.updateMany({
        where: {
          inscricaoId: id,
          status: { in: ['PENDENTE', 'PROCESSANDO', 'EXPIRADO'] },
        },
        data: {
          status: 'APROVADO',
          pagamentoEm: new Date(),
        },
      });

      // Gerar número do peito (com lock para evitar duplicados)
      const proximoNumero = await numeroPeitoService.gerarNumero(id, inscricao.eventoId);

      console.log(`[Admin] Inscricao ${id} confirmada manualmente! Numero: #${proximoNumero}`);

      // Buscar inscrição atualizada
      const inscricaoAtualizada = await prisma.inscricao.findUnique({
        where: { id },
        include: {
          evento: {
            select: {
              titulo: true,
            },
          },
          categoria: {
            select: {
              nome: true,
              distancia: true,
            },
          },
        },
      });

      return reply.send({
        message: 'Inscrição confirmada com sucesso',
        inscricao: inscricaoAtualizada,
      });
    } catch (error) {
      console.error('Erro ao confirmar inscrição:', error);
      return reply.status(500).send({
        error: 'Erro interno do servidor',
        statusCode: 500,
      });
    }
  });

  // POST /api/inscricoes/admin-create - Criar inscrição manual pelo admin (sem pagamento)
  const adminCriarInscricaoSchema = z.object({
    eventoId: z.string().min(1),
    categoriaId: z.string().min(1),
    nomeAtleta: z.string().min(3),
    cpf: z.string().length(11),
    email: z.string().email(),
    telefone: z.string().min(10),
    dataNascimento: z.string().transform((s) => new Date(s)),
    sexo: z.enum(['M', 'F']),
    cidade: z.string().min(2),
    estado: z.string().length(2),
    equipe: z.string().optional(),
    pcd: z.boolean().optional(),
    tamanhoKit: z.string().optional(),
    kitId: z.string().optional(),
    extras: z.array(z.object({
      itemId: z.string(),
      tamanho: z.string().optional(),
    })).optional().default([]),
  });

  app.post('/admin-create', { preHandler: [adminMiddleware] }, async (request, reply) => {
    try {
      const body = adminCriarInscricaoSchema.parse(request.body);

      // 1. Verificar evento
      const evento = await prisma.evento.findUnique({ where: { id: body.eventoId } });
      if (!evento) {
        return reply.status(404).send({ error: 'Evento não encontrado', statusCode: 404 });
      }

      // 2. Verificar categoria
      const categoria = await prisma.categoria.findFirst({
        where: { id: body.categoriaId, eventoId: body.eventoId },
      });
      if (!categoria) {
        return reply.status(404).send({ error: 'Categoria não encontrada', statusCode: 404 });
      }

      // 3. Verificar disponibilidade de vagas no kit
      const disponibilidade = await reservationService.verificarDisponibilidade(body.kitId ?? null);
      if (!disponibilidade.disponivel) {
        return reply.status(400).send({ error: 'Sem vagas disponíveis neste kit', statusCode: 400 });
      }

      // 4. Resolver usuário (encontrar ou criar)
      let usuarioNovo = false;
      let usuario = await prisma.usuario.findUnique({
        where: { email: body.email },
        select: { id: true, status: true, senha: true },
      });

      if (!usuario) {
        const cpfExiste = await prisma.usuario.findUnique({ where: { cpf: body.cpf } });
        if (cpfExiste) {
          return reply.status(409).send({
            error: 'CPF já cadastrado com outro email.',
            code: 'CPF_DUPLICADO',
            statusCode: 409,
          });
        }
        usuarioNovo = true;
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
            senha: null,
            emailVerificado: false,
            status: 'ATIVO',
            tipo: 'ATLETA',
          },
          select: { id: true, status: true, senha: true },
        });
      }

      const usuarioId = usuario.id;
      const semSenha = usuarioNovo || !usuario.senha;

      // 5. Verificar inscrição duplicada ativa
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
          error: 'Já existe uma inscrição ativa nesta categoria para este atleta.',
          code: 'INSCRICAO_DUPLICADA',
          statusCode: 409,
        });
      }

      // 6. Processar extras do kit (preco sempre 0 para admin)
      const extrasComDetalhes: { itemId: string; nome: string; tamanho?: string; preco: number }[] = [];
      for (const extra of body.extras) {
        const item = await prisma.itemKit.findUnique({ where: { id: extra.itemId }, select: { id: true, nome: true } });
        if (!item) continue;
        extrasComDetalhes.push({ itemId: item.id, nome: item.nome, tamanho: extra.tamanho, preco: 0 });
      }

      // 6b. Verificar disponibilidade do kit (se selecionado)
      if (body.kitId) {
        const kit = await prisma.kit.findFirst({
          where: { id: body.kitId, eventoId: body.eventoId },
          select: { id: true, quantidade: true, quantidadeUsada: true },
        });
        if (!kit) {
          return reply.status(404).send({ error: 'Kit não encontrado.', statusCode: 404 });
        }
        if (kit.quantidade !== null && kit.quantidadeUsada >= kit.quantidade) {
          return reply.status(400).send({ error: 'Kit esgotado para este evento.', statusCode: 400 });
        }
      }

      // 7. Reservar vaga atomicamente no kit
      const vagaReservada = await reservationService.reservarVagaAtomica(body.kitId ?? null);
      if (!vagaReservada) {
        return reply.status(400).send({ error: 'Sem vagas disponíveis. Tente novamente.', statusCode: 400 });
      }

      // 8. Criar inscrição diretamente como CONFIRMADA
      let inscricao;
      try {
        inscricao = await prisma.$transaction(async (tx) => {
          // Limpar inscrições inativas anteriores
          await tx.inscricao.deleteMany({
            where: {
              usuarioId,
              eventoId: body.eventoId,
              categoriaId: body.categoriaId,
              status: { in: ['CANCELADA', 'EXPIRADA', 'REEMBOLSADA'] },
            },
          });

          return await tx.inscricao.create({
            data: {
              usuarioId,
              eventoId: body.eventoId,
              categoriaId: body.categoriaId,
              kitId: body.kitId ?? null,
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
              tamanhoKit: body.tamanhoKit,
              valorInscricao: 0,
              valorDesconto: 0,
              valorExtras: 0,
              extrasJson: extrasComDetalhes.length > 0 ? extrasComDetalhes : undefined,
              valorFinal: 0,
              status: 'CONFIRMADA',
              confirmadaEm: new Date(),
              reservaExpiraEm: null,
            },
          });
        }, { maxWait: 30000, timeout: 30000 });
      } catch (err) {
        await reservationService.liberarVagaReservada(body.kitId ?? null);
        throw err;
      }

      // 9. Mover vaga de reservada para confirmada nos contadores
      await reservationService.confirmarInscricao(body.kitId ?? null);
      invalidarCacheRelatorio(body.eventoId);

      // Verificar se kit/categoria/evento deve ser fechado por esgotamento
      reservationService.verificarEFecharKit(
        body.kitId ?? null,
        body.categoriaId,
        body.eventoId
      ).catch(err => console.error('[Inscricoes] Erro ao verificar fechamento:', err));

      // 9b. Registrar itens do kit na inscrição e incrementar contadores
      if (body.kitId) {
        await prisma.kit.update({
          where: { id: body.kitId },
          data: { quantidadeUsada: { increment: 1 } },
        });

      }

      for (const extra of extrasComDetalhes) {
        await prisma.inscricaoItemKit.upsert({
          where: { inscricaoId_itemKitId: { inscricaoId: inscricao.id, itemKitId: extra.itemId } },
          create: { inscricaoId: inscricao.id, itemKitId: extra.itemId, tamanho: extra.tamanho },
          update: {},
        });
        await prisma.itemKit.update({
          where: { id: extra.itemId },
          data: { quantidadeUsada: { increment: 1 } },
        });
        await decrementarEstoqueItemEvento(extra.itemId, extra.tamanho ?? null, prisma as unknown as Prisma.TransactionClient);
      }

      // 10. Gerar número de peito atomicamente
      await numeroPeitoService.gerarNumero(inscricao.id, body.eventoId);

      // 10. Buscar inscrição atualizada com número
      const inscricaoFinal = await prisma.inscricao.findUnique({
        where: { id: inscricao.id },
        select: { id: true, numero: true, nomeAtleta: true, status: true, categoriaId: true },
      });

      console.log(`[AdminCreate] Inscrição criada: ${inscricao.id} - Número #${inscricaoFinal?.numero}`);

      // Notificação in-app (fire-and-forget) — só se o atleta tiver conta
      if (inscricao.usuarioId) {
        notificarInscricaoConfirmada(inscricao.id)
          .catch(err => console.error('[Notificacoes] Falha ao notificar admin-create:', err));
      }

      // E-mail de confirmação (deduplicado)
      const dedupeKeyAdmin = `INSCRICAO_CONFIRMADA:${inscricao.id}`;
      const jobExisteAdmin = await prisma.emailJob.findUnique({ where: { dedupeKey: dedupeKeyAdmin } });
      if (!jobExisteAdmin) {
        if (semSenha) {
          await passwordResetService.gerarTokenParaNovoUsuario({
            usuarioId,
            email: body.email,
            nome: body.nomeAtleta,
            inscricaoId: inscricao.id,
            nomeEvento: evento.titulo,
            numeroPeito: inscricaoFinal?.numero ?? null,
            dedupeKey: dedupeKeyAdmin,
          });
        } else {
          const linkAcesso = await criarTokenMagicLink(usuarioId, `/atleta/inscricoes/${inscricao.id}`);
          await enqueueEmailJob({
            type: 'INSCRICAO_CONFIRMADA',
            to: body.email,
            dedupeKey: dedupeKeyAdmin,
            payloadJson: {
              nome: body.nomeAtleta,
              nomeEvento: evento.titulo,
              numeroPeito: inscricaoFinal?.numero ?? null,
              linkAcesso,
            },
          });
        }
      }

      return reply.status(201).send({
        message: 'Inscrição criada com sucesso',
        inscricao: inscricaoFinal,
      });

    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({ error: 'Dados inválidos', details: error.errors, statusCode: 400 });
      }
      if ((error as any)?.code === 'P2002') {
        return reply.status(409).send({
          error: 'Já existe uma inscrição ativa nesta categoria.',
          code: 'INSCRICAO_DUPLICADA',
          statusCode: 409,
        });
      }
      console.error('[AdminCreate] Erro:', error);
      return reply.status(500).send({ error: 'Erro interno do servidor', statusCode: 500 });
    }
  });

  // ─── Relatório de Inscrições ──────────────────────────────────────────────
  app.get('/admin/relatorio', {
    preHandler: [adminMiddleware],
  }, async (request, reply) => {
    const query = request.query as {
      dataInicio?: string;
      dataFim?: string;
      eventoId?: string;
      status?: string;
    };

    const { dataInicio, dataFim, eventoId, status } = query;

    // Monta filtro base
    const where: any = {};

    if (eventoId) {
      where.eventoId = eventoId;
    }

    if (dataInicio || dataFim) {
      where.criadoEm = {};
      if (dataInicio) where.criadoEm.gte = new Date(dataInicio);
      if (dataFim) {
        const fim = new Date(dataFim);
        fim.setHours(23, 59, 59, 999);
        where.criadoEm.lte = fim;
      }
    }

    // Filtro de status
    const whereComStatus = { ...where };
    if (status === 'confirmadas') {
      whereComStatus.status = 'CONFIRMADA';
    } else if (status === 'canceladas') {
      whereComStatus.status = { in: ['CANCELADA', 'EXPIRADA', 'REEMBOLSADA'] };
    }
    // status === 'todas' ou ausente → sem filtro de status

    const inscricoes = await prisma.inscricao.findMany({
      where: whereComStatus,
      select: {
        id: true,
        criadoEm: true,
        status: true,
        nomeAtleta: true,
        cpf: true,
        email: true,
        valorFinal: true,
        numero: true,
        evento: { select: { id: true, titulo: true } },
        categoria: { select: { nome: true } },
        pagamentos: {
          select: { status: true, metodoPagamento: true },
          orderBy: { criadoEm: 'desc' },
          take: 1,
        },
      },
      orderBy: { criadoEm: 'desc' },
    });

    // Resumo (sempre conta todas as inscrições do filtro de data/evento)
    const [totalGeral, totalConfirmadas, totalCanceladas] = await Promise.all([
      prisma.inscricao.count({ where }),
      prisma.inscricao.count({ where: { ...where, status: 'CONFIRMADA' } }),
      prisma.inscricao.count({ where: { ...where, status: { in: ['CANCELADA', 'EXPIRADA', 'REEMBOLSADA'] } } }),
    ]);

    return reply.send({
      resumo: {
        total: totalGeral,
        confirmadas: totalConfirmadas,
        canceladas: totalCanceladas,
      },
      inscricoes,
    });
  });

  // POST /api/inscricoes/colaborador-create - Criar inscrição manual pelo colaborador PDV
  const colaboradorCriarInscricaoSchema = z.object({
    eventoId: z.string().min(1),
    categoriaId: z.string().min(1),
    nomeAtleta: z.string().min(3),
    cpf: z.string().length(11),
    email: z.string().email(),
    telefone: z.string().min(10),
    dataNascimento: z.string().transform((s) => new Date(s)),
    sexo: z.enum(['M', 'F']),
    cidade: z.string().min(2),
    estado: z.string().length(2),
    equipe: z.string().optional(),
    pcd: z.boolean().optional(),
    tamanhoKit: z.string().optional(),
    kitId: z.string().optional(),
    extras: z.array(z.object({
      itemId: z.string(),
      tamanho: z.string().optional(),
    })).optional().default([]),
  });

  app.post('/colaborador-create', { preHandler: [colaboradorPdvMiddleware] }, async (request, reply) => {
    try {
      const body = colaboradorCriarInscricaoSchema.parse(request.body);
      const colaboradorId = request.colaboradorPdv!.id;

      // 1. Verificar que o colaborador está autorizado para este evento
      const vinculo = await prisma.colaboradorPdvEvento.findUnique({
        where: { colaboradorId_eventoId: { colaboradorId, eventoId: body.eventoId } },
      });
      if (!vinculo) {
        return reply.status(403).send({ error: 'Evento não autorizado para este colaborador.', statusCode: 403 });
      }

      // 2. Verificar evento
      const evento = await prisma.evento.findUnique({ where: { id: body.eventoId } });
      if (!evento) {
        return reply.status(404).send({ error: 'Evento não encontrado', statusCode: 404 });
      }

      // 3. Verificar categoria
      const categoria = await prisma.categoria.findFirst({
        where: { id: body.categoriaId, eventoId: body.eventoId },
      });
      if (!categoria) {
        return reply.status(404).send({ error: 'Categoria não encontrada', statusCode: 404 });
      }

      // 4. Verificar disponibilidade de vagas no kit
      const disponibilidade = await reservationService.verificarDisponibilidade(body.kitId ?? null);
      if (!disponibilidade.disponivel) {
        return reply.status(400).send({ error: 'Sem vagas disponíveis neste kit', statusCode: 400 });
      }

      // 5. Resolver usuário (encontrar ou criar)
      let usuarioNovoPdv = false;
      let usuario = await prisma.usuario.findUnique({
        where: { email: body.email },
        select: { id: true, status: true, senha: true },
      });

      if (!usuario) {
        const cpfExiste = await prisma.usuario.findUnique({ where: { cpf: body.cpf } });
        if (cpfExiste) {
          return reply.status(409).send({
            error: 'CPF já cadastrado com outro email.',
            code: 'CPF_DUPLICADO',
            statusCode: 409,
          });
        }
        usuarioNovoPdv = true;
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
            senha: null,
            emailVerificado: false,
            status: 'ATIVO',
            tipo: 'ATLETA',
          },
          select: { id: true, status: true, senha: true },
        });
      }

      const usuarioId = usuario.id;
      const semSenhaPdv = usuarioNovoPdv || !usuario.senha;

      // 6. Verificar inscrição duplicada ativa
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
          error: 'Já existe uma inscrição ativa nesta categoria para este atleta.',
          code: 'INSCRICAO_DUPLICADA',
          statusCode: 409,
        });
      }

      // 7. Processar extras do kit (preco sempre 0)
      const extrasComDetalhes: { itemId: string; nome: string; tamanho?: string; preco: number }[] = [];
      for (const extra of body.extras) {
        const item = await prisma.itemKit.findUnique({ where: { id: extra.itemId }, select: { id: true, nome: true } });
        if (!item) continue;
        extrasComDetalhes.push({ itemId: item.id, nome: item.nome, tamanho: extra.tamanho, preco: 0 });
      }

      // 7b. Verificar disponibilidade do kit (se selecionado)
      if (body.kitId) {
        const kit = await prisma.kit.findFirst({
          where: { id: body.kitId, eventoId: body.eventoId },
          select: { id: true, quantidade: true, quantidadeUsada: true },
        });
        if (!kit) {
          return reply.status(404).send({ error: 'Kit não encontrado.', statusCode: 404 });
        }
        if (kit.quantidade !== null && kit.quantidadeUsada >= kit.quantidade) {
          return reply.status(400).send({ error: 'Kit esgotado para este evento.', statusCode: 400 });
        }
      }

      // 8. Reservar vaga atomicamente no kit
      const vagaReservada = await reservationService.reservarVagaAtomica(body.kitId ?? null);
      if (!vagaReservada) {
        return reply.status(400).send({ error: 'Sem vagas disponíveis. Tente novamente.', statusCode: 400 });
      }

      // 9. Criar inscrição diretamente como CONFIRMADA
      let inscricao;
      try {
        inscricao = await prisma.$transaction(async (tx) => {
          await tx.inscricao.deleteMany({
            where: {
              usuarioId,
              eventoId: body.eventoId,
              categoriaId: body.categoriaId,
              status: { in: ['CANCELADA', 'EXPIRADA', 'REEMBOLSADA'] },
            },
          });

          return await tx.inscricao.create({
            data: {
              usuarioId,
              eventoId: body.eventoId,
              categoriaId: body.categoriaId,
              colaboradorPdvId: colaboradorId,
              kitId: body.kitId ?? null,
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
              tamanhoKit: body.tamanhoKit,
              valorInscricao: 0,
              valorDesconto: 0,
              valorExtras: 0,
              extrasJson: extrasComDetalhes.length > 0 ? extrasComDetalhes : undefined,
              valorFinal: 0,
              status: 'CONFIRMADA',
              confirmadaEm: new Date(),
              reservaExpiraEm: null,
            },
          });
        }, { maxWait: 30000, timeout: 30000 });
      } catch (err) {
        await reservationService.liberarVagaReservada(body.kitId ?? null);
        throw err;
      }

      // 10. Mover vaga de reservada para confirmada
      await reservationService.confirmarInscricao(body.kitId ?? null);
      invalidarCacheRelatorio(body.eventoId);

      // Verificar se kit/categoria/evento deve ser fechado por esgotamento
      reservationService.verificarEFecharKit(
        body.kitId ?? null,
        body.categoriaId,
        body.eventoId
      ).catch(err => console.error('[Inscricoes] Erro ao verificar fechamento:', err));

      // 10b. Registrar itens do kit na inscrição e incrementar contadores
      if (body.kitId) {
        await prisma.kit.update({
          where: { id: body.kitId },
          data: { quantidadeUsada: { increment: 1 } },
        });

      }

      for (const extra of extrasComDetalhes) {
        await prisma.inscricaoItemKit.upsert({
          where: { inscricaoId_itemKitId: { inscricaoId: inscricao.id, itemKitId: extra.itemId } },
          create: { inscricaoId: inscricao.id, itemKitId: extra.itemId, tamanho: extra.tamanho },
          update: {},
        });
        await prisma.itemKit.update({
          where: { id: extra.itemId },
          data: { quantidadeUsada: { increment: 1 } },
        });
        await decrementarEstoqueItemEvento(extra.itemId, extra.tamanho ?? null, prisma as unknown as Prisma.TransactionClient);
      }

      // 11. Gerar número de peito
      await numeroPeitoService.gerarNumero(inscricao.id, body.eventoId);

      const inscricaoFinal = await prisma.inscricao.findUnique({
        where: { id: inscricao.id },
        select: {
          id: true,
          numero: true,
          nomeAtleta: true,
          status: true,
          tamanhoKit: true,
          categoria: { select: { nome: true, distancia: true } },
        },
      });

      // E-mail de confirmação (deduplicado)
      const dedupeKeyPdv = `INSCRICAO_CONFIRMADA:${inscricao.id}`;
      const jobExistePdv = await prisma.emailJob.findUnique({ where: { dedupeKey: dedupeKeyPdv } });
      if (!jobExistePdv) {
        if (semSenhaPdv) {
          await passwordResetService.gerarTokenParaNovoUsuario({
            usuarioId,
            email: body.email,
            nome: body.nomeAtleta,
            inscricaoId: inscricao.id,
            nomeEvento: evento.titulo,
            numeroPeito: inscricaoFinal?.numero ?? null,
            dedupeKey: dedupeKeyPdv,
          });
        } else {
          const linkAcesso = await criarTokenMagicLink(usuarioId, `/atleta/inscricoes/${inscricao.id}`);
          await enqueueEmailJob({
            type: 'INSCRICAO_CONFIRMADA',
            to: body.email,
            dedupeKey: dedupeKeyPdv,
            payloadJson: {
              nome: body.nomeAtleta,
              nomeEvento: evento.titulo,
              numeroPeito: inscricaoFinal?.numero ?? null,
              linkAcesso,
            },
          });
        }
      }

      return reply.status(201).send({
        message: 'Inscrição criada com sucesso',
        inscricao: inscricaoFinal,
      });

    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({ error: 'Dados inválidos', details: error.errors, statusCode: 400 });
      }
      if ((error as any)?.code === 'P2002') {
        return reply.status(409).send({
          error: 'Já existe uma inscrição ativa nesta categoria.',
          code: 'INSCRICAO_DUPLICADA',
          statusCode: 409,
        });
      }
      console.error('[ColaboradorCreate] Erro:', error);
      return reply.status(500).send({ error: 'Erro interno do servidor', statusCode: 500 });
    }
  });
}
