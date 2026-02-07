import { FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from '../config/database.js';

// ============================================
// IDEMPOTENCY MIDDLEWARE (Evita duplicacao)
// ============================================

interface IdempotencyCache {
  [key: string]: {
    response: any;
    timestamp: number;
  };
}

const cache: IdempotencyCache = {};
const CACHE_TTL = 10 * 60 * 1000; // 10 minutos

/**
 * MIDDLEWARE DE IDEMPOTENCIA
 *
 * Previne que o mesmo usuario crie multiplas reservas
 * em poucos segundos (double-click, refresh, etc).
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

    // Gerar chave unica
    const key = `reserva:${usuarioId}:${categoriaId}`;

    // Verificar cache em memoria
    const cached = cache[key];
    if (cached && (Date.now() - cached.timestamp) < CACHE_TTL) {
      console.log(`[Idempotency] Requisicao duplicada detectada: ${key}`);
      return reply.status(429).send({
        error: 'Requisicao duplicada. Aguarde alguns segundos antes de tentar novamente.',
        cached: cached.response
      });
    }

    // Verificar no banco se ja tem inscricao ativa recente (ultimos 5 minutos)
    const cincoMinutosAtras = new Date(Date.now() - 5 * 60 * 1000);

    const inscricaoRecente = await prisma.inscricao.findFirst({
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
 * Salvar no cache apos criar inscricao com sucesso
 */
export function salvarNoCache(usuarioId: string, categoriaId: string, response: any) {
  const key = `reserva:${usuarioId}:${categoriaId}`;
  cache[key] = {
    response,
    timestamp: Date.now(),
  };
}

/**
 * Limpar cache antigo (rodar periodicamente)
 */
function limparCacheAntigo() {
  const agora = Date.now();
  Object.keys(cache).forEach(key => {
    if (agora - cache[key].timestamp > CACHE_TTL) {
      delete cache[key];
    }
  });
}

// Limpar cache a cada 1 minuto
setInterval(limparCacheAntigo, 60 * 1000);
