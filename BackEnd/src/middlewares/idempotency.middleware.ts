import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from '../config/database.js';
import { redisClient } from '../config/redis.js';

// ============================================
// IDEMPOTENCY MIDDLEWARE (Redis-backed)
//
// Previne que o mesmo usuario crie multiplas reservas
// em poucos segundos (double-click, refresh, etc).
//
// Compartilhado entre todas as replicas do backend
// via Redis (antes usava cache em memoria, que nao
// era compartilhado entre droplets).
// ============================================

const CACHE_TTL_SECONDS = 600; // 10 minutos
const REDIS_PREFIX = 'idempotency:reserva:';

/**
 * MIDDLEWARE DE IDEMPOTENCIA
 *
 * Usa: usuarioId + categoriaId + janela de tempo
 */
export async function idempotencyMiddleware(
  request: FastifyRequest,
  reply: FastifyReply
) {
  try {
    const usuarioId = (request as any).usuario?.id;
    const body = request.body as any;
    const categoriaId = body?.categoriaId;

    if (!usuarioId || !categoriaId) {
      return; // Nao aplicar se nao tiver os dados necessarios
    }

    const key = `${REDIS_PREFIX}${usuarioId}:${categoriaId}`;

    // 1. Verificar cache Redis (compartilhado entre droplets)
    if (redisClient) {
      try {
        const cached = await redisClient.get(key);
        if (cached) {
          console.log(`[Idempotency] Requisicao duplicada detectada (Redis): ${key}`);
          return reply.status(429).send({
            error: 'Requisicao duplicada. Aguarde alguns segundos antes de tentar novamente.',
            cached: JSON.parse(cached),
          });
        }
      } catch {
        // Redis falhou — continua para verificação no banco
      }
    }

    // 2. Fallback: verificar no banco se ja tem inscricao ativa recente (ultimos 5 minutos)
    const cincoMinutosAtras = new Date(Date.now() - 5 * 60 * 1000);

    const inscricaoRecente = await (prisma as any).$primary().inscricao.findFirst({
      where: {
        usuarioId,
        categoriaId,
        status: {
          in: ['RESERVADA', 'PENDENTE_PAGAMENTO', 'CONFIRMADA']
        },
        criadoEm: {
          gte: cincoMinutosAtras
        }
      },
      select: {
        id: true,
        status: true,
        criadoEm: true,
      }
    });

    if (inscricaoRecente) {
      console.log(`[Idempotency] Inscricao recente encontrada: ${inscricaoRecente.id}`);
      return reply.status(409).send({
        error: 'Voce ja tem uma inscricao recente nesta categoria',
        inscricao: inscricaoRecente
      });
    }

  } catch (error) {
    console.error('[Idempotency] Erro:', error);
    // Nao bloqueia a requisicao em caso de erro
  }
}

/**
 * Salvar no cache apos criar inscricao com sucesso.
 * Armazena em Redis (compartilhado entre droplets).
 */
export async function salvarNoCache(usuarioId: string, categoriaId: string, response: any) {
  const key = `${REDIS_PREFIX}${usuarioId}:${categoriaId}`;

  if (redisClient) {
    try {
      await redisClient.set(key, JSON.stringify(response), 'EX', CACHE_TTL_SECONDS);
    } catch {
      // falha silenciosa — não quebra a requisição
    }
  }
}
