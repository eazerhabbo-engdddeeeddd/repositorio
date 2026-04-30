import Redis from 'ioredis';
import { env } from './env.js';

function createRedisConnection(opts: { maxRetriesPerRequest: number | null }) {
  if (!env.REDIS_URL) {
    throw new Error('REDIS_URL não configurado — BullMQ requer Redis');
  }
  return new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: opts.maxRetriesPerRequest,
    enableReadyCheck: false,
    lazyConnect: true,
  });
}

// Para Queues (producers) — fail fast, maxRetries: 1
export function createQueueConnection() {
  return createRedisConnection({ maxRetriesPerRequest: 1 });
}

// Para Workers (consumers) — OBRIGATÓRIO: maxRetriesPerRequest: null para BullMQ Workers
export function createWorkerConnection() {
  return createRedisConnection({ maxRetriesPerRequest: null });
}

// Para QueueEvents (event listeners) — null também obrigatório
export function createEventsConnection() {
  return createRedisConnection({ maxRetriesPerRequest: null });
}

export const defaultJobOptions = {
  attempts: 5,
  backoff: { type: 'exponential' as const, delay: 1000 },
  removeOnComplete: { count: 200 },
  removeOnFail: { count: 1000 },
} as const;
