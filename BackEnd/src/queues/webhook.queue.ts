import { Queue } from 'bullmq';
import { createQueueConnection, defaultJobOptions } from '../config/bullmq.js';

export interface WebhookJobData {
  webhookJobId: string;
}

let _webhookQueue: Queue<WebhookJobData> | null = null;

export function getWebhookQueue(): Queue<WebhookJobData> {
  if (!_webhookQueue) {
    _webhookQueue = new Queue<WebhookJobData>('webhooks', {
      connection: createQueueConnection(),
      defaultJobOptions: {
        ...defaultJobOptions,
        attempts: 5,
      },
    });
  }
  return _webhookQueue;
}

/**
 * Enqueue a WebhookJob into BullMQ by its DB ID.
 * Call this after prisma.webhookJob.create() succeeds.
 */
export async function enqueueWebhookJob(webhookJobId: string) {
  try {
    await getWebhookQueue().add('process-webhook', { webhookJobId }, {
      jobId: webhookJobId,
    });
  } catch {
    // Non-fatal — startup recovery will re-enqueue if missed
  }
}

export async function closeWebhookQueue() {
  if (_webhookQueue) {
    await _webhookQueue.close();
    _webhookQueue = null;
  }
}
