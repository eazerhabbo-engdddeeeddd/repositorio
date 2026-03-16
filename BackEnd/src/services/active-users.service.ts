import { redisClient } from '../config/redis.js';

const KEY = 'cp:active_users';
const WINDOW_MS = 60_000; // 60s = "ativo"

/**
 * Registra um IP como ativo (sorted set com score = timestamp).
 * Chamado automaticamente no onResponse hook.
 */
export async function recordActiveUser(ip: string): Promise<void> {
  if (!redisClient) return;
  try {
    const now = Date.now();
    await redisClient.zadd(KEY, now, ip);
    // Cleanup probabilístico (~1% das chamadas) para não acumular IPs antigos
    if (Math.random() < 0.01) {
      await redisClient.zremrangebyscore(KEY, 0, now - WINDOW_MS * 2);
    }
  } catch {}
}

/**
 * Retorna quantidade de IPs únicos vistos nos últimos 60s.
 * null = Redis indisponível.
 */
export async function getActiveUsersCount(): Promise<number | null> {
  if (!redisClient) return null;
  try {
    const cutoff = Date.now() - WINDOW_MS;
    return await redisClient.zcount(KEY, cutoff, '+inf');
  } catch {
    return null;
  }
}
