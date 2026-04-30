import { Queue } from 'bullmq';
import { createQueueConnection, defaultJobOptions } from '../config/bullmq.js';

// Queues for scheduled/repeatable jobs (no DB backing — pure cron-style)
let _expirationQueue: Queue | null = null;
let _notificacoesGeradorQueue: Queue | null = null;
let _pixExecQueue: Queue | null = null;
let _transferStatusQueue: Queue | null = null;

export function getExpirationQueue(): Queue {
  if (!_expirationQueue) {
    _expirationQueue = new Queue('expiration', {
      connection: createQueueConnection(),
      defaultJobOptions: { ...defaultJobOptions, attempts: 3 },
    });
  }
  return _expirationQueue;
}

export function getNotificacoesGeradorQueue(): Queue {
  if (!_notificacoesGeradorQueue) {
    _notificacoesGeradorQueue = new Queue('notificacoes-gerador', {
      connection: createQueueConnection(),
      defaultJobOptions: { ...defaultJobOptions, attempts: 3 },
    });
  }
  return _notificacoesGeradorQueue;
}

export function getPixExecQueue(): Queue {
  if (!_pixExecQueue) {
    _pixExecQueue = new Queue('pix-execution', {
      connection: createQueueConnection(),
      defaultJobOptions: { ...defaultJobOptions, attempts: 3 },
    });
  }
  return _pixExecQueue;
}

export function getTransferStatusQueue(): Queue {
  if (!_transferStatusQueue) {
    _transferStatusQueue = new Queue('transfer-status', {
      connection: createQueueConnection(),
      defaultJobOptions: { ...defaultJobOptions, attempts: 3 },
    });
  }
  return _transferStatusQueue;
}

export async function closeAllSchedulerQueues() {
  await Promise.all([
    _expirationQueue?.close(),
    _notificacoesGeradorQueue?.close(),
    _pixExecQueue?.close(),
    _transferStatusQueue?.close(),
  ]);
  _expirationQueue = null;
  _notificacoesGeradorQueue = null;
  _pixExecQueue = null;
  _transferStatusQueue = null;
}
