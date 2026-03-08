import crypto from 'crypto';
import { FastifyInstance } from 'fastify';
import { prisma } from '../../config/database.js';
import { env } from '../../config/env.js';
import { paymentService } from '../../services/payment.service.js';
import { reservationService } from '../../services/reservation.service.js';
import { numeroPeitoService } from '../../services/numero-peito.service.js';
import { StatusPagamento } from '@prisma/client';
import { criarTokenMagicLink } from '../auth/magic-link.service.js';
import { notificarInscricaoConfirmada } from '../notificacoes/notificacoes.service.js';

/**
 * Verifica a assinatura HMAC-SHA256 do Mercado Pago.
 * Formato do header x-signature: ts=<timestamp>,v1=<hmac>
 * Mensagem assinada: id:<paymentId>;request-id:<xRequestId>;ts:<ts>
 */
function verificarAssinaturaMP(
  xSignature: string,
  xRequestId: string,
  paymentId: string,
  secret: string
): boolean {
  const parts: Record<string, string> = {};
  for (const part of xSignature.split(',')) {
    const idx = part.indexOf('=');
    if (idx > 0) parts[part.slice(0, idx).trim()] = part.slice(idx + 1).trim();
  }

  const { ts, v1 } = parts;
  if (!ts || !v1) return false;

  const message = `id:${paymentId};request-id:${xRequestId};ts:${ts}`;
  const expected = crypto.createHmac('sha256', secret).update(message).digest('hex');

  try {
    return crypto.timingSafeEqual(Buffer.from(v1, 'hex'), Buffer.from(expected, 'hex'));
  } catch {
    return false;
  }
}

// ─── Processamento pesado isolado — executa APÓS o reply HTTP ────────────────
async function processarWebhookEmBackground({
  pagamento,
  pagamentoId,
  mpStatus,
  statusInterno,
  mpDateApproved,
  webhookBody,
}: {
  pagamento: any;
  pagamentoId: string;
  mpStatus: string;
  statusInterno: StatusPagamento;
  mpDateApproved?: string | null;
  webhookBody: any;
}): Promise<void> {
  const startedAt = Date.now();
  const statusBefore = pagamento.status;

  // 4. Atualizar status do pagamento
  await prisma.pagamento.update({
    where: { id: pagamentoId },
    data: {
      status: statusInterno,
      gatewayStatus: mpStatus,
      pagamentoEm: mpStatus === 'approved' ? new Date(mpDateApproved || Date.now()) : null,
      webhookRecebido: webhookBody,
      webhookProcessadoEm: new Date(),
    },
  });

  console.log(`[Webhook BG] Pagamento ${pagamentoId} → ${statusInterno}`);

  // 5. Aprovado: confirmar inscrição + serviços pós-pagamento
  if (mpStatus === 'approved' && pagamento.inscricao.status !== 'CONFIRMADA') {
    console.log(`[Webhook BG] Confirmando inscrição ${pagamento.inscricao.id}`);

    await prisma.inscricao.update({
      where: { id: pagamento.inscricao.id },
      data: { status: 'CONFIRMADA', confirmadaEm: new Date() },
    });

    await reservationService.confirmarInscricao(pagamento.inscricao.categoriaId);

    const proximoNumero = await numeroPeitoService.gerarNumero(
      pagamento.inscricao.id,
      pagamento.inscricao.eventoId
    );
    console.log(`[Webhook BG] Número de peito: #${proximoNumero}`);

    // Notificação in-app para o atleta
    notificarInscricaoConfirmada(pagamento.inscricao.id)
      .catch(err => console.error('[Notificacoes] Falha ao notificar confirmação:', err));

    const dedupeKey = `INSCRICAO_CONFIRMADA:${pagamento.inscricao.id}`;
    const jobExiste = await prisma.emailJob.findUnique({ where: { dedupeKey } });
    if (!jobExiste) {
      const linkAcesso = await criarTokenMagicLink(
        pagamento.inscricao.usuarioId,
        `/atleta/inscricoes/${pagamento.inscricao.id}`
      );
      await prisma.emailJob.create({
        data: {
          type: 'INSCRICAO_CONFIRMADA',
          to: pagamento.inscricao.email,
          dedupeKey,
          payloadJson: {
            nome: pagamento.inscricao.nomeAtleta,
            nomeEvento: pagamento.inscricao.evento.titulo,
            numeroPeito: proximoNumero,
            linkAcesso,
          },
        },
      });
    }
  }

  // 6. Cancelado/Recusado: liberar vaga reservada
  if (['cancelled', 'rejected'].includes(mpStatus)) {
    if (['RESERVADA', 'PENDENTE_PAGAMENTO'].includes(pagamento.inscricao.status)) {
      console.log(`[Webhook BG] Pagamento ${mpStatus} — liberando vaga`);
      await prisma.inscricao.update({
        where: { id: pagamento.inscricao.id },
        data: { status: 'CANCELADA', canceladaEm: new Date() },
      });
      await reservationService.liberarVagaReservada(pagamento.inscricao.categoriaId);
    }
  }

  // 7. Reembolsado/Chargeback: liberar vaga confirmada
  if (['refunded', 'charged_back'].includes(mpStatus)) {
    if (pagamento.inscricao.status === 'CONFIRMADA') {
      console.log(`[Webhook BG] Pagamento ${mpStatus} — liberando vaga confirmada`);
      await prisma.inscricao.update({
        where: { id: pagamento.inscricao.id },
        data: { status: 'REEMBOLSADA', canceladaEm: new Date() },
      });
      await reservationService.cancelarInscricaoConfirmada(pagamento.inscricao.categoriaId);
    }
    await prisma.pagamento.update({
      where: { id: pagamentoId },
      data: { reembolsoEm: pagamento.reembolsoEm ?? new Date() },
    });
  }

  prisma.webhookLog.create({
    data: {
      externalId: pagamento.mercadopagoId ?? pagamentoId,
      eventType: 'payment',
      mpStatus,
      statusBefore,
      statusAfter: statusInterno,
      durationMs: Date.now() - startedAt,
      isDuplicate: false,
      result: 'processed',
      pagamentoId,
      inscricaoId: pagamento.inscricao.id,
    },
  }).catch(() => {});

  console.log(`[Webhook BG] Concluído para pagamento ${pagamentoId}`);
}

// ============================================
// WEBHOOK MERCADO PAGO (IDEMPOTENTE)
// ============================================

export async function webhooksRoutes(app: FastifyInstance) {

  /**
   * POST /api/webhooks/mercadopago
   * Receber notificacoes do Mercado Pago
   *
   * Padrão: respond-fast + process-in-background.
   * O handler valida, faz lookup no DB + idempotência, responde 200 ao MP
   * e delega todo o processamento pesado a processarWebhookEmBackground().
   */
  app.post('/mercadopago', async (request, reply) => {
    try {
      const body = request.body as any;

      console.log('[Webhook MP] Recebido:', JSON.stringify(body, null, 2));

      // Verificar assinatura HMAC se o secret estiver configurado
      if (env.MERCADOPAGO_WEBHOOK_SECRET) {
        const xSignature = request.headers['x-signature'] as string | undefined;
        const xRequestId = request.headers['x-request-id'] as string | undefined;
        const paymentId = String(body.data?.id ?? '');

        if (!xSignature || !xRequestId) {
          console.warn('[Webhook MP] Assinatura ausente — rejeitado');
          return reply.status(401).send({ error: 'Assinatura ausente' });
        }

        const valida = verificarAssinaturaMP(xSignature, xRequestId, paymentId, env.MERCADOPAGO_WEBHOOK_SECRET);
        if (!valida) {
          console.warn('[Webhook MP] Assinatura inválida — rejeitado');
          return reply.status(401).send({ error: 'Assinatura inválida' });
        }
      }

      if (body.type !== 'payment' || !body.data?.id) {
        console.log('[Webhook MP] Ignorando notificacao tipo:', body.type);
        prisma.webhookLog.create({
          data: {
            externalId: String(body?.data?.id ?? 'unknown'),
            eventType: body?.type ?? 'unknown',
            result: 'ignored',
            isDuplicate: false,
          },
        }).catch(() => {});
        return reply.status(200).send({ received: true });
      }

      const mercadopagoId = String(body.data.id);
      console.log(`[Webhook MP] Recebido pagamento ${mercadopagoId}`);

      // 1. Consultar status atual no Mercado Pago
      const mpPayment = await paymentService.consultarPagamento(mercadopagoId);
      console.log(`[Webhook MP] Status MP: ${mpPayment.status} - Ref: ${mpPayment.externalReference}`);

      // 2. Buscar pagamento no banco
      const inscricaoSelect = {
        id: true,
        categoriaId: true,
        eventoId: true,
        status: true,
        email: true,
        nomeAtleta: true,
        usuarioId: true,
        numero: true,
        evento: { select: { titulo: true } },
      } as const;

      let pagamento = await prisma.pagamento.findUnique({
        where: { mercadopagoId },
        include: { inscricao: { select: inscricaoSelect } },
      });

      if (!pagamento && mpPayment.externalReference) {
        pagamento = await prisma.pagamento.findFirst({
          where: {
            inscricaoId: mpPayment.externalReference,
            mercadopagoId: null,
            status: 'PENDENTE',
          },
          include: { inscricao: { select: inscricaoSelect } },
        });
        if (pagamento) {
          await prisma.pagamento.update({
            where: { id: pagamento.id },
            data: { mercadopagoId },
          });
        }
      }

      if (!pagamento) {
        console.log(`[Webhook MP] Pagamento nao encontrado: ${mercadopagoId}`);
        return reply.status(200).send({ received: true, message: 'Pagamento nao encontrado' });
      }

      // 3. Verificar idempotência
      const statusInterno = paymentService.mapearStatus(mpPayment.status);

      if (pagamento.status === statusInterno || pagamento.status === 'APROVADO') {
        console.log(`[Webhook MP] Já processado (${pagamento.status}), ignorando`);
        prisma.webhookLog.create({
          data: {
            externalId: mercadopagoId,
            eventType: 'payment',
            mpStatus: mpPayment.status,
            result: 'ignored',
            isDuplicate: true,
            pagamentoId: pagamento.id,
          },
        }).catch(() => {});
        return reply.status(200).send({ received: true, message: 'Ja processado' });
      }

      // ─── RESPONDE AO MERCADO PAGO IMEDIATAMENTE ──────────────────────────
      reply.status(200).send({ received: true, pagamentoId: pagamento.id, status: statusInterno });

      // ─── PROCESSAMENTO PESADO EM BACKGROUND ──────────────────────────────
      processarWebhookEmBackground({
        pagamento,
        pagamentoId: pagamento.id,
        mpStatus: mpPayment.status,
        statusInterno: statusInterno as StatusPagamento,
        mpDateApproved: mpPayment.dateApproved,
        webhookBody: body,
      }).catch((err: unknown) => {
        const e = err as Error;
        console.error('[Webhook BG] Erro no processamento background:', e);
        prisma.errorLog.create({
          data: {
            errorType: e.name ?? 'WebhookError',
            message: e.message ?? 'Erro no processamento background do webhook',
            stack: e.stack ?? null,
            route: '/api/webhooks/mercadopago',
            method: 'POST',
            statusCode: 500,
            severity: 'ERROR',
            service: 'worker',
            context: { pagamentoId: pagamento.id, mpStatus: mpPayment.status },
          },
        }).catch(() => {});
        prisma.webhookLog.create({
          data: {
            externalId: mercadopagoId,
            eventType: 'payment',
            mpStatus: mpPayment.status,
            statusBefore: pagamento.status,
            result: 'error',
            errorMessage: e.message ?? 'Erro desconhecido',
            pagamentoId: pagamento.id,
          },
        }).catch(() => {});
      });

    } catch (error: any) {
      console.error('[Webhook MP] Erro:', error);
      const body = request.body as any;
      prisma.webhookLog.create({
        data: {
          externalId: String(body?.data?.id ?? 'unknown'),
          eventType: body?.type ?? 'unknown',
          result: 'error',
          errorMessage: error.message,
          isDuplicate: false,
        },
      }).catch(() => {});
      return reply.status(200).send({ received: true, error: error.message });
    }
  });

  /**
   * GET /api/webhooks/mercadopago — verificação de saúde pelo MP
   */
  app.get('/mercadopago', async (_request, reply) => {
    return reply.send({ status: 'ok', message: 'Webhook Mercado Pago ativo' });
  });
}

