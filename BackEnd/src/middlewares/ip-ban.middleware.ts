import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from '../config/database.js';
import { redisClient } from '../config/redis.js';

const CACHE_TTL_SECONDS = 60; // IPs banidos ficam cacheados por 1 min

async function isIpBanned(ip: string): Promise<boolean> {
  // 1. Tentar cache Redis
  if (redisClient) {
    const cached = await redisClient.get(`ip_ban:${ip}`).catch(() => null);
    if (cached !== null) return cached === '1';
  }

  // 2. Consultar banco
  const ban = await prisma.ipBan.findFirst({
    where: {
      ip,
      ativo: true,
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    },
    select: { id: true },
  }).catch(() => null);

  const banned = ban !== null;

  // 3. Escrever no cache
  if (redisClient) {
    await redisClient.setex(`ip_ban:${ip}`, CACHE_TTL_SECONDS, banned ? '1' : '0').catch(() => {});
  }

  return banned;
}

export async function ipBanMiddleware(request: FastifyRequest, reply: FastifyReply) {
  const ip = request.ip;
  if (!ip) return;

  const banned = await isIpBanned(ip);
  if (banned) {
    return reply.status(403).send({ error: 'Acesso bloqueado.', statusCode: 403 });
  }
}
