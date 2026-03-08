import { redisClient } from '../config/redis.js';

const TTL_10_MIN = 600;

export const cacheService = {
  async get<T>(key: string): Promise<T | null> {
    if (!redisClient) return null;
    try {
      const val = await redisClient.get(key);
      return val ? (JSON.parse(val) as T) : null;
    } catch {
      return null;
    }
  },

  async set(key: string, value: unknown, ttlSeconds = TTL_10_MIN): Promise<void> {
    if (!redisClient) return;
    try {
      await redisClient.set(key, JSON.stringify(value), 'EX', ttlSeconds);
    } catch {
      // falha silenciosa — não quebra a requisição
    }
  },

  async del(...keys: string[]): Promise<void> {
    if (!redisClient || keys.length === 0) return;
    try {
      await redisClient.del(...keys);
    } catch {
      // falha silenciosa
    }
  },
};
