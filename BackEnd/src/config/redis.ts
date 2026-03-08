import Redis from 'ioredis';
import { env } from './env.js';

let redisClient: Redis | null = null;

if (env.REDIS_URL) {
  redisClient = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: 3,
    enableReadyCheck: false,
    lazyConnect: false,
  });

  redisClient.on('connect', () => console.log('✅ Redis conectado (Upstash)'));
  redisClient.on('error', (err) => console.error('[Redis] Erro de conexão:', err.message));
} else {
  console.warn('⚠️  REDIS_URL não configurado — rate limit em memória (não compartilhado entre réplicas)');
}

export { redisClient };
