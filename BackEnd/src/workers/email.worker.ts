/**
 * Worker de emails — processa EmailJobs PENDING e envia via Resend.
 *
 * Estratégia anti-duplicação:
 *   1. Busca jobs PENDING
 *   2. Tenta marcar como PROCESSING (updateMany com where status=PENDING)
 *      → apenas os que ainda estão PENDING são efetivamente marcados
 *   3. Busca novamente apenas os que estão PROCESSING (pelo nosso lote)
 *   4. Processa e atualiza para SENT ou FAILED
 *
 * Backoff: 10s, 30s, 2min, 10min, 30min por tentativa
 * Timeout por envio: 30 segundos
 * Recovery de orphaned jobs: feita no startup (server.ts)
 */

import { prisma } from '../config/database.js';
import {
  sendResetPasswordEmail,
  sendMagicLinkEmail,
  sendInscricaoConfirmadaEmail,
  sendInscricaoConfirmadaNovaConta,
  sendPixGeradoEmail,
  sendReembolsoEmail,
} from '../services/email.service.js';
import { emailRateLimiter } from '../lib/rate-limiters.js';

const MAX_ATTEMPTS = 5;
const BATCH_SIZE = 10;
const BACKOFF_SECONDS = [10, 30, 120, 600, 1800]; // 10s, 30s, 2min, 10min, 30min
const SEND_TIMEOUT_MS = 30_000; // 30s por envio

let intervalId: NodeJS.Timeout | null = null;
let running = false;

/** Wrapper que lança erro se a Promise demorar mais que `ms` ms. */
function comTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`Timeout: envio de email excedeu ${ms / 1000}s`)), ms)
    ),
  ]);
}

async function processarLote() {
  if (running) return;
  running = true;
  const startedAt = new Date();
  const startMs = Date.now();

  try {
    // 1. Buscar jobs PENDING prontos para envio
    const candidatos = await prisma.emailJob.findMany({
      where: {
        status: 'PENDING',
        scheduledAt: { lte: new Date() },
      },
      orderBy: { createdAt: 'asc' },
      take: BATCH_SIZE,
      select: { id: true },
    });

    if (candidatos.length === 0) return;

    const ids = candidatos.map((j) => j.id);

    // 2. Marcar atomicamente como PROCESSING (evita corrida entre múltiplos workers)
    await prisma.emailJob.updateMany({
      where: { id: { in: ids }, status: 'PENDING' },
      data: { status: 'PROCESSING' },
    });

    // 3. Buscar apenas os que efetivamente ficaram PROCESSING
    const jobs = await prisma.emailJob.findMany({
      where: { id: { in: ids }, status: 'PROCESSING' },
    });

    if (jobs.length === 0) return;

    for (const job of jobs) {
      try {
        // Rate limiting: aguarda token antes de chamar Resend API
        const waitedMs = await emailRateLimiter.waitForToken();
        if (waitedMs > 0) {
          console.log(`[EmailWorker] Rate limit: aguardou ${waitedMs}ms antes de enviar ${job.type}`);
        }

        let providerId: string | null = null;

        if (job.type === 'RESET_PASSWORD') {
          const p = job.payloadJson as { nome: string; link: string };
          providerId = await comTimeout(sendResetPasswordEmail(job.to, p.nome, p.link), SEND_TIMEOUT_MS);
        } else if (job.type === 'MAGIC_LINK') {
          const p = job.payloadJson as { link: string };
          providerId = await comTimeout(sendMagicLinkEmail(job.to, p.link), SEND_TIMEOUT_MS);
        } else if (job.type === 'INSCRICAO_CONFIRMADA') {
          const p = job.payloadJson as { nome: string; nomeEvento: string; numeroPeito: number | null; linkAcesso: string };
          providerId = await comTimeout(sendInscricaoConfirmadaEmail(job.to, p.nome, p.nomeEvento, p.numeroPeito, p.linkAcesso), SEND_TIMEOUT_MS);
        } else if (job.type === 'INSCRICAO_CONFIRMADA_NOVA_CONTA') {
          const p = job.payloadJson as { nome: string; nomeEvento: string; numeroPeito: number | null; link: string };
          providerId = await comTimeout(sendInscricaoConfirmadaNovaConta(job.to, p.nome, p.nomeEvento, p.numeroPeito, p.link), SEND_TIMEOUT_MS);
        } else if (job.type === 'PIX_GERADO') {
          const p = job.payloadJson as { nome: string; nomeEvento: string; valor: number; pixCopiaECola: string; pixQrCodeBase64: string; pixExpiresEm: string | null };
          providerId = await comTimeout(sendPixGeradoEmail(job.to, p.nome, p.nomeEvento, p.valor, p.pixCopiaECola, p.pixQrCodeBase64, p.pixExpiresEm), SEND_TIMEOUT_MS);
        } else if (job.type === 'REEMBOLSO_PROCESSADO') {
          const p = job.payloadJson as { nome: string; nomeEvento: string; valorReembolsado: number };
          providerId = await comTimeout(sendReembolsoEmail(job.to, p.nome, p.nomeEvento, p.valorReembolsado), SEND_TIMEOUT_MS);
        }

        await prisma.emailJob.update({
          where: { id: job.id },
          data: {
            status: 'SENT',
            sentAt: new Date(),
            providerId,
          },
        });

        console.log(`[EmailWorker] Enviado: ${job.type} → ${job.to} (id: ${providerId})`);
      } catch (err: any) {
        const novasAttempts = job.attempts + 1;
        const falhou = novasAttempts >= MAX_ATTEMPTS;
        const backoffSec = BACKOFF_SECONDS[Math.min(novasAttempts - 1, BACKOFF_SECONDS.length - 1)];
        const nextScheduledAt = new Date(Date.now() + backoffSec * 1000);

        await prisma.emailJob.update({
          where: { id: job.id },
          data: {
            status: falhou ? 'FAILED' : 'PENDING',
            attempts: novasAttempts,
            lastError: err.message ?? 'Erro desconhecido',
            scheduledAt: falhou ? job.scheduledAt : nextScheduledAt,
          },
        });

        console.error(
          `[EmailWorker] Falha (tentativa ${novasAttempts}/${MAX_ATTEMPTS}): ${job.type} → ${job.to} — ${err.message}`
        );
      }
    }

    prisma.workerLog.create({
      data: {
        jobName: 'email_worker',
        startedAt,
        finishedAt: new Date(),
        durationMs: Date.now() - startMs,
        result: 'success',
        itemsProcessed: jobs.length,
        service: 'worker',
      },
    }).catch(() => {});
  } finally {
    running = false;
  }
}

export function iniciarEmailWorker(intervalMs = 2_000) {
  if (intervalId) return; // já iniciado
  intervalId = setInterval(async () => {
    try {
      await processarLote();
    } catch (err: any) {
      console.error('[EmailWorker] Erro no loop:', err.message);
    }
  }, intervalMs);
  console.log(`⚡ Worker de email: ativo (${intervalMs}ms)`);
}

export function pararEmailWorker() {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
}
