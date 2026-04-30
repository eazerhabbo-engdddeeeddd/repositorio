import { Queue } from 'bullmq';
import { prisma } from '../config/database.js';
import { createQueueConnection, defaultJobOptions } from '../config/bullmq.js';

export interface EmailJobData {
  emailJobId: string;
}

let _emailQueue: Queue<EmailJobData> | null = null;

export function getEmailQueue(): Queue<EmailJobData> {
  if (!_emailQueue) {
    _emailQueue = new Queue<EmailJobData>('emails', {
      connection: createQueueConnection(),
      defaultJobOptions,
    });
  }
  return _emailQueue;
}

/**
 * Enqueue helper — wraps prisma.emailJob.create() + BullMQ add.
 * Use this everywhere instead of calling prisma.emailJob.create() directly.
 * Returns the created EmailJob.
 */
export async function enqueueEmailJob(data: {
  type: string;
  to: string;
  payloadJson: Record<string, unknown>;
  dedupeKey?: string;
  scheduledAt?: Date;
}) {
  const job = await prisma.emailJob.create({ data: data as any });
  try {
    await getEmailQueue().add('send-email', { emailJobId: job.id }, {
      jobId: job.id,
      delay: data.scheduledAt ? Math.max(0, data.scheduledAt.getTime() - Date.now()) : 0,
    });
  } catch {
    // BullMQ add failure is non-fatal — startup recovery will re-enqueue
  }
  return job;
}

export async function closeEmailQueue() {
  if (_emailQueue) {
    await _emailQueue.close();
    _emailQueue = null;
  }
}
