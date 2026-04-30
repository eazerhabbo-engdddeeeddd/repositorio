import { Worker, type Processor } from 'bullmq';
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
import { createWorkerConnection } from '../config/bullmq.js';
import type { EmailJobData } from '../queues/email.queue.js';

const MAX_ATTEMPTS_DB = 5;
const SEND_TIMEOUT_MS = 30_000;
const BACKOFF_SECONDS = [10, 30, 120, 600, 1800];

function comTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`Timeout: envio de email excedeu ${ms / 1000}s`)), ms)
    ),
  ]);
}

const processor: Processor<EmailJobData> = async (job) => {
  const { emailJobId } = job.data;
  const startedAt = new Date();

  const emailJob = await prisma.emailJob.findUnique({ where: { id: emailJobId } });
  if (!emailJob) {
    console.log(`[EmailWorker] Job ${emailJobId} não encontrado (já processado?)`);
    return;
  }
  if (emailJob.status === 'SENT') {
    console.log(`[EmailWorker] Job ${emailJobId} já enviado — ignorando`);
    return;
  }

  // Mark as PROCESSING
  await prisma.emailJob.update({
    where: { id: emailJobId },
    data: { status: 'PROCESSING' },
  });

  // Rate limit
  const waitedMs = await emailRateLimiter.waitForToken();
  if (waitedMs > 0) {
    console.log(`[EmailWorker] Rate limit: aguardou ${waitedMs}ms`);
  }

  try {
    let providerId: string | null = null;

    if (emailJob.type === 'RESET_PASSWORD') {
      const p = emailJob.payloadJson as { nome: string; link: string };
      providerId = await comTimeout(sendResetPasswordEmail(emailJob.to, p.nome, p.link), SEND_TIMEOUT_MS);
    } else if (emailJob.type === 'MAGIC_LINK') {
      const p = emailJob.payloadJson as { link: string };
      providerId = await comTimeout(sendMagicLinkEmail(emailJob.to, p.link), SEND_TIMEOUT_MS);
    } else if (emailJob.type === 'INSCRICAO_CONFIRMADA') {
      const p = emailJob.payloadJson as { nome: string; nomeEvento: string; numeroPeito: number | null; linkAcesso: string };
      providerId = await comTimeout(sendInscricaoConfirmadaEmail(emailJob.to, p.nome, p.nomeEvento, p.numeroPeito, p.linkAcesso), SEND_TIMEOUT_MS);
    } else if (emailJob.type === 'INSCRICAO_CONFIRMADA_NOVA_CONTA') {
      const p = emailJob.payloadJson as { nome: string; nomeEvento: string; numeroPeito: number | null; link: string };
      providerId = await comTimeout(sendInscricaoConfirmadaNovaConta(emailJob.to, p.nome, p.nomeEvento, p.numeroPeito, p.link), SEND_TIMEOUT_MS);
    } else if (emailJob.type === 'PIX_GERADO') {
      const p = emailJob.payloadJson as { nome: string; nomeEvento: string; valor: number; pixCopiaECola: string; pixQrCodeBase64: string; pixExpiresEm: string | null };
      providerId = await comTimeout(sendPixGeradoEmail(emailJob.to, p.nome, p.nomeEvento, p.valor, p.pixCopiaECola, p.pixQrCodeBase64, p.pixExpiresEm), SEND_TIMEOUT_MS);
    } else if (emailJob.type === 'REEMBOLSO_PROCESSADO') {
      const p = emailJob.payloadJson as { nome: string; nomeEvento: string; valorReembolsado: number };
      providerId = await comTimeout(sendReembolsoEmail(emailJob.to, p.nome, p.nomeEvento, p.valorReembolsado), SEND_TIMEOUT_MS);
    }

    await prisma.emailJob.update({
      where: { id: emailJobId },
      data: { status: 'SENT', sentAt: new Date(), providerId },
    });

    prisma.workerLog.create({
      data: {
        jobName: 'email_worker',
        startedAt,
        finishedAt: new Date(),
        durationMs: Date.now() - startedAt.getTime(),
        result: 'success',
        itemsProcessed: 1,
        service: 'worker',
      },
    }).catch(() => {});

    console.log(`[EmailWorker] Enviado: ${emailJob.type} → ${emailJob.to} (id: ${providerId})`);
  } catch (err: any) {
    const novasAttempts = emailJob.attempts + 1;
    const falhou = novasAttempts >= MAX_ATTEMPTS_DB;
    const backoffSec = BACKOFF_SECONDS[Math.min(novasAttempts - 1, BACKOFF_SECONDS.length - 1)];
    const nextScheduledAt = new Date(Date.now() + backoffSec * 1000);

    await prisma.emailJob.update({
      where: { id: emailJobId },
      data: {
        status: falhou ? 'FAILED' : 'PENDING',
        attempts: novasAttempts,
        lastError: err.message ?? 'Erro desconhecido',
        scheduledAt: falhou ? emailJob.scheduledAt : nextScheduledAt,
      },
    });

    console.error(`[EmailWorker] Falha (tentativa ${novasAttempts}/${MAX_ATTEMPTS_DB}): ${emailJob.type} → ${emailJob.to} — ${err.message}`);
    // Re-throw so BullMQ handles retry via its backoff config
    throw err;
  }
};

let _worker: Worker<EmailJobData> | null = null;

export function iniciarEmailWorker() {
  if (_worker) return;
  _worker = new Worker<EmailJobData>('emails', processor, {
    connection: createWorkerConnection(),
    concurrency: 5,
  });
  _worker.on('failed', (job, err) => {
    console.error(`[EmailWorker] BullMQ job ${job?.id} falhou:`, err.message);
  });
  console.log('⚡ Email Worker BullMQ: ativo (concurrency: 5)');
}

export async function pararEmailWorker() {
  if (_worker) {
    await _worker.close();
    _worker = null;
  }
}
