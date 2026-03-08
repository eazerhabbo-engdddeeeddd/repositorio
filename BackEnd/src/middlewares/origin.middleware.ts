import { FastifyRequest, FastifyReply } from 'fastify';
import { env } from '../config/env.js';
import { logSecurityEvent } from '../services/security.service.js';

// Allowlist exata — sem startsWith, sem wildcard
const ALLOWED = env.ALLOWED_ORIGINS.split(',').map((o) => o.trim());

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * CSRF básico via Origin/Referer check contra allowlist exata.
 * Aplicar globalmente em rotas mutáveis — exceto /api/webhooks/*.
 */
export async function originMiddleware(
  request: FastifyRequest,
  reply: FastifyReply
) {
  // Pular webhooks (Mercado Pago, etc.)
  if (request.url.startsWith('/api/webhooks')) return;

  // Pular métodos idempotentes
  if (!MUTATING_METHODS.has(request.method)) return;

  // Sem Origin nem Referer → cliente API (Postman, curl, server-to-server)
  // Ataques CSRF exigem browser — clientes sem Origin não são alvo, liberar.
  const rawOrigin = request.headers.origin ?? request.headers.referer;
  if (!rawOrigin) return;

  // Normalizar: pegar só scheme + host (sem path)
  const origin = rawOrigin.split('/').slice(0, 3).join('/');

  if (!ALLOWED.includes(origin)) {
    logSecurityEvent({ event: 'ORIGIN_BLOCKED', ip: request.ip, route: request.url, details: { origin } });
    return reply.status(403).send({
      error: 'Forbidden',
      code: 'INVALID_ORIGIN',
      statusCode: 403,
    });
  }
}
