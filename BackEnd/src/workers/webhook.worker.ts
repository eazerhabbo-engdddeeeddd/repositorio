/**
 * webhook.worker.ts
 *
 * Worker que processa a fila persistente de WebhookJobs.
 *
 * Melhorias implementadas:
 *   #2 — Transação Prisma unificada (inscricao + vagas atomicamente)
 *   #3 — Fila persistente (WebhookJob) com retry e backoff
 *   #7 — Lock PostgreSQL advisory (sem Redis) para evitar duplo processamento
 *
 * Estratégia anti-duplicação:
 *   1. Marca batch como PROCESSING (somente os que estão PENDING)
 *   2. Para cada job: adquire pg_try_advisory_lock (hash do externalId)
 *   3. Re-checa idempotência no banco antes de processar
 *   4. Processa dentro de transação Prisma (inscricao + vagas)
 *   5. gerarNumero permanece em sua própria tx Serializable (já tem FOR UPDATE)
 *   6. Marca DONE; em erro increments attempts, agenda retry com backoff
 *
 * Backoff: 1, 5, 15, 30, 60 minutos por tentativa
 * Max tentativas: 5
 *
 * Multi-gateway:
 *   - source=MERCADOPAGO: busca pagamento por mercadopagoId
 *   - source=ASAAS:       busca pagamento por gatewayId
 */

import { prisma } from '../config/database.js';
import { reservationService } from '../services/reservation.service.js';
import { numeroPeitoService } from '../services/numero-peito.service.js';
import { notificarInscricaoConfirmada } from '../modules/notificacoes/notificacoes.service.js';
import { criarTokenMagicLink } from '../modules/auth/magic-link.service.js';
import { invalidarCacheRelatorio } from '../services/kits-cache.js';

const MAX_ATTEMPTS = 5;
const BATCH_SIZE = 5;
const BACKOFF_MINUTES = [1, 5, 15, 30, 60];

let intervalId: NodeJS.Timeout | null = null;

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Calcula quando o próximo retry pode acontecer */
function proximoScheduledAt(attempts: number): Date {
  const minutes = BACKOFF_MINUTES[Math.min(attempts, BACKOFF_MINUTES.length - 1)];
  return new Date(Date.now() + minutes * 60_000);
}

/** Hash numérico de uma string para advisory lock do PG */
function hashInt(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (Math.imul(31, hash) + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

// ─── Processamento de um job individual ──────────────────────────────────────

async function processarJob(job: {
  id: string;
  source: string;
  mercadopagoId: string | null;
  gatewayPaymentId: string | null;
  mpStatus: string;
  payload: any;
  attempts: number;
}): Promise<void> {
  // Use whichever ID is present for advisory lock
  const externalId = job.mercadopagoId ?? job.gatewayPaymentId ?? job.id;
  const lockKey = hashInt(externalId);

  // #7 — Advisory lock PostgreSQL: impede dois workers/instâncias de processar simultaneamente
  const lockResult = await prisma.$queryRaw<{ acquired: boolean }[]>`
    SELECT pg_try_advisory_lock(${lockKey}::bigint) AS acquired
  `;
  const lockAcquired = lockResult[0]?.acquired;

  if (!lockAcquired) {
    console.log(`[WebhookWorker] Lock não adquirido para ${externalId} — outro processo já trata`);
    // Devolve para PENDING para ser retentado depois
    await prisma.webhookJob.update({
      where: { id: job.id },
      data: { status: 'PENDING', scheduledAt: proximoScheduledAt(0) },
    });
    return;
  }

  try {
    // Re-checar idempotência antes de qualquer alteração
    // MP: busca por mercadopagoId (unique); Asaas: busca por gatewayId
    let pagamentoBase: { id: string } | null = null;
    if (job.source === 'ASAAS') {
      pagamentoBase = await prisma.pagamento.findFirst({ where: { gatewayId: job.gatewayPaymentId! }, select: { id: true } });
    } else {
      pagamentoBase = await prisma.pagamento.findUnique({ where: { mercadopagoId: job.mercadopagoId! }, select: { id: true } });
    }

    if (!pagamentoBase) {
      console.log(`[WebhookWorker] Pagamento ${externalId} não encontrado — descartando job`);
      await prisma.webhookJob.update({
        where: { id: job.id },
        data: { status: 'DONE', processedAt: new Date() },
      });
      return;
    }

    const pagamento = await prisma.pagamento.findUnique({
      where: { id: pagamentoBase.id },
      include: {
        inscricao: {
          select: {
            id: true, categoriaId: true, eventoId: true, status: true,
            email: true, nomeAtleta: true, usuarioId: true,
            evento: { select: { titulo: true } },
          },
        },
        pedido: {
          include: {
            inscricoes: {
              where: { status: { in: ['RESERVADA', 'PENDENTE_PAGAMENTO', 'AGUARDANDO_CONFIRMACAO'] } },
              select: {
                id: true, categoriaId: true, eventoId: true,
                email: true, nomeAtleta: true, usuarioId: true,
              },
            },
            evento: { select: { id: true, titulo: true } },
          },
        },
      },
    });

    if (!pagamento) {
      await prisma.webhookJob.update({
        where: { id: job.id },
        data: { status: 'DONE', processedAt: new Date() },
      });
      return;
    }

    const mpStatus = job.mpStatus;
    const startedAt = Date.now();

    // ── NOVO FLUXO: Pedido com múltiplas inscrições ────────────────────────────
    if (pagamento.pedidoId && pagamento.pedido) {
      const pedido = pagamento.pedido;
      if (mpStatus === 'approved') {
        console.log(`[WebhookWorker] Confirmando Pedido ${pedido.id} com ${pedido.inscricoes.length} inscrição(ões)`);

        await prisma.$transaction(async (tx) => {
          await tx.pagamento.update({
            where: { id: pagamento.id },
            data: { status: 'APROVADO', gatewayStatus: mpStatus, pagamentoEm: job.payload?.dateApproved ? new Date(job.payload.dateApproved) : new Date(), webhookProcessadoEm: new Date() },
          });

          for (const inscricao of pedido.inscricoes) {
            await tx.inscricao.update({
              where: { id: inscricao.id },
              data: { status: 'CONFIRMADA', confirmadaEm: new Date() },
            });
            await reservationService.confirmarInscricao(inscricao.categoriaId, tx);
          }

          await tx.pedido.update({ where: { id: pedido.id }, data: { status: 'CONFIRMADO' } });
        });

        invalidarCacheRelatorio(pedido.evento.id);

        // Verificar fechamento de categorias/evento por esgotamento (best-effort, como no fluxo legado)
        for (const inscricao of pedido.inscricoes) {
          reservationService.verificarEFecharCategoria(inscricao.categoriaId, pedido.evento.id)
            .catch(err => console.error('[WebhookWorker] Erro ao verificar fechamento:', err));
        }

        // Número de peito e emails por inscrição
        for (const inscricao of pedido.inscricoes) {
          const numeroPeito = await numeroPeitoService.gerarNumero(inscricao.id, pedido.evento.id).catch(() => null);

          // Verificar se conta nova (sem senha)
          const usuario = await prisma.usuario.findUnique({
            where: { id: inscricao.usuarioId },
            select: { senha: true },
          });
          const contaNova = !usuario?.senha;

          const dedupeKey = `${contaNova ? 'INSCRICAO_CONFIRMADA_NOVA_CONTA' : 'INSCRICAO_CONFIRMADA'}:${inscricao.id}`;
          const jobExiste = await prisma.emailJob.findUnique({ where: { dedupeKey } });
          if (!jobExiste) {
            if (contaNova) {
              const linkDefinirSenha = await criarTokenMagicLink(
                inscricao.usuarioId,
                `/atleta/inscricoes/${inscricao.id}`
              );
              await prisma.emailJob.create({
                data: {
                  type: 'INSCRICAO_CONFIRMADA_NOVA_CONTA',
                  to: inscricao.email,
                  dedupeKey,
                  payloadJson: {
                    nome: inscricao.nomeAtleta,
                    nomeEvento: pedido.evento.titulo,
                    numeroPeito,
                    linkDefinirSenha,
                  },
                },
              });
            } else {
              const linkAcesso = await criarTokenMagicLink(inscricao.usuarioId, `/atleta/inscricoes/${inscricao.id}`);
              await prisma.emailJob.create({
                data: {
                  type: 'INSCRICAO_CONFIRMADA',
                  to: inscricao.email,
                  dedupeKey,
                  payloadJson: {
                    nome: inscricao.nomeAtleta,
                    nomeEvento: pedido.evento.titulo,
                    numeroPeito,
                    linkAcesso,
                  },
                },
              });
            }
          }
        }
      } else if (['cancelled', 'rejected'].includes(mpStatus)) {
        await prisma.$transaction(async (tx) => {
          await tx.pagamento.update({ where: { id: pagamento.id }, data: { status: mpStatus === 'cancelled' ? 'CANCELADO' : 'RECUSADO', gatewayStatus: mpStatus, webhookProcessadoEm: new Date() } });
          for (const inscricao of pedido.inscricoes) {
            await tx.inscricao.update({ where: { id: inscricao.id }, data: { status: 'CANCELADA', canceladaEm: new Date() } });
            await reservationService.liberarVagaReservada(inscricao.categoriaId, tx);
          }
          await tx.pedido.update({ where: { id: pedido.id }, data: { status: 'CANCELADO' } });
        });
      }
    }
    // ── FLUXO LEGADO: inscrição individual ────────────────────────────────────
    else if (pagamento.inscricaoId && pagamento.inscricao) {
      // ── Aprovação ────────────────────────────────────────────────────────────────
      // C1 — Whitelist: só processa se a inscrição ainda pode ser confirmada.
      if (mpStatus === 'approved' && ['RESERVADA', 'PENDENTE_PAGAMENTO', 'AGUARDANDO_CONFIRMACAO'].includes(pagamento.inscricao.status)) {
        console.log(`[WebhookWorker] Confirmando inscrição ${pagamento.inscricao.id}`);

        // #2 — Transação unificada: update inscrição + vagas atomicamente
        await prisma.$transaction(async (tx) => {
          await tx.pagamento.update({
            where: { id: pagamento.id },
            data: {
              status: 'APROVADO',
              gatewayStatus: mpStatus,
              pagamentoEm: job.payload?.dateApproved ? new Date(job.payload.dateApproved) : new Date(),
              webhookRecebido: job.payload,
              webhookProcessadoEm: new Date(),
            },
          });

          await tx.inscricao.update({
            where: { id: pagamento.inscricao!.id },
            data: { status: 'CONFIRMADA', confirmadaEm: new Date() },
          });

          await reservationService.confirmarInscricao(pagamento.inscricao!.categoriaId, tx);
        });

        invalidarCacheRelatorio(pagamento.inscricao.eventoId);

        // Verificar se categoria/evento deve ser fechado por esgotamento
        reservationService.verificarEFecharCategoria(
          pagamento.inscricao.categoriaId,
          pagamento.inscricao.eventoId
        ).catch(err => console.error('[WebhookWorker] Erro ao verificar fechamento:', err));

        // Número de peito — mantém sua própria tx Serializable com FOR UPDATE
        const proximoNumero = await numeroPeitoService.gerarNumero(
          pagamento.inscricao.id,
          pagamento.inscricao.eventoId
        );
        console.log(`[WebhookWorker] Número de peito: #${proximoNumero}`);

        // Notificação in-app (enfileira NotificacaoJob — fast DB insert)
        await notificarInscricaoConfirmada(pagamento.inscricao.id)
          .catch(err => console.error('[WebhookWorker] Falha ao enfileirar notificação:', err));

        // E-mail de confirmação (deduplicado)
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
                nomeEvento: pagamento.inscricao.evento!.titulo,
                numeroPeito: proximoNumero,
                linkAcesso,
              },
            },
          });
        }

        console.log(`[WebhookWorker] Confirmação concluída para ${pagamento.inscricao.id} em ${Date.now() - startedAt}ms`);
      }

      // ── Cancelado / Recusado ──────────────────────────────────────────────────────
      else if (['cancelled', 'rejected'].includes(mpStatus)) {
        if (['RESERVADA', 'PENDENTE_PAGAMENTO'].includes(pagamento.inscricao.status)) {
          // M1 — liberarVagaReservada dentro da transação para garantir atomicidade
          await prisma.$transaction(async (tx) => {
            await tx.pagamento.update({
              where: { id: pagamento.id },
              data: { status: mpStatus === 'cancelled' ? 'CANCELADO' : 'RECUSADO', gatewayStatus: mpStatus, webhookProcessadoEm: new Date() },
            });
            await tx.inscricao.update({
              where: { id: pagamento.inscricao!.id },
              data: { status: 'CANCELADA', canceladaEm: new Date() },
            });
            await reservationService.liberarVagaReservada(pagamento.inscricao!.categoriaId, tx);
          });
        }
      }

      // ── Reembolsado / Chargeback ──────────────────────────────────────────────────
      else if (['refunded', 'charged_back'].includes(mpStatus)) {
        if (pagamento.inscricao.status === 'CONFIRMADA') {
          // M1 — cancelarInscricaoConfirmada dentro da transação para garantir atomicidade
          await prisma.$transaction(async (tx) => {
            await tx.pagamento.update({
              where: { id: pagamento.id },
              data: {
                status: 'REEMBOLSADO',
                gatewayStatus: mpStatus,
                reembolsoEm: new Date(),
                webhookProcessadoEm: new Date(),
              },
            });
            await tx.inscricao.update({
              where: { id: pagamento.inscricao!.id },
              data: { status: 'REEMBOLSADA', canceladaEm: new Date() },
            });
            await reservationService.cancelarInscricaoConfirmada(pagamento.inscricao!.categoriaId, tx);
          });

          // Verificar se categoria/evento pode ser reaberto
          reservationService.verificarEReaverturaCategoria(
            pagamento.inscricao.categoriaId,
            pagamento.inscricao.eventoId
          ).catch(err => console.error('[WebhookWorker] Erro ao verificar reabertura:', err));
        }
      }
    }

    // ── Marca job como DONE ───────────────────────────────────────────────────
    await prisma.webhookJob.update({
      where: { id: job.id },
      data: { status: 'DONE', processedAt: new Date() },
    });

    prisma.webhookLog.create({
      data: {
        externalId: externalId,
        eventType: 'payment',
        mpStatus,
        durationMs: Date.now() - startedAt,
        isDuplicate: false,
        result: 'processed',
        pagamentoId: pagamento.id,
        inscricaoId: pagamento.inscricaoId ?? null,
      },
    }).catch(() => {});

  } catch (err: any) {
    const novasAttempts = job.attempts + 1;
    const falhou = novasAttempts >= MAX_ATTEMPTS;

    console.error(`[WebhookWorker] Erro no job ${job.id} (tentativa ${novasAttempts}):`, err.message);

    await prisma.webhookJob.update({
      where: { id: job.id },
      data: {
        status: falhou ? 'FAILED' : 'PENDING',
        attempts: novasAttempts,
        lastError: err.message ?? String(err),
        scheduledAt: falhou ? undefined : proximoScheduledAt(novasAttempts),
      },
    });

    if (falhou) {
      prisma.errorLog.create({
        data: {
          errorType: err.name ?? 'WebhookWorkerError',
          message: err.message ?? 'Falha no processamento do webhook',
          stack: err.stack ?? null,
          route: 'webhook.worker',
          method: 'WORKER',
          statusCode: 500,
          severity: 'ERROR',
          service: 'worker',
          context: { jobId: job.id, externalId, source: job.source, mpStatus: job.mpStatus },
        },
      }).catch(() => {});
    }

  } finally {
    // Sempre libera o advisory lock
    await prisma.$queryRaw`SELECT pg_advisory_unlock(${lockKey}::bigint)`.catch(() => {});
  }
}

// ─── Loop do worker ───────────────────────────────────────────────────────────

async function processarLote(): Promise<void> {
  const candidatos = await prisma.webhookJob.findMany({
    where: { status: 'PENDING', scheduledAt: { lte: new Date() } },
    orderBy: { createdAt: 'asc' },
    take: BATCH_SIZE,
    select: { id: true },
  });

  if (candidatos.length === 0) return;

  const ids = candidatos.map(j => j.id);

  // Marca atomicamente como PROCESSING (apenas os que ainda estão PENDING)
  await prisma.webhookJob.updateMany({
    where: { id: { in: ids }, status: 'PENDING' },
    data: { status: 'PROCESSING' },
  });

  const jobs = await prisma.webhookJob.findMany({
    where: { id: { in: ids }, status: 'PROCESSING' },
  });

  for (const job of jobs) {
    await processarJob({
      id: job.id,
      source: job.source,
      mercadopagoId: job.mercadopagoId,
      gatewayPaymentId: job.gatewayPaymentId,
      mpStatus: job.mpStatus,
      payload: job.payload,
      attempts: job.attempts,
    });
  }
}

export function iniciarWebhookWorker(intervalMs = 3_000): void {
  if (intervalId) return;
  console.log(`🔔 WebhookWorker iniciado (intervalo: ${intervalMs}ms)`);
  intervalId = setInterval(async () => {
    try { await processarLote(); } catch (err: any) {
      console.error('[WebhookWorker] Erro no loop:', err.message);
    }
  }, intervalMs);
}

export function pararWebhookWorker(): void {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
    console.log('🔔 WebhookWorker parado');
  }
}
