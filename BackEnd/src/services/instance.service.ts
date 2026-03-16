import os from 'node:os';
import { redisClient } from '../config/redis.js';
import { metricsCollector } from './metrics.service.js';

export const INSTANCE_ID = process.env.RAILWAY_REPLICA_ID || os.hostname() || 'local';
export const INSTANCE_START = Date.now();

const HASH_KEY = 'cp:instances:metrics';
const SYNC_INTERVAL_MS = 30_000; // 30s

type InstanceMetrics = {
  instanceId: string;
  startedAt: number;
  uptime: number;
  timestamp: number;
  metrics: ReturnType<typeof metricsCollector.getSummary>;
};

/**
 * Publica métricas desta instância no Redis a cada 30s.
 * O dev dashboard lê todas as instâncias e agrega.
 */
export function startInstanceMetricsSync(): void {
  if (!redisClient) return;

  const sync = async () => {
    try {
      const payload = JSON.stringify({
        instanceId: INSTANCE_ID,
        startedAt: INSTANCE_START,
        uptime: Date.now() - INSTANCE_START,
        timestamp: Date.now(),
        metrics: metricsCollector.getSummary(5),
      });
      await redisClient!.hset(HASH_KEY, INSTANCE_ID, payload);
    } catch {}
  };

  sync();
  setInterval(sync, SYNC_INTERVAL_MS);
}

/**
 * Lê métricas de TODAS as instâncias ativas (vistas nos últimos 90s).
 * Fallback: retorna apenas a instância local se Redis indisponível.
 */
export async function getAllInstancesMetrics(): Promise<InstanceMetrics[]> {
  const localFallback = (): InstanceMetrics[] => [{
    instanceId: INSTANCE_ID,
    startedAt: INSTANCE_START,
    uptime: Date.now() - INSTANCE_START,
    timestamp: Date.now(),
    metrics: metricsCollector.getSummary(5),
  }];

  if (!redisClient) return localFallback();

  try {
    const all = await redisClient.hgetall(HASH_KEY);
    const cutoff = Date.now() - 90_000;
    const instances: InstanceMetrics[] = [];

    for (const [key, json] of Object.entries(all)) {
      try {
        const data = JSON.parse(json) as InstanceMetrics;
        if (data.timestamp > cutoff) {
          instances.push(data);
        } else {
          // Limpar entrada expirada
          redisClient.hdel(HASH_KEY, key).catch(() => {});
        }
      } catch {}
    }

    return instances.length > 0 ? instances : localFallback();
  } catch {
    return localFallback();
  }
}

/**
 * Agrega métricas de múltiplas instâncias em um único resumo.
 */
export function aggregateMetrics(instances: InstanceMetrics[]) {
  if (instances.length === 0) return null;
  if (instances.length === 1) return instances[0].metrics;

  let totalRequests = 0, totalErrors = 0;
  let sumP50 = 0, sumP95 = 0, sumP99 = 0, sumAvg = 0;
  let sumReqPerMin = 0;

  for (const inst of instances) {
    const m = inst.metrics;
    totalRequests += m.totalRequests;
    totalErrors += m.totalErrors;
    sumP50 += m.p50;
    sumP95 += m.p95;
    sumP99 += m.p99;
    sumAvg += m.avgDurationMs;
    sumReqPerMin += m.reqPerMin;
  }

  const n = instances.length;
  return {
    windowMinutes: instances[0].metrics.windowMinutes,
    totalRequests,
    totalErrors,
    errorRate: totalRequests > 0 ? totalErrors / totalRequests : 0,
    avgDurationMs: Math.round(sumAvg / n),
    p50: Math.round(sumP50 / n),
    p95: Math.round(sumP95 / n),
    p99: Math.round(sumP99 / n),
    reqPerMin: sumReqPerMin,
  };
}
