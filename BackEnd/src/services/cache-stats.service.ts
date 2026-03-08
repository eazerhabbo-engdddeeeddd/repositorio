import { redisClient } from '../config/redis.js';

export interface CacheNamespaceStat {
  namespace: string;
  count: number;
  sampleTtl: number | null;
}

export interface RedisStats {
  status: 'ok' | 'unavailable' | 'error';
  latencyMs?: number;
  hitRate?: number;
  totalKeys?: number;
  namespaces?: CacheNamespaceStat[];
  connectionErrors: number;
  info?: Record<string, string>;
}

let connectionErrorCount = 0;

// Incrementado externamente pelo cache.service quando Redis falha
export function incrementRedisError() {
  connectionErrorCount++;
}

export async function getRedisStats(): Promise<RedisStats> {
  if (!redisClient) {
    return { status: 'unavailable', connectionErrors: connectionErrorCount };
  }

  try {
    // Latência
    const start = Date.now();
    await redisClient.ping();
    const latencyMs = Date.now() - start;

    // INFO stats
    const infoRaw = await redisClient.info('stats');
    const info: Record<string, string> = {};
    for (const line of infoRaw.split('\r\n')) {
      const [k, v] = line.split(':');
      if (k && v !== undefined) info[k.trim()] = v.trim();
    }

    const hits = parseInt(info['keyspace_hits'] ?? '0');
    const misses = parseInt(info['keyspace_misses'] ?? '0');
    const total = hits + misses;
    const hitRate = total > 0 ? hits / total : null;

    // Contar chaves por namespace (scan rápido, limite 500)
    const namespaceCounts = new Map<string, number>();
    let cursor = '0';
    let scanned = 0;
    do {
      const [nextCursor, keys] = await redisClient.scan(cursor, 'COUNT', 100);
      cursor = nextCursor;
      scanned += keys.length;
      for (const key of keys) {
        const ns = key.split(':')[0] ?? 'other';
        namespaceCounts.set(ns, (namespaceCounts.get(ns) ?? 0) + 1);
      }
    } while (cursor !== '0' && scanned < 500);

    const totalKeys = scanned;

    // Sample TTL por namespace
    const namespaces: CacheNamespaceStat[] = [];
    for (const [namespace, count] of namespaceCounts.entries()) {
      let sampleTtl: number | null = null;
      try {
        const [, keys] = await redisClient.scan('0', 'MATCH', `${namespace}:*`, 'COUNT', 1);
        if (keys[0]) sampleTtl = await redisClient.ttl(keys[0]);
      } catch {}
      namespaces.push({ namespace, count, sampleTtl });
    }

    namespaces.sort((a, b) => b.count - a.count);

    return {
      status: 'ok',
      latencyMs,
      hitRate: hitRate ?? undefined,
      totalKeys,
      namespaces,
      connectionErrors: connectionErrorCount,
      info: { keyspace_hits: info['keyspace_hits'] ?? '0', keyspace_misses: info['keyspace_misses'] ?? '0', connected_clients: info['connected_clients'] ?? '0' },
    };
  } catch (e: any) {
    connectionErrorCount++;
    return { status: 'error', connectionErrors: connectionErrorCount };
  }
}
