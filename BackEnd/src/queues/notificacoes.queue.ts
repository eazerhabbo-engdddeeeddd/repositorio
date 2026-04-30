import { Queue } from 'bullmq';
import { prisma } from '../config/database.js';
import { createQueueConnection, defaultJobOptions } from '../config/bullmq.js';

export interface NotificacaoJobData {
  notificacaoJobId: string;
}

let _notificacoesQueue: Queue<NotificacaoJobData> | null = null;

export function getNotificacoesQueue(): Queue<NotificacaoJobData> {
  if (!_notificacoesQueue) {
    _notificacoesQueue = new Queue<NotificacaoJobData>('notificacoes', {
      connection: createQueueConnection(),
      defaultJobOptions,
    });
  }
  return _notificacoesQueue;
}

/**
 * Enqueue helper — wraps prisma.notificacaoJob.create() + BullMQ add.
 */
export async function enqueueNotificacaoJob(data: {
  tipo: string;
  usuarioId: string;
  dadosJson: Record<string, unknown>;
}) {
  const job = await prisma.notificacaoJob.create({ data });
  try {
    await getNotificacoesQueue().add('process-notificacao', { notificacaoJobId: job.id }, {
      jobId: job.id,
    });
  } catch {
    // Non-fatal — startup recovery will re-enqueue
  }
  return job;
}

export async function closeNotificacoesQueue() {
  if (_notificacoesQueue) {
    await _notificacoesQueue.close();
    _notificacoesQueue = null;
  }
}
