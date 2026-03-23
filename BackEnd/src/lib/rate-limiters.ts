// BackEnd/src/lib/rate-limiters.ts

import { TokenBucketRateLimiter } from './rate-limiter.js';
import { env } from '../config/env.js';

/**
 * Instancias globais de rate limiting — uma por API externa.
 *
 * Compartilhadas por todos os workers e handlers no mesmo processo Node.js.
 * Isso garante que a soma de TODAS as chamadas (workers + endpoints HTTP)
 * respeite o limite configurado.
 *
 * Burst sizes intencionalmente pequenos (3-5) para manter taxa uniforme.
 *
 * NOTA: Rate limiting e in-memory por processo. Se o sistema escalar para
 * multiplas instancias, cada uma tera seu proprio bucket (taxa real = N * configurado).
 * Para multi-instancia, migrar para Redis-based rate limiting.
 */

/** Resend — envio de emails. Limite real: 2/s = 120/min. Default: 100/min. */
export const emailRateLimiter = new TokenBucketRateLimiter(
  5,
  env.RATE_LIMIT_EMAIL_PER_MINUTE,
);

/** Anthropic Claude Haiku — geracao de mensagens. Tier 1: 50 RPM. */
export const claudeRateLimiter = new TokenBucketRateLimiter(
  3,
  env.RATE_LIMIT_CLAUDE_PER_MINUTE,
);

/**
 * MercadoPago — transferencias PIX (execucao + consulta de status).
 * Limite global MP: 1500/min (compartilhado entre TODOS endpoints).
 * Default 20/min: conservador para payouts, deixa margem para pagamentos recebidos.
 *
 * IMPORTANTE: esta instancia e compartilhada entre:
 *   - pix-execution.worker.ts (POST /v1/transaction-intents/process)
 *   - transfer-status.worker.ts (GET /v1/transaction-intents/{id})
 *   - despesas.routes.ts POST /:id/verificar (GET manual)
 *
 * Todas as chamadas ao MercadoPago competem pelo mesmo bucket.
 */
export const pixRateLimiter = new TokenBucketRateLimiter(
  3,
  env.RATE_LIMIT_PIX_PER_MINUTE,
);

/** Log de inicializacao */
console.log(
  `⚡ Rate limiters: Email=${env.RATE_LIMIT_EMAIL_PER_MINUTE}/min, ` +
  `Claude=${env.RATE_LIMIT_CLAUDE_PER_MINUTE}/min, ` +
  `PIX=${env.RATE_LIMIT_PIX_PER_MINUTE}/min`
);
