import { Worker, type Processor } from 'bullmq';
import { prisma } from '../config/database.js';
import {
  type TipoNotificacao,
  type DadosNotificacao,
  TITULOS,
  gerarMensagemClaude,
  mensagemFallback,
} from '../modules/notificacoes/notificacoes.service.js';
import { createWorkerConnection } from '../config/bullmq.js';
import type { NotificacaoJobData } from '../queues/notificacoes.queue.js';

const MAX_ATTEMPTS = 5;
const BACKOFF_MINUTES = [1, 5, 15, 30, 60];

function proximoScheduledAt(attempts: number): Date {
  const minutes = BACKOFF_MINUTES[Math.min(attempts, BACKOFF_MINUTES.length - 1)];
  return new Date(Date.now() + minutes * 60_000);
}

const processor: Processor<NotificacaoJobData> = async (job) => {
  const { notificacaoJobId } = job.data;

  const dbJob = await prisma.notificacaoJob.findUnique({ where: { id: notificacaoJobId } });
  if (!dbJob) {
    console.log(`[NotificacaoClaudeWorker] Job ${notificacaoJobId} não encontrado`);
    return;
  }
  if (dbJob.status === 'DONE') {
    console.log(`[NotificacaoClaudeWorker] Job ${notificacaoJobId} já processado — ignorando`);
    return;
  }

  const tipo = dbJob.tipo as TipoNotificacao;
  const dados = dbJob.dadosJson as unknown as DadosNotificacao;

  try {
    const mensagem = await gerarMensagemClaude(tipo, dados);
    const titulo = TITULOS[tipo];

    await prisma.notificacao.create({
      data: {
        usuarioId: dbJob.usuarioId,
        tipo,
        titulo,
        mensagem,
        linkUrl: dbJob.linkUrl ?? null,
      },
    });

    await prisma.notificacaoJob.update({
      where: { id: dbJob.id },
      data: { status: 'DONE', processedAt: new Date() },
    });

    console.log(`[NotificacaoClaudeWorker] DONE: ${tipo} → usuário ${dbJob.usuarioId}`);
  } catch (err: any) {
    const novasAttempts = dbJob.attempts + 1;
    const falhou = novasAttempts >= MAX_ATTEMPTS;

    console.error(`[NotificacaoClaudeWorker] Erro (tentativa ${novasAttempts}): ${err.message}`);

    if (falhou) {
      try {
        const titulo = TITULOS[tipo];
        const mensagem = mensagemFallback(tipo, dados);
        await prisma.notificacao.create({
          data: { usuarioId: dbJob.usuarioId, tipo, titulo, mensagem, linkUrl: dbJob.linkUrl ?? null },
        });
      } catch (fbErr) {
        console.error('[NotificacaoClaudeWorker] Fallback create failed:', fbErr);
      }
    }

    await prisma.notificacaoJob.update({
      where: { id: dbJob.id },
      data: {
        status: falhou ? 'FAILED' : 'PENDING',
        attempts: novasAttempts,
        lastError: err.message ?? String(err),
        scheduledAt: falhou ? undefined : proximoScheduledAt(novasAttempts),
      },
    });

    if (!falhou) throw err;
  }
};

let _worker: Worker<NotificacaoJobData> | null = null;

export function iniciarNotificacaoClaudeWorker(): void {
  if (_worker) return;
  _worker = new Worker<NotificacaoJobData>('notificacoes', processor, {
    connection: createWorkerConnection(),
    concurrency: 3, // Claude rate limit: 50/min, burst 3
  });
  _worker.on('failed', (job, err) => {
    console.error(`[NotificacaoClaudeWorker] BullMQ job ${job?.id} falhou:`, err.message);
  });
  console.log('NotificacaoClaudeWorker BullMQ: ativo (concurrency: 3)');
}

export async function pararNotificacaoClaudeWorker(): Promise<void> {
  if (_worker) {
    await _worker.close();
    _worker = null;
  }
}
