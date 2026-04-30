/**
 * webhooks.routes.ts
 *
 * Melhorias de robustez implementadas:
 *   #1 — Distributed lock via Redis (SET NX EX) + fallback para PG advisory lock
 *   #2 — Transação Prisma unificada (feita no worker)
 *   #3 — Fila persistente WebhookJob (webhook só enfileira, worker processa)
 *   #4 — Circuit breaker para chamadas ao Mercado Pago
 *   #5 — Dedup por x-request-id (único por entrega do MP)
 *   #6 — Rate limit dedicado na rota
 *   #7 — PG advisory lock no worker (ver webhook.worker.ts)
 */

import crypto from 'crypto';
import { FastifyInstance } from 'fastify';
import { prisma } from '../../config/database.js';
import { redisClient } from '../../config/redis.js';
import { env } from '../../config/env.js';
import { mpGateway } from '../../services/gateway/index.js';
import { mapearEventoAsaasParaCanonico, mapearEventoTransferenciaAsaas } from '../../services/gateway/asaas.gateway.js';
import { StatusTransferencia } from '@prisma/client';
import { mpCircuitBreaker, CircuitOpenError } from '../../services/circuit-breaker.service.js';
import { enqueueWebhookJob } from '../../queues/webhook.queue.js';

// ─── HMAC-SHA256 (Mercado Pago) ───────────────────────────────────────────────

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

// ─── #1 — Distributed lock via Redis ─────────────────────────────────────────

const REDIS_LOCK_TTL_SECONDS = 60;

async function acquireRedisLock(key: string): Promise<boolean> {
  if (!redisClient) return true; // sem Redis, permite processar (PG lock cuida no worker)
  try {
    const result = await redisClient.set(key, '1', 'EX', REDIS_LOCK_TTL_SECONDS, 'NX');
    return result === 'OK';
  } catch {
    return true; // se Redis falhar, permite processar (degrada graciosamente)
  }
}

async function releaseRedisLock(key: string): Promise<void> {
  if (!redisClient) return;
  try { await redisClient.del(key); } catch { /* ignora */ }
}

// ─── Rota principal ───────────────────────────────────────────────────────────

export async function webhooksRoutes(app: FastifyInstance) {

  /**
   * POST /api/webhooks/mercadopago
   *
   * Fluxo:
   *   1. Valida assinatura HMAC
   *   2. #5 Dedup por x-request-id (retorno imediato se já processado)
   *   3. #4 Consulta MP via circuit breaker
   *   4. Lookup do pagamento no banco
   *   5. Verifica idempotência (status já processado)
   *   6. #1 Adquire Redis lock
   *   7. #3 Enfileira WebhookJob (INSERT com dedupeKey UNIQUE — PG garante atomicidade)
   *   8. Responde 200 imediatamente
   */
  app.post('/mercadopago', {
    // #6 — Rate limit dedicado nesta rota (mais generoso pois é chamado pelo MP)
    config: {
      rateLimit: {
        max: 300,
        timeWindow: '1 minute',
      },
    },
  }, async (request, reply) => {
    try {
      const body = request.body as any;
      const xSignature = request.headers['x-signature'] as string | undefined;
      const xRequestId = request.headers['x-request-id'] as string | undefined;

      // ── Validar assinatura ──────────────────────────────────────────────────
      if (env.MERCADOPAGO_WEBHOOK_SECRET) {
        const paymentId = String(body?.data?.id ?? '');
        if (!xSignature || !xRequestId) {
          console.warn('[Webhook MP] Assinatura ausente — rejeitado', {
            xRequestId,
            paymentId,
            ip: request.ip,
            ts: new Date().toISOString(),
          });
          return reply.status(401).send({ error: 'Assinatura ausente' });
        }
        if (!verificarAssinaturaMP(xSignature, xRequestId, paymentId, env.MERCADOPAGO_WEBHOOK_SECRET)) {
          console.warn('[Webhook MP] Assinatura inválida — rejeitado', {
            xRequestId,
            paymentId,
            ip: request.ip,
            ts: new Date().toISOString(),
          });
          return reply.status(401).send({ error: 'Assinatura inválida' });
        }
      } else {
        console.warn('[Webhook MP] ⚠️  AVISO DE SEGURANÇA: webhook recebido sem verificação HMAC (MERCADOPAGO_WEBHOOK_SECRET não configurado)');
      }

      if (body?.type !== 'payment' || !body?.data?.id) {
        prisma.webhookLog.create({
          data: {
            externalId: String(body?.data?.id ?? 'unknown'),
            xRequestId: xRequestId ?? null,
            eventType: body?.type ?? 'unknown',
            result: 'ignored',
            isDuplicate: false,
          },
        }).catch(() => {});
        return reply.status(200).send({ received: true });
      }

      const mercadopagoId = String(body.data.id);

      // ── #5 Dedup por x-request-id ──────────────────────────────────────────
      if (xRequestId) {
        const jaProcessado = await prisma.webhookLog.findUnique({
          where: { xRequestId },
          select: { id: true },
        });
        if (jaProcessado) {
          console.log(`[Webhook MP] x-request-id ${xRequestId} já processado — ignorando`);
          return reply.status(200).send({ received: true, message: 'Entrega duplicada (x-request-id)' });
        }
      }

      // ── #4 Consultar MP via circuit breaker ────────────────────────────────
      let mpPayment: Awaited<ReturnType<typeof mpGateway.consultarPagamento>>;
      try {
        mpPayment = await mpCircuitBreaker.execute(() =>
          mpGateway.consultarPagamento(mercadopagoId)
        );
      } catch (err) {
        if (err instanceof CircuitOpenError) {
          console.warn('[Webhook MP] Circuit breaker ABERTO — respondendo 200 para retry do MP');
          return reply.status(200).send({ received: true, message: 'Retry solicitado' });
        }
        throw err;
      }

      console.log(`[Webhook MP] ${mercadopagoId} → status MP: ${mpPayment.status}`);

      // ── Buscar pagamento no banco ───────────────────────────────────────────
      const inscricaoSelect = {
        id: true, categoriaId: true, eventoId: true, status: true,
        email: true, nomeAtleta: true, usuarioId: true,
        evento: { select: { titulo: true } },
      } as const;

      let pagamento = await prisma.pagamento.findUnique({
        where: { mercadopagoId },
        include: { inscricao: { select: inscricaoSelect } },
      });

      if (!pagamento && mpPayment.externalReference) {
        pagamento = await prisma.pagamento.findFirst({
          where: { inscricaoId: mpPayment.externalReference, mercadopagoId: null, status: 'PENDENTE' },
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
        console.log(`[Webhook MP] Pagamento não encontrado: ${mercadopagoId}`);
        prisma.webhookLog.create({
          data: {
            externalId: mercadopagoId,
            xRequestId: xRequestId ?? null,
            eventType: 'payment',
            mpStatus: mpPayment.status,
            result: 'ignored',
            isDuplicate: false,
          },
        }).catch(() => {});
        return reply.status(200).send({ received: true, message: 'Pagamento não encontrado' });
      }

      // ── Verificar idempotência ─────────────────────────────────────────────
      const statusInterno = mpGateway.mapearStatus(mpPayment.status);
      if (pagamento.status === statusInterno || pagamento.status === 'APROVADO') {
        console.log(`[Webhook MP] Já processado (${pagamento.status}) — ignorando`);
        prisma.webhookLog.create({
          data: {
            externalId: mercadopagoId,
            xRequestId: xRequestId ?? null,
            eventType: 'payment',
            mpStatus: mpPayment.status,
            result: 'ignored',
            isDuplicate: true,
            pagamentoId: pagamento.id,
          },
        }).catch(() => {});
        return reply.status(200).send({ received: true, message: 'Já processado' });
      }

      // ── #1 Distributed lock Redis (fast-path antes de enfileirar) ──────────
      const redisLockKey = `webhook:proc:${mercadopagoId}:${mpPayment.status}`;
      const lockAcquired = await acquireRedisLock(redisLockKey);
      if (!lockAcquired) {
        console.log(`[Webhook MP] Redis lock não adquirido para ${mercadopagoId} — já em processamento`);
        return reply.status(200).send({ received: true, message: 'Em processamento' });
      }

      // ── #3 Enfileirar WebhookJob ────────────────────────────────────────────
      // dedupeKey UNIQUE garante que INSERT falha silenciosamente se job já existe
      const dedupeKey = `mp:${mercadopagoId}:${mpPayment.status}`;
      try {
        const job = await prisma.webhookJob.create({
          data: {
            mercadopagoId,
            mpStatus: mpPayment.status,
            payload: {
              ...body,
              dateApproved: mpPayment.dateApproved,
              externalReference: mpPayment.externalReference,
            },
            dedupeKey,
            status: 'PENDING',
          },
        });
        await enqueueWebhookJob(job.id);
        console.log(`[Webhook MP] Job enfileirado: ${dedupeKey}`);
      } catch (err: any) {
        if (err?.code === 'P2002') {
          // Conflito no dedupeKey — job já existe, tudo certo
          console.log(`[Webhook MP] Job já na fila para ${dedupeKey} — ignorando duplicata`);
          await releaseRedisLock(redisLockKey);
          return reply.status(200).send({ received: true, message: 'Job já na fila' });
        }
        await releaseRedisLock(redisLockKey);
        throw err;
      }

      // Log de recebimento (com x-request-id para dedup futuro)
      prisma.webhookLog.create({
        data: {
          externalId: mercadopagoId,
          xRequestId: xRequestId ?? null,
          eventType: 'payment',
          mpStatus: mpPayment.status,
          result: 'queued',
          isDuplicate: false,
          pagamentoId: pagamento.id,
          inscricaoId: pagamento.inscricao?.id ?? null,
        },
      }).catch(() => {});

      // Redis lock é mantido até o worker processar (TTL de 60s cobre o processamento)
      // O worker usa PG advisory lock como segunda camada

      return reply.status(200).send({ received: true, queued: true });

    } catch (error: any) {
      console.error('[Webhook MP] Erro:', error);
      const body = request.body as any;
      prisma.webhookLog.create({
        data: {
          externalId: String(body?.data?.id ?? 'unknown'),
          xRequestId: (request.headers['x-request-id'] as string | undefined) ?? null,
          eventType: body?.type ?? 'unknown',
          result: 'error',
          errorMessage: error.message,
          isDuplicate: false,
        },
      }).catch(() => {});
      return reply.status(200).send({ received: true, error: error.message });
    }
  });

  /** GET /api/webhooks/mercadopago — health check do MP */
  app.get('/mercadopago', async (_request, reply) => {
    return reply.send({
      status: 'ok',
      message: 'Webhook Mercado Pago ativo',
      circuitBreaker: mpCircuitBreaker.getStats(),
    });
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // WEBHOOK ASAAS
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * POST /api/webhooks/asaas
   *
   * Fluxo:
   *   1. Valida token via header `asaas-access-token`
   *   2. Filtra eventos relevantes (PAYMENT_RECEIVED, PAYMENT_CONFIRMED, etc.)
   *   3. Dedup por dedupeKey UNIQUE no WebhookJob
   *   4. Enfileira WebhookJob com status canônico (mesmo formato do MP)
   *   5. Responde 200 imediatamente
   */
  app.post('/asaas', {
    config: { rateLimit: { max: 300, timeWindow: '1 minute' } },
  }, async (request, reply) => {
    try {
      // ── 1. Validar token ────────────────────────────────────────────────────
      const token = request.headers['asaas-access-token'] as string | undefined;
      if (!env.ASAAS_WEBHOOK_TOKEN) {
        console.warn('[Webhook Asaas] ⚠️  ASAAS_WEBHOOK_TOKEN não configurado — aceitando sem validação');
      } else if (!token || token !== env.ASAAS_WEBHOOK_TOKEN) {
        console.warn('[Webhook Asaas] Token inválido', { ip: request.ip });
        return reply.status(401).send({ error: 'Token inválido' });
      }

      const body = request.body as {
        event?: string;
        payment?: {
          id: string;
          status: string;
          externalReference: string | null;
          value?: number;
          netValue?: number;
          billingType?: string;
        };
      };

      // ── 2. Filtrar eventos relevantes ───────────────────────────────────────
      const EVENTOS_RELEVANTES = new Set([
        'PAYMENT_RECEIVED',                    // PIX pago — dinheiro disponível
        'PAYMENT_CONFIRMED',                   // Cartão/Boleto confirmado
        'PAYMENT_REFUNDED',                    // Reembolso concluído
        'PAYMENT_PARTIALLY_REFUNDED',          // Reembolso parcial
        'PAYMENT_CHARGEBACK_REQUESTED',        // Chargeback
        'PAYMENT_CHARGEBACK_DISPUTE',
        'PAYMENT_OVERDUE',                     // Vencido
        'PAYMENT_DELETED',                     // Cancelado
        'PAYMENT_REPROVED_BY_RISK_ANALYSIS',   // Recusado
        'PAYMENT_CREDIT_CARD_CAPTURE_REFUSED', // Cartão recusado
      ]);

      if (!body.event || !EVENTOS_RELEVANTES.has(body.event) || !body.payment?.id) {
        return reply.status(200).send({ received: true });
      }

      const asaasPaymentId = body.payment.id;
      // Status canônico (mesmo formato usado pelo worker MP: "approved", "cancelled", etc.)
      const statusCanonico = mapearEventoAsaasParaCanonico(body.event);
      const dedupeKey = `asaas:${asaasPaymentId}:${body.event}`;

      // ── 3. Dedup via dedupeKey UNIQUE ───────────────────────────────────────
      const jaExiste = await prisma.webhookJob.findUnique({
        where: { dedupeKey },
        select: { id: true },
      });
      if (jaExiste) {
        return reply.status(200).send({ received: true, message: 'Duplicata' });
      }

      // ── 4. Buscar pagamento no banco pelo gatewayId (Asaas pay_xxx) ─────────
      const pagamento = await prisma.pagamento.findFirst({
        where: { gatewayId: asaasPaymentId },
        select: { id: true, status: true, inscricaoId: true },
      });

      // Pode não encontrar se o webhook chegou antes do save da rota (raro mas possível)
      if (!pagamento) {
        console.log(`[Webhook Asaas] Pagamento não encontrado: ${asaasPaymentId}`);
        prisma.webhookLog.create({
          data: {
            gateway: 'asaas',
            externalId: asaasPaymentId,
            eventType: body.event,
            mpStatus: statusCanonico,
            result: 'ignored',
            isDuplicate: false,
          },
        }).catch(() => {});
        return reply.status(200).send({ received: true, message: 'Pagamento não encontrado' });
      }

      // ── 5. Enfileirar WebhookJob ────────────────────────────────────────────
      try {
        const job = await prisma.webhookJob.create({
          data: {
            source:          'ASAAS',
            gatewayPaymentId: asaasPaymentId,
            mpStatus:         statusCanonico, // canônico: worker usa mesmo código
            payload:          body as any,
            dedupeKey,
            status:           'PENDING',
          },
        });
        await enqueueWebhookJob(job.id);
        console.log(`[Webhook Asaas] Job enfileirado: ${dedupeKey}`);
      } catch (err: any) {
        if (err?.code === 'P2002') {
          return reply.status(200).send({ received: true, message: 'Job já na fila' });
        }
        throw err;
      }

      prisma.webhookLog.create({
        data: {
          gateway:     'asaas',
          externalId:  asaasPaymentId,
          eventType:   body.event,
          mpStatus:    statusCanonico,
          result:      'queued',
          isDuplicate: false,
          pagamentoId: pagamento.id,
          inscricaoId: pagamento.inscricaoId ?? null,
        },
      }).catch(() => {});

      return reply.status(200).send({ received: true, queued: true });

    } catch (error: any) {
      console.error('[Webhook Asaas] Erro:', error);
      return reply.status(200).send({ received: true, error: error.message });
    }
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // WEBHOOK ASAAS — TRANSFERÊNCIAS (cash-out)
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * POST /api/webhooks/asaas-transfers
   *
   * Recebe eventos de transferência do Asaas (TRANSFER_DONE, TRANSFER_FAILED, etc.)
   * e atualiza a Transferencia diretamente no banco.
   *
   * Diferente dos pagamentos (que passam por fila WebhookJob), transferências são
   * low-volume e podem ser processadas inline com segurança.
   *
   * Payload Asaas: { event: "TRANSFER_DONE", transfer: { id, status, value, ... } }
   */
  app.post('/asaas-transfers', {
    config: { rateLimit: { max: 100, timeWindow: '1 minute' } },
  }, async (request, reply) => {
    try {
      // ── 1. Validar token ─────────────────────────────────────────────────
      const token = request.headers['asaas-access-token'] as string | undefined;
      if (!env.ASAAS_TRANSFERS_WEBHOOK_TOKEN) {
        console.warn('[Webhook Asaas Transfer] ⚠️  ASAAS_TRANSFERS_WEBHOOK_TOKEN não configurado — aceitando sem validação');
      } else if (!token || token !== env.ASAAS_TRANSFERS_WEBHOOK_TOKEN) {
        console.warn('[Webhook Asaas Transfer] Token inválido', { ip: request.ip });
        return reply.status(401).send({ error: 'Token inválido' });
      }

      const body = request.body as {
        event?: string;
        transfer?: {
          id: string;
          status: string;
          value?: number;
          netValue?: number;
          transferFee?: number;
          failReason?: string;
          effectiveDate?: string;
          transactionReceiptUrl?: string;
        };
      };

      // ── 2. Filtrar eventos relevantes ────────────────────────────────────
      const TRANSFER_EVENTS = new Set([
        'TRANSFER_IN_BANK_PROCESSING',
        'TRANSFER_DONE',
        'TRANSFER_FAILED',
        'TRANSFER_CANCELLED',
        'TRANSFER_BLOCKED',
      ]);

      if (!body.event || !TRANSFER_EVENTS.has(body.event) || !body.transfer?.id) {
        return reply.status(200).send({ received: true });
      }

      const asaasTransferId = body.transfer.id;
      const novoStatus = mapearEventoTransferenciaAsaas(body.event);

      console.log(`[Webhook Asaas Transfer] ${body.event} → ${asaasTransferId} → ${novoStatus}`);

      // ── 3. Buscar transferência pelo gatewayTransfId ─────────────────────
      const transferencia = await prisma.transferencia.findUnique({
        where: { gatewayTransfId: asaasTransferId },
        select: { id: true, status: true, executadoPorId: true, despesaId: true },
      });

      if (!transferencia) {
        console.log(`[Webhook Asaas Transfer] Transferência não encontrada: ${asaasTransferId}`);
        return reply.status(200).send({ received: true, message: 'Transferência não encontrada' });
      }

      // ── 4. Idempotência: ignorar se status já está nesse estado ou terminal ──
      const TERMINAIS: StatusTransferencia[] = ['APROVADA', 'CANCELADA', 'FALHA', 'BLOQUEADA'];
      if (transferencia.status === novoStatus || TERMINAIS.includes(transferencia.status)) {
        console.log(`[Webhook Asaas Transfer] Já em ${transferencia.status} — ignorando`);
        return reply.status(200).send({ received: true, message: 'Já processado' });
      }

      // ── 5. Atualizar status ──────────────────────────────────────────────
      await prisma.transferencia.update({
        where: { id: transferencia.id },
        data: {
          status: novoStatus as StatusTransferencia,
          gatewayStatus: body.transfer.status,
          ...(novoStatus === 'APROVADA' ? { confirmadoEm: new Date() } : {}),
          ...(novoStatus === 'FALHA' || novoStatus === 'BLOQUEADA'
            ? { erro: body.transfer.failReason ?? `Evento: ${body.event}` }
            : {}),
        },
      });

      // ── 6. Log de auditoria ──────────────────────────────────────────────
      if (transferencia.executadoPorId) {
        const descMap: Record<string, string> = {
          APROVADA:    'Transferência PIX confirmada pelo Asaas',
          FALHA:       `Transferência PIX falhou: ${body.transfer.failReason ?? 'sem motivo informado'}`,
          CANCELADA:   'Transferência PIX cancelada pelo Asaas',
          BLOQUEADA:   `Transferência PIX bloqueada: ${body.transfer.failReason ?? 'análise de risco'}`,
          PROCESSANDO: 'Transferência PIX em processamento bancário',
        };

        prisma.logAuditoria.create({
          data: {
            usuarioId: transferencia.executadoPorId,
            tipo: 'PAGAMENTO',
            entidade: 'Transferencia',
            entidadeId: transferencia.id,
            descricao: descMap[novoStatus] ?? `Transferência atualizada: ${novoStatus}`,
          },
        }).catch(() => {});
      }

      return reply.status(200).send({ received: true, updated: novoStatus });

    } catch (error: any) {
      console.error('[Webhook Asaas Transfer] Erro:', error);
      return reply.status(200).send({ received: true, error: error.message });
    }
  });

  // ═══════════════════════════════════════════════════════════════════════════
  // WEBHOOK ASAAS — AUTORIZAÇÃO AUTOMÁTICA DE TRANSFERÊNCIAS
  // ═══════════════════════════════════════════════════════════════════════════

  /**
   * POST /api/webhooks/asaas-transfers-auth
   *
   * Mecanismo de validação de transferências via Webhook.
   * Configurado em: Asaas → Integrações → Mecanismos de Segurança.
   *
   * Quando uma transferência é criada via API, o Asaas envia um POST aqui
   * perguntando "posso liberar?". Se respondermos 200 com { "authorized": true },
   * a transferência é aprovada automaticamente sem precisar do token no app.
   *
   * Se não respondermos em 3 tentativas, o Asaas cancela a transferência.
   */
  app.post('/asaas-transfers-auth', {
    config: { rateLimit: { max: 100, timeWindow: '1 minute' } },
  }, async (request, reply) => {
    try {
      // ── 1. Validar token ─────────────────────────────────────────────────
      const token = request.headers['asaas-access-token'] as string | undefined;
      if (!env.ASAAS_TRANSFERS_WEBHOOK_TOKEN) {
        console.warn('[Transfer Auth] ⚠️  ASAAS_TRANSFERS_WEBHOOK_TOKEN não configurado — aceitando sem validação');
      } else if (!token || token !== env.ASAAS_TRANSFERS_WEBHOOK_TOKEN) {
        console.warn('[Transfer Auth] Token inválido', { ip: request.ip });
        return reply.status(401).send({ error: 'Token inválido' });
      }

      const body = request.body as {
        id?: string;
        transfer?: {
          id: string;
          value: number;
          status: string;
          operationType: string;
          pixAddressKey?: string;
          bankAccount?: any;
        };
      };

      console.log(`[Transfer Auth] Recebido: transferId=${body.transfer?.id} valor=R$ ${body.transfer?.value} tipo=${body.transfer?.operationType}`);

      if (!body.transfer?.id) {
        console.warn('[Transfer Auth] Payload sem transfer.id — rejeitando');
        return reply.status(200).send({ status: 'REFUSED', refuseReason: 'Payload sem transfer.id' });
      }

      // ── 2. Validar que a transferência existe no nosso banco ─────────────
      // Busca uma transferência PROCESSANDO com esse gatewayTransfId
      const transferencia = await prisma.transferencia.findFirst({
        where: {
          gatewayTransfId: body.transfer.id,
          status: { in: ['PENDENTE', 'PROCESSANDO'] },
        },
        select: { id: true, valorCentavos: true },
      });

      if (transferencia) {
        // Verificar se o valor bate (segurança extra)
        const valorEsperado = transferencia.valorCentavos / 100;
        const valorRecebido = body.transfer.value;
        if (Math.abs(valorEsperado - valorRecebido) > 0.01) {
          console.warn(`[Transfer Auth] ❌ Valor divergente: esperado R$ ${valorEsperado}, recebido R$ ${valorRecebido} — REJEITANDO`);
          return reply.status(200).send({ status: 'REFUSED', refuseReason: `Valor divergente: esperado R$ ${valorEsperado}, recebido R$ ${valorRecebido}` });
        }

        console.log(`[Transfer Auth] ✅ Transferência ${body.transfer.id} AUTORIZADA (R$ ${valorRecebido})`);
        return reply.status(200).send({ status: 'APPROVED' });
      }

      // Transferência não encontrada no banco — autorizar mesmo assim
      // (pode ser transferência manual pelo painel do Asaas)
      console.log(`[Transfer Auth] ⚠️  Transferência ${body.transfer.id} não encontrada no banco — autorizando por padrão`);
      return reply.status(200).send({ status: 'APPROVED' });

    } catch (error: any) {
      console.error('[Transfer Auth] Erro:', error);
      // Em caso de erro, autorizar para não bloquear operação
      return reply.status(200).send({ status: 'APPROVED' });
    }
  });

  /** GET /api/webhooks/asaas — health check */
  app.get('/asaas', async (_request, reply) => {
    return reply.send({ status: 'ok', message: 'Webhook Asaas ativo' });
  });
}
