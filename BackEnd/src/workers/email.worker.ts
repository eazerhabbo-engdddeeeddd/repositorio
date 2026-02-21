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
 * Backoff: 1, 5, 15, 30, 60 minutos por tentativa
 */

import { prisma } from '../config/database.js';
import { sendResetPasswordEmail } from '../services/email.service.js';

const MAX_ATTEMPTS = 5;
const BATCH_SIZE = 10;
const BACKOFF_MINUTES = [1, 5, 15, 30, 60];

let intervalId: NodeJS.Timeout | null = null;

async function processarLote() {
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

  for (const job of jobs) {
    try {
      const payload = job.payloadJson as { nome: string; link: string };

      let providerId: string | null = null;

      if (job.type === 'RESET_PASSWORD') {
        providerId = await sendResetPasswordEmail(job.to, payload.nome, payload.link);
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
      const backoffMin = BACKOFF_MINUTES[Math.min(novasAttempts - 1, BACKOFF_MINUTES.length - 1)];
      const nextScheduledAt = new Date(Date.now() + backoffMin * 60 * 1000);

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
