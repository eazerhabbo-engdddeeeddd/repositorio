import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { StatusPagamento } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { env } from '../../config/env.js';
import { authMiddleware, adminMiddleware, optionalAuthMiddleware } from '../../middlewares/auth.middleware.js';
import { paymentGateway, mpGateway, asaasGateway, gatewayParaPagamento } from '../../services/gateway/index.js';
import { reservationService } from '../../services/reservation.service.js';
import { numeroPeitoService } from '../../services/numero-peito.service.js';
import { addMinutes } from 'date-fns';
import { criarTokenMagicLink } from '../auth/magic-link.service.js';
import { invalidarCacheRelatorio } from '../../services/kits-cache.js';
import { subcontaService } from '../../services/asaas-subconta.service.js';

// Helper: campos de gateway a salvar no Pagamento
function camposGatewayPix(gatewayId: string) {
  const isAsaas = env.PAYMENT_GATEWAY === 'asaas';
  return {
    mercadopagoId: isAsaas ? null : gatewayId,
    gatewayId:     isAsaas ? gatewayId : undefined,
    gatewaySource: isAsaas ? 'ASAAS' : 'MERCADOPAGO',
  };
}

function camposGatewayCartao(gatewayId: string) {
  const isAsaas = env.PAYMENT_GATEWAY === 'asaas';
  return {
    mercadopagoId: isAsaas ? null : gatewayId,
    gatewayId:     isAsaas ? gatewayId : undefined,
    gatewaySource: isAsaas ? 'ASAAS' : 'MERCADOPAGO',
  };
}

// Helper: resolver split para subconta do evento (100% para a subconta)
async function resolverSplit(eventoId: string) {
  if (env.PAYMENT_GATEWAY !== 'asaas') return undefined;
  const walletId = await subcontaService.obterWalletId(eventoId);
  if (!walletId) return undefined;
  return [{ walletId, percentualValue: 100 }];
}

// ============================================
// SCHEMAS DE VALIDACAO
// ============================================

const gerarPixSchema = z.object({
  inscricaoId: z.string().min(1, 'ID da inscricao e obrigatorio'),
});

// Aceita MP token (campo token) OU Asaas creditCardToken (campo token igualmente)
// Para Asaas: o token vem de POST /pagamentos/tokenizar-cartao
const gerarCartaoSchema = z.object({
  inscricaoId: z.string().min(1, 'ID da inscricao e obrigatorio'),
  token: z.string().min(1, 'Token do cartao e obrigatorio'),
  parcelas: z.number().min(1).max(12).default(1),
});

const tokenizarCartaoSchema = z.object({
  inscricaoId:  z.string().min(1),
  holderName:   z.string().min(1, 'Nome no cartão é obrigatório'),
  number:       z.string().min(13).max(19),
  expiryMonth:  z.string().length(2),
  expiryYear:   z.string().length(4),
  ccv:          z.string().min(3).max(4),
});

// ============================================
// ROTAS DE PAGAMENTO
// ============================================

export async function pagamentosRoutes(app: FastifyInstance) {

  /**
   * POST /api/pagamentos/pix
   * Gerar pagamento PIX para uma inscricao
   */
  app.post('/pix', { preHandler: [authMiddleware] }, async (request, reply) => {
    try {
      const { inscricaoId } = gerarPixSchema.parse(request.body);
      const usuarioId = (request as any).usuario.id;

      console.log(`[Pagamento PIX] Gerando para inscricao ${inscricaoId}`);

      // 1. Buscar inscricao
      const inscricao = await prisma.inscricao.findUnique({
        where: { id: inscricaoId },
        include: {
          evento: { select: { titulo: true } },
          categoria: { select: { nome: true, distancia: true } },
        }
      });

      if (!inscricao) {
        return reply.status(404).send({ error: 'Inscricao nao encontrada' });
      }

      // Verificar se pertence ao usuario
      if (inscricao.usuarioId !== usuarioId) {
        return reply.status(403).send({ error: 'Inscricao nao pertence a este usuario' });
      }

      // 2. Validar status da inscricao
      if (!['RESERVADA', 'PENDENTE_PAGAMENTO'].includes(inscricao.status)) {
        return reply.status(400).send({
          error: 'Inscricao nao esta em status de pagamento',
          statusAtual: inscricao.status
        });
      }

      // 3. Validar expiracao da reserva
      if (inscricao.reservaExpiraEm && new Date(inscricao.reservaExpiraEm) < new Date()) {
        return reply.status(400).send({
          error: 'Reserva expirou. Faca uma nova inscricao.'
        });
      }

      // 4. Verificar se ja tem pagamento PIX pendente
      // $primary(): leitura consistente — evita criar PIX duplicado logo após o primeiro
      const pagamentoExistente = await (prisma as any).$primary().pagamento.findFirst({
        where: {
          inscricaoId: inscricao.id,
          metodoPagamento: 'PIX',
          status: 'PENDENTE',
        }
      });

      if (pagamentoExistente && pagamentoExistente.pixExpiresEm && new Date(pagamentoExistente.pixExpiresEm) > new Date()) {
        // Retornar pagamento existente se ainda valido
        return reply.send({
          pagamento: {
            id: pagamentoExistente.id,
            status: pagamentoExistente.status,
            pixQrCode: pagamentoExistente.pixQrCode,
            pixQrCodeBase64: pagamentoExistente.pixQrCodeBase64,
            pixCopiaECola: pagamentoExistente.pixCopiaECola,
            vencimento: pagamentoExistente.pixExpiresEm,
            valorCentavos: pagamentoExistente.valor,
          },
          inscricao: {
            id: inscricao.id,
            status: inscricao.status,
          }
        });
      }

      // 5. Criar pagamento no gateway ativo
      const descricao = `${inscricao.evento.titulo} - ${inscricao.categoria.nome} ${inscricao.categoria.distancia}`;

      const pixResult = await paymentGateway.criarPagamentoPix({
        inscricaoId: inscricao.id,
        valorCentavos: inscricao.valorFinal,
        email: inscricao.email,
        cpf: inscricao.cpf,
        nomeCompleto: inscricao.nomeAtleta,
        descricao,
        split: await resolverSplit(inscricao.eventoId),
      });

      // 6. Salvar pagamento no banco
      const pagamento = await prisma.pagamento.create({
        data: {
          inscricaoId: inscricao.id,
          ...camposGatewayPix(pixResult.gatewayId),
          valor: inscricao.valorFinal,
          valorLiquido: inscricao.valorFinal,
          metodoPagamento: 'PIX',
          status: 'PENDENTE',
          pixQrCode: pixResult.qrCode,
          pixQrCodeBase64: pixResult.qrCode,   // Asaas retorna base64 em qrCode
          pixCopiaECola: pixResult.copiaECola,
          pixExpiresEm: pixResult.vencimento,
          expiresEm: pixResult.vencimento,
        }
      });

      // 7. Atualizar status da inscricao para PENDENTE_PAGAMENTO
      if (inscricao.status === 'RESERVADA') {
        await prisma.inscricao.update({
          where: { id: inscricao.id },
          data: { status: 'PENDENTE_PAGAMENTO' }
        });
      }

      // 8. Enfileirar email com QR code e copia e cola
      await prisma.emailJob.create({
        data: {
          type: 'PIX_GERADO',
          to: inscricao.email,
          payloadJson: {
            nome: inscricao.nomeAtleta,
            nomeEvento: inscricao.evento.titulo,
            valor: pagamento.valor,
            pixCopiaECola: pagamento.pixCopiaECola ?? '',
            pixQrCodeBase64: pagamento.pixQrCodeBase64 ?? '',
            pixExpiresEm: pagamento.pixExpiresEm?.toISOString() ?? null,
          },
          dedupeKey: `pix-gerado-${pagamento.id}`,
        },
      }).catch((e) => console.error('[Pagamento PIX] Erro ao enfileirar email:', e));

      console.log(`[Pagamento PIX] Criado: ${pagamento.id} - gateway: ${pixResult.gatewayId}`);

      return reply.status(201).send({
        pagamento: {
          id: pagamento.id,
          status: pagamento.status,
          pixQrCode: pagamento.pixQrCode,
          pixQrCodeBase64: pagamento.pixQrCodeBase64,
          pixCopiaECola: pagamento.pixCopiaECola,
          vencimento: pagamento.pixExpiresEm,
          valorCentavos: pagamento.valor,
        },
        inscricao: {
          id: inscricao.id,
          status: 'PENDENTE_PAGAMENTO',
        }
      });

    } catch (error: any) {
      console.error('[Pagamento PIX] Erro:', error);

      if (error instanceof z.ZodError) {
        return reply.status(400).send({
          error: 'Dados invalidos',
          details: error.errors
        });
      }

      return reply.status(500).send({
        error: 'Erro ao gerar pagamento PIX',
        message: error.message
      });
    }
  });

  /**
   * POST /api/pagamentos/cartao
   * Processar pagamento com cartao de credito
   */
  app.post('/cartao', { preHandler: [authMiddleware] }, async (request, reply) => {
    try {
      const { inscricaoId, token, parcelas } = gerarCartaoSchema.parse(request.body);
      const usuarioId = (request as any).usuario.id;

      console.log(`[Pagamento Cartao] Processando para inscricao ${inscricaoId}`);

      // 1. Buscar inscricao
      const inscricao = await prisma.inscricao.findUnique({
        where: { id: inscricaoId },
        include: {
          evento: { select: { titulo: true } },
          categoria: { select: { nome: true, distancia: true } },
        }
      });

      if (!inscricao) {
        return reply.status(404).send({ error: 'Inscricao nao encontrada' });
      }

      if (inscricao.usuarioId !== usuarioId) {
        return reply.status(403).send({ error: 'Inscricao nao pertence a este usuario' });
      }

      // 2. Validar status
      if (!['RESERVADA', 'PENDENTE_PAGAMENTO'].includes(inscricao.status)) {
        return reply.status(400).send({
          error: 'Inscricao nao esta em status de pagamento',
          statusAtual: inscricao.status
        });
      }

      // 3. Validar expiracao
      if (inscricao.reservaExpiraEm && new Date(inscricao.reservaExpiraEm) < new Date()) {
        return reply.status(400).send({
          error: 'Reserva expirou. Faca uma nova inscricao.'
        });
      }

      // 4. Verificar se já tem pagamento de cartão pendente/aprovado (evitar dupla cobrança)
      const pagamentoCartaoExistente = await (prisma as any).$primary().pagamento.findFirst({
        where: {
          inscricaoId: inscricao.id,
          metodoPagamento: 'CARTAO_CREDITO',
          status: { in: ['PENDENTE', 'PROCESSANDO', 'APROVADO'] },
        },
        select: { id: true, status: true },
      });

      if (pagamentoCartaoExistente) {
        return reply.status(409).send({
          error: 'Já existe um pagamento com cartão em andamento para esta inscrição',
          pagamentoId: pagamentoCartaoExistente.id,
          status: pagamentoCartaoExistente.status,
        });
      }

      // 5. Criar pagamento no gateway ativo
      const descricao = `${inscricao.evento.titulo} - ${inscricao.categoria.nome} ${inscricao.categoria.distancia}`;

      const cartaoResult = await paymentGateway.criarPagamentoCartao({
        inscricaoId: inscricao.id,
        valorCentavos: inscricao.valorFinal,
        email: inscricao.email,
        cpf: inscricao.cpf,
        nomeCompleto: inscricao.nomeAtleta,
        token,
        parcelas,
        descricao,
        split: await resolverSplit(inscricao.eventoId),
      });

      // 5. Salvar pagamento no banco
      const statusPagamento = paymentGateway.mapearStatus(cartaoResult.status);

      const pagamento = await prisma.pagamento.create({
        data: {
          inscricaoId: inscricao.id,
          ...camposGatewayCartao(cartaoResult.gatewayId),
          valor: inscricao.valorFinal,
          valorLiquido: inscricao.valorFinal,
          metodoPagamento: 'CARTAO_CREDITO',
          status: statusPagamento,
          cartaoBandeira: cartaoResult.cartaoBandeira,
          cartaoUltimosDigitos: cartaoResult.cartaoUltimosDigitos,
          pagamentoEm: cartaoResult.aprovado ? new Date() : null,
        }
      });

      // 6. Se aprovado, confirmar inscricao
      if (cartaoResult.aprovado) {
        console.log(`[Pagamento Cartao] APROVADO! Confirmando inscricao ${inscricao.id}`);

        // Atualizar inscricao
        await prisma.inscricao.update({
          where: { id: inscricao.id },
          data: {
            status: 'CONFIRMADA',
            confirmadaEm: new Date(),
          }
        });

        // Atualizar contadores do kit (reserva -> confirmada)
        await reservationService.confirmarInscricao(inscricao.kitId);
        invalidarCacheRelatorio(inscricao.eventoId);

        // Verificar se kit/categoria/evento deve ser fechado por esgotamento
        reservationService.verificarEFecharKit(
          inscricao.kitId,
          inscricao.categoriaId,
          inscricao.eventoId
        ).catch(err => console.error('[Pagamentos] Erro ao verificar fechamento:', err));

        // Gerar numero de peito (com lock para evitar duplicados)
        const proximoNumero = await numeroPeitoService.gerarNumero(
          inscricao.id,
          inscricao.eventoId
        );

        console.log(`[Pagamento Cartao] Inscricao confirmada! Numero: #${proximoNumero}`);

        // Enfileirar email de confirmação com magic link (mesmo padrão do webhook PIX)
        const dedupeKey = `INSCRICAO_CONFIRMADA:${inscricao.id}`;
        const jobExiste = await prisma.emailJob.findUnique({ where: { dedupeKey } });
        if (!jobExiste) {
          const linkAcesso = await criarTokenMagicLink(
            inscricao.usuarioId,
            `/atleta/inscricoes/${inscricao.id}`
          );
          await prisma.emailJob.create({
            data: {
              type: 'INSCRICAO_CONFIRMADA',
              to: inscricao.email,
              dedupeKey,
              payloadJson: {
                nome: inscricao.nomeAtleta,
                nomeEvento: inscricao.evento.titulo,
                numeroPeito: proximoNumero,
                linkAcesso,
              },
            },
          });
        }

        return reply.send({
          sucesso: true,
          pagamento: {
            id: pagamento.id,
            status: 'APROVADO',
            cartaoBandeira: pagamento.cartaoBandeira,
            cartaoUltimosDigitos: pagamento.cartaoUltimosDigitos,
          },
          inscricao: {
            id: inscricao.id,
            status: 'CONFIRMADA',
            numero: proximoNumero,
          }
        });

      } else if (cartaoResult.pendingChallenge) {
        // 3DS challenge requerido — manter inscrição RESERVADA e aguardar webhook
        console.log(`[Pagamento Cartao] 🔐 3DS pendente para inscricao ${inscricao.id}`);

        return reply.send({
          sucesso: false,
          pendingChallenge: true,
          pagamentoId: pagamento.id,
          externalResourceUrl: cartaoResult.externalResourceUrl,
          creq: cartaoResult.creq,
        });

      } else {
        // Pagamento recusado
        console.log(`[Pagamento Cartao] ${cartaoResult.status}: ${cartaoResult.statusDetail}`);

        // Cancelar inscrição imediatamente ao recusar cartão
        await prisma.inscricao.update({
          where: { id: inscricao.id },
          data: { status: 'CANCELADA', canceladaEm: new Date() },
        });
        await reservationService.liberarVagaReservada(inscricao.categoriaId);

        return reply.send({
          sucesso: false,
          pagamento: {
            id: pagamento.id,
            status: statusPagamento,
            statusDetail: cartaoResult.statusDetail,
          },
          inscricao: {
            id: inscricao.id,
            status: inscricao.status,
          },
          mensagem: cartaoResult.statusDetail === 'cc_rejected_insufficient_amount'
            ? 'Saldo insuficiente no cartao'
            : cartaoResult.statusDetail === 'cc_rejected_bad_filled_card_number'
            ? 'Numero do cartao invalido'
            : cartaoResult.statusDetail === 'cc_rejected_bad_filled_security_code'
            ? 'Codigo de seguranca invalido'
            : 'Pagamento nao aprovado. Tente novamente ou use outro cartao.'
        });
      }

    } catch (error: any) {
      console.error('[Pagamento Cartao] Erro:', error);

      if (error instanceof z.ZodError) {
        return reply.status(400).send({
          error: 'Dados invalidos',
          details: error.errors
        });
      }

      return reply.status(500).send({
        error: 'Erro ao processar pagamento',
        message: error.message
      });
    }
  });

  // ============================================
  // ROTAS ADMIN — FATURAMENTO
  // ============================================

  /**
   * GET /api/pagamentos/admin/faturamento
   * Resumo de faturamento geral + breakdown por evento
   */
  app.get('/admin/faturamento', { preHandler: [adminMiddleware] }, async (_request, reply) => {
    try {
      function sumarizar(pagamentos: { valor: number }[]) {
        return {
          valor: pagamentos.reduce((acc, p) => acc + p.valor, 0),
          quantidade: pagamentos.length,
        };
      }

      const [confirmadas, naoFinalizadas, reembolsadas, eventos] = await Promise.all([
        prisma.pagamento.aggregate({
          where: { status: 'APROVADO' },
          _sum: { valor: true },
          _count: { _all: true },
        }),
        prisma.pagamento.aggregate({
          where: { status: { in: ['EXPIRADO', 'RECUSADO', 'CANCELADO'] } },
          _sum: { valor: true },
          _count: { _all: true },
        }),
        prisma.pagamento.aggregate({
          where: { status: { in: ['REEMBOLSADO', 'ESTORNADO'] } },
          _sum: { valor: true },
          _count: { _all: true },
        }),
        prisma.evento.findMany({
          orderBy: { dataEvento: 'desc' },
          select: {
            id: true,
            titulo: true,
            dataEvento: true,
            cidade: true,
            estado: true,
            inscricoes: {
              select: {
                pagamentos: {
                  select: { status: true, valor: true },
                },
              },
            },
          },
        }),
      ]);

      const eventosData = eventos.map((evento) => {
        const todos = evento.inscricoes.flatMap((i) => i.pagamentos);
        return {
          id: evento.id,
          titulo: evento.titulo,
          dataEvento: evento.dataEvento,
          cidade: evento.cidade,
          estado: evento.estado,
          confirmadas: sumarizar(todos.filter((p) => p.status === 'APROVADO')),
          naoFinalizadas: sumarizar(todos.filter((p) => ['EXPIRADO', 'RECUSADO', 'CANCELADO'].includes(p.status))),
          reembolsadas: sumarizar(todos.filter((p) => ['REEMBOLSADO', 'ESTORNADO'].includes(p.status))),
        };
      });

      return reply.send({
        totais: {
          confirmadas: { valor: confirmadas._sum.valor ?? 0, quantidade: confirmadas._count._all },
          naoFinalizadas: { valor: naoFinalizadas._sum.valor ?? 0, quantidade: naoFinalizadas._count._all },
          reembolsadas: { valor: reembolsadas._sum.valor ?? 0, quantidade: reembolsadas._count._all },
        },
        eventos: eventosData,
      });
    } catch (error) {
      console.error('[Faturamento Admin] Erro:', error);
      return reply.status(500).send({ error: 'Erro ao buscar dados de faturamento' });
    }
  });

  /**
   * GET /api/pagamentos/admin/faturamento/:eventoId
   * Faturamento detalhado de um evento específico
   */
  app.get<{ Params: { eventoId: string } }>('/admin/faturamento/:eventoId', { preHandler: [adminMiddleware] }, async (request, reply) => {
    try {
      const { eventoId } = request.params;

      function sumarizar(pagamentos: { valor: number }[]) {
        return {
          valor: pagamentos.reduce((acc, p) => acc + p.valor, 0),
          quantidade: pagamentos.length,
        };
      }

      const [evento, transacoes] = await Promise.all([
        prisma.evento.findUnique({
          where: { id: eventoId },
          select: {
            id: true,
            titulo: true,
            dataEvento: true,
            cidade: true,
            estado: true,
            inscricoes: {
              select: {
                pagamentos: {
                  select: { status: true, valor: true },
                },
              },
            },
          },
        }),
        prisma.pagamento.findMany({
          where: {
            OR: [
              { inscricao: { eventoId } },
              { pedido: { eventoId } },
            ],
          },
          orderBy: { criadoEm: 'desc' },
          take: 50,
          select: {
            id: true,
            valor: true,
            valorLiquido: true,
            taxaGateway: true,
            metodoPagamento: true,
            status: true,
            criadoEm: true,
            pagamentoEm: true,
            inscricao: {
              select: {
                id: true,
                nomeAtleta: true,
                cpf: true,
                email: true,
                telefone: true,
                dataNascimento: true,
                cidade: true,
                estado: true,
                categoria: { select: { nome: true, distancia: true } },
              },
            },
          },
        }),
      ]);

      if (!evento) {
        return reply.status(404).send({ error: 'Evento não encontrado' });
      }

      const todos = evento.inscricoes.flatMap((i) => i.pagamentos);

      // Vendas por categoria — todas as categorias do evento + contagem de inscrições com pagamento APROVADO
      const [todasCategorias, gruposCategoria] = await Promise.all([
        prisma.categoria.findMany({
          where: { eventoId },
          select: { id: true, nome: true, distancia: true },
          orderBy: { nome: 'asc' },
        }),
        prisma.inscricao.groupBy({
          by: ['categoriaId'],
          where: {
            eventoId,
            status: 'CONFIRMADA',
            pagamentos: { some: { status: 'APROVADO' } },
          },
          _count: { id: true },
          _sum: { valorFinal: true },
        }),
      ]);

      const parseKm = (d: string) => parseFloat(d.replace(',', '.').replace(/[^\d.]/g, '')) || 0;

      const vendasPorCategoria = todasCategorias.map((cat) => {
        const grupo = gruposCategoria.find((g) => g.categoriaId === cat.id);
        return {
          categoriaId: cat.id,
          nome: cat.nome,
          distancia: cat.distancia,
          quantidade: grupo?._count.id ?? 0,
          valorTotal: grupo?._sum.valorFinal ?? 0,
        };
      }).sort((a, b) => parseKm(a.distancia) - parseKm(b.distancia));

      return reply.send({
        evento: {
          id: evento.id,
          titulo: evento.titulo,
          dataEvento: evento.dataEvento,
          cidade: evento.cidade,
          estado: evento.estado,
        },
        resumo: {
          confirmadas: sumarizar(todos.filter((p) => p.status === 'APROVADO')),
          pendentes: sumarizar(todos.filter((p) => ['PENDENTE', 'PROCESSANDO'].includes(p.status))),
          naoFinalizadas: sumarizar(todos.filter((p) => ['EXPIRADO', 'RECUSADO', 'CANCELADO'].includes(p.status))),
          reembolsadas: sumarizar(todos.filter((p) => ['REEMBOLSADO', 'ESTORNADO'].includes(p.status))),
        },
        transacoes,
        vendasPorCategoria,
      });
    } catch (error) {
      console.error('[Faturamento Evento Admin] Erro:', error);
      return reply.status(500).send({ error: 'Erro ao buscar faturamento do evento' });
    }
  });

  /**
   * GET /api/pagamentos/:id
   * Consultar status de um pagamento
   *
   * IMPORTANTE: Se o pagamento estiver PENDENTE, consulta o Mercado Pago
   * para verificar se o status mudou (fallback quando webhook não funciona)
   */
  app.get<{ Params: { id: string } }>('/:id', { preHandler: [optionalAuthMiddleware] }, async (request, reply) => {
    try {
      const { id } = request.params;

      // $primary(): polling de status — precisa refletir writes do webhook imediatamente
      let pagamento = await (prisma as any).$primary().pagamento.findUnique({
        where: { id },
        include: {
          inscricao: {
            select: {
              id: true,
              usuarioId: true,
              categoriaId: true,
              eventoId: true,
              status: true,
              numero: true,
              evento: { select: { titulo: true } },
              categoria: { select: { nome: true } },
            }
          }
        }
      });

      if (!pagamento) {
        return reply.status(404).send({ error: 'Pagamento nao encontrado' });
      }

      const usuarioLogado = request.usuario;
      if (
        usuarioLogado &&
        usuarioLogado.tipo !== 'ADMIN' &&
        pagamento.inscricao.usuarioId !== usuarioLogado.id
      ) {
        return reply.status(403).send({ error: 'Pagamento não pertence a este usuário', code: 'WRONG_USER', statusCode: 403 });
      }

      // C3 — Este endpoint é somente leitura. Toda confirmação de inscrição passa
      // exclusivamente pelo webhook.worker.ts (com advisory lock e deduplicação).
      // Consultar o gateway apenas para atualizar o status do pagamento no banco —
      // sem confirmar inscrição, sem alterar contadores de vaga, sem gerar número de peito.
      const gatewayPaymentId = (pagamento as any).gatewayId ?? pagamento.mercadopagoId;
      if (pagamento.status === 'PENDENTE' && gatewayPaymentId) {
        try {
          // Usa o gateway correto baseado na fonte do pagamento (para históricos MP)
          const gw = gatewayParaPagamento((pagamento as any).gatewaySource);
          const consulta = await gw.consultarPagamento(gatewayPaymentId);
          const statusInterno = gw.mapearStatus(consulta.status);

          if (statusInterno !== pagamento.status) {
            await prisma.pagamento.update({
              where: { id: pagamento.id },
              data: {
                status: statusInterno,
                gatewayStatus: consulta.status,
                pagamentoEm: consulta.dateApproved ? new Date(consulta.dateApproved) : null,
              },
            });

            // Recarregar pagamento com dados atualizados
            pagamento = await prisma.pagamento.findUnique({
              where: { id },
              include: {
                inscricao: {
                  select: {
                    id: true,
                    usuarioId: true,
                    categoriaId: true,
                    eventoId: true,
                    status: true,
                    numero: true,
                    evento: { select: { titulo: true } },
                    categoria: { select: { nome: true } },
                  },
                },
              },
            });
          }
        } catch (gwError) {
          console.error('[Consultar Pagamento] Erro ao consultar gateway:', gwError);
        }
      }

      return reply.send({ pagamento });

    } catch (error) {
      console.error('[Consultar Pagamento] Erro:', error);
      return reply.status(500).send({ error: 'Erro ao consultar pagamento' });
    }
  });

  /**
   * GET /api/pagamentos/inscricao/:inscricaoId
   * Listar pagamentos de uma inscricao
   */
  app.get<{ Params: { inscricaoId: string } }>('/inscricao/:inscricaoId', { preHandler: [authMiddleware] }, async (request, reply) => {
    try {
      const { inscricaoId } = request.params;
      const usuarioId = (request as any).usuario.id;

      const inscricao = await prisma.inscricao.findUnique({
        where: { id: inscricaoId },
        select: { usuarioId: true }
      });

      if (!inscricao) {
        return reply.status(404).send({ error: 'Inscricao nao encontrada' });
      }

      if (inscricao.usuarioId !== usuarioId) {
        return reply.status(403).send({ error: 'Inscricao nao pertence a este usuario' });
      }

      const pagamentos = await prisma.pagamento.findMany({
        where: { inscricaoId },
        orderBy: { criadoEm: 'desc' }
      });

      return reply.send({ pagamentos });

    } catch (error) {
      console.error('[Listar Pagamentos] Erro:', error);
      return reply.status(500).send({ error: 'Erro ao listar pagamentos' });
    }
  });

  /**
   * POST /api/pagamentos/tokenizar-cartao
   *
   * Asaas: tokeniza os dados brutos do cartão via /creditCard/tokenize.
   * Retorna `creditCardToken` para usar em POST /cartao.
   *
   * MercadoPago: não suportado aqui — use MercadoPago.js no frontend.
   */
  app.post('/tokenizar-cartao', { preHandler: [authMiddleware] }, async (request, reply) => {
    if (env.PAYMENT_GATEWAY !== 'asaas') {
      return reply.status(400).send({
        error: 'Tokenização server-side disponível apenas com PAYMENT_GATEWAY=asaas. ' +
               'Use MercadoPago.js no frontend para tokenizar o cartão.',
      });
    }

    try {
      const body = tokenizarCartaoSchema.parse(request.body);
      const usuarioId = (request as any).usuario.id;

      // Buscar inscrição para obter cpf/email/nome
      const inscricao = await prisma.inscricao.findUnique({
        where: { id: body.inscricaoId },
        select: { usuarioId: true, cpf: true, email: true, nomeAtleta: true,
                  telefone: true, cidade: true, estado: true },
      });

      if (!inscricao) {
        return reply.status(404).send({ error: 'Inscrição não encontrada' });
      }
      if (inscricao.usuarioId !== usuarioId) {
        return reply.status(403).send({ error: 'Inscrição não pertence a este usuário' });
      }

      const resultado = await (paymentGateway as any).tokenizarCartao({
        inscricaoId:  body.inscricaoId,
        cpf:          inscricao.cpf,
        email:        inscricao.email,
        nomeCompleto: inscricao.nomeAtleta,
        holderName:   body.holderName,
        number:       body.number,
        expiryMonth:  body.expiryMonth,
        expiryYear:   body.expiryYear,
        ccv:          body.ccv,
      });

      return reply.send({
        creditCardToken: resultado.creditCardToken,
        brand:    resultado.brand,
        lastFour: resultado.lastFour,
      });

    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({ error: 'Dados inválidos', details: error.errors });
      }
      console.error('[Tokenizar Cartão] Erro:', error.message);
      return reply.status(500).send({ error: error.message || 'Erro ao tokenizar cartão' });
    }
  });

  /**
   * GET /api/pagamentos/diagnostico
   * Rota de diagnóstico para verificar configuração do gateway
   * Apenas em desenvolvimento
   */
  if (env.NODE_ENV === 'development') {
    app.get('/diagnostico', async (_request, reply) => {
      try {
        const isAsaas = env.PAYMENT_GATEWAY === 'asaas';
        return reply.send({
          ambiente: env.NODE_ENV,
          gateway: {
            ativo: env.PAYMENT_GATEWAY,
            ...(isAsaas
              ? {
                  ambiente: env.ASAAS_ENVIRONMENT,
                  apiKeyPrefix: env.ASAAS_API_KEY?.substring(0, 20) + '...',
                }
              : {
                  modo: env.MERCADOPAGO_USE_TEST ? 'TESTE 🧪' : 'PRODUÇÃO 🚀',
                  accessTokenPrefix: env.mercadopagoAccessToken.substring(0, 30) + '...',
                }),
          },
          backend: { url: env.BACKEND_URL, port: env.PORT },
          frontend: { url: env.FRONTEND_URL },
        });
      } catch (error: any) {
        return reply.status(500).send({ error: 'Erro ao obter diagnóstico', message: error.message });
      }
    });
  }

  // ============================================
  // RELATÓRIO DE FATURAMENTO (com filtros)
  // ============================================

  /**
   * GET /api/pagamentos/admin/relatorio/faturamento
   * Relatório de vendas com filtros de data, evento e status
   */
  app.get('/admin/relatorio/faturamento', { preHandler: [adminMiddleware] }, async (request, reply) => {
    try {
      const querySchema = z.object({
        dataInicio: z.string().optional(),
        dataFim:    z.string().optional(),
        eventoId:   z.string().optional(),
        status:     z.enum(['confirmadas', 'naoFinalizadas', 'reembolsadas', 'todas']).optional().default('todas'),
      });
      const { dataInicio, dataFim, eventoId, status } = querySchema.parse(request.query);

      // Monta filtro de data
      const filtroCriadoEm: Record<string, Date> = {};
      if (dataInicio) filtroCriadoEm.gte = new Date(dataInicio);
      if (dataFim) {
        const fim = new Date(dataFim);
        fim.setHours(23, 59, 59, 999);
        filtroCriadoEm.lte = fim;
      }

      // Monta filtro base (data + evento)
      const whereBase: Record<string, any> = {};
      if (Object.keys(filtroCriadoEm).length > 0) whereBase.criadoEm = filtroCriadoEm;
      if (eventoId) whereBase.OR = [{ inscricao: { eventoId } }, { pedido: { eventoId } }];

      // Filtro de status
      const statusConfirmadas:    StatusPagamento[] = ['APROVADO'];
      const statusNaoFinalizadas: StatusPagamento[] = ['EXPIRADO', 'RECUSADO', 'CANCELADO', 'PENDENTE'];
      const statusReembolsadas:   StatusPagamento[] = ['REEMBOLSADO', 'ESTORNADO'];

      const statusWhere: Record<string, any> = {};
      if (status === 'confirmadas')    statusWhere.status = { in: statusConfirmadas };
      if (status === 'naoFinalizadas') statusWhere.status = { in: statusNaoFinalizadas };
      if (status === 'reembolsadas')   statusWhere.status = { in: statusReembolsadas };

      const where = { ...whereBase, ...statusWhere };

      // Busca paralela: aggregates por grupo + transações
      const [aggConfirmadas, aggNaoFinalizadas, aggReembolsadas, transacoes] = await Promise.all([
        prisma.pagamento.aggregate({
          where: { ...whereBase, status: { in: statusConfirmadas } },
          _sum:   { valor: true },
          _count: { _all: true },
        }),
        prisma.pagamento.aggregate({
          where: { ...whereBase, status: { in: statusNaoFinalizadas } },
          _sum:   { valor: true },
          _count: { _all: true },
        }),
        prisma.pagamento.aggregate({
          where: { ...whereBase, status: { in: statusReembolsadas } },
          _sum:   { valor: true },
          _count: { _all: true },
        }),
        prisma.pagamento.findMany({
          where,
          orderBy: { criadoEm: 'desc' },
          select: {
            id: true,
            criadoEm: true,
            pagamentoEm: true,
            valor: true,
            valorLiquido: true,
            metodoPagamento: true,
            status: true,
            inscricao: {
              select: {
                nomeAtleta: true,
                cpf: true,
                email: true,
                evento:   { select: { id: true, titulo: true } },
                categoria: { select: { nome: true } },
              },
            },
          },
        }),
      ]);

      const totalValor = (aggConfirmadas._sum?.valor ?? 0) + (aggNaoFinalizadas._sum?.valor ?? 0) + (aggReembolsadas._sum?.valor ?? 0);
      const totalQtd   = (aggConfirmadas._count?._all ?? 0) + (aggNaoFinalizadas._count?._all ?? 0) + (aggReembolsadas._count?._all ?? 0);

      return {
        resumo: {
          confirmadas:    { valor: aggConfirmadas._sum?.valor    ?? 0, quantidade: aggConfirmadas._count?._all    ?? 0 },
          naoFinalizadas: { valor: aggNaoFinalizadas._sum?.valor ?? 0, quantidade: aggNaoFinalizadas._count?._all ?? 0 },
          reembolsadas:   { valor: aggReembolsadas._sum?.valor   ?? 0, quantidade: aggReembolsadas._count?._all   ?? 0 },
          total:          { valor: totalValor, quantidade: totalQtd },
        },
        transacoes,
      };
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({ error: 'Parâmetros inválidos', details: error.errors });
      }
      console.error('Erro ao gerar relatório de faturamento:', error);
      return reply.status(500).send({ error: 'Erro interno do servidor', statusCode: 500 });
    }
  });
}
