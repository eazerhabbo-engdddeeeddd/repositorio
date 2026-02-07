import { FastifyInstance } from 'fastify';
import rateLimit from '@fastify/rate-limit';

// ============================================
// RATE LIMITING (Protecao contra pico)
// ============================================

export async function setupRateLimit(app: FastifyInstance) {
  // Rate limit global (todos os endpoints)
  await app.register(rateLimit, {
    max: 100,               // 100 requests
    timeWindow: '1 minute', // por minuto
    allowList: ['127.0.0.1', '::1'], // IPs permitidos sem limite (localhost)
  });

  console.log('[RateLimit] Configurado (global: 100 req/min)');
}

// ============================================
// RATE LIMIT CUSTOMIZADO PARA ENDPOINTS CRITICOS
// ============================================

export const rateLimitCritico = {
  config: {
    rateLimit: {
      max: 5,                  // 5 tentativas
      timeWindow: '1 minute',  // por minuto
    }
  }
};

export const rateLimitPagamento = {
  config: {
    rateLimit: {
      max: 3,                  // 3 tentativas de pagamento
      timeWindow: '1 minute',  // por minuto
    }
  }
};

export const rateLimitWebhook = {
  config: {
    rateLimit: {
      max: 1000,               // Alto limite para webhooks
      timeWindow: '1 minute',
    }
  }
};
