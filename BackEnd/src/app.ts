import fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import multipart from '@fastify/multipart';
import cookie from '@fastify/cookie';
import { env } from './config/env.js';
import { prisma } from './config/database.js';
import { redisClient } from './config/redis.js';
import { originMiddleware } from './middlewares/origin.middleware.js';

// Modulos
import { authRoutes } from './modules/auth/auth.routes.js';
import { magicLinkRoutes } from './modules/auth/magic-link.routes.js';
import { usuariosRoutes } from './modules/usuarios/usuarios.routes.js';
import { eventosRoutes } from './modules/eventos/eventos.routes.js';
import { inscricoesRoutes } from './modules/inscricoes/inscricoes.routes.js';
import { inscricoesGuestRoutes } from './modules/inscricoes/inscricoes-guest.routes.js';
import { categoriasRoutes } from './modules/categorias/categorias.routes.js';
import { cuponsRoutes } from './modules/cupons/cupons.routes.js';
import { kitsRoutes } from './modules/kits/kits.routes.js';
import { pagamentosRoutes } from './modules/pagamentos/pagamentos.routes.js';
import { webhooksRoutes } from './modules/webhooks/webhooks.routes.js';
import { uploadsRoutes } from './modules/uploads/uploads.routes.js';
import { colaboradoresPdvRoutes } from './modules/colaboradores-pdv/colaboradores-pdv.routes.js';
import { cpfBansRoutes } from './modules/admin/cpf-bans.routes.js';
import { reembolsosRoutes } from './modules/admin/reembolsos.routes.js';

export const app = fastify({
  logger: env.NODE_ENV === 'development',
});

// Middlewares globais
app.register(cookie);

app.register(cors, {
  origin: env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()),
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
});

// CSRF: Origin check em rotas mutáveis (exceto webhooks)
app.addHook('onRequest', originMiddleware);

app.register(helmet, {
  // API-only server: CSP desativado (sem HTML)
  contentSecurityPolicy: false,
  // Permite imagens servidas do R2 (cross-origin)
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  // Garante X-Frame-Options: DENY
  frameguard: { action: 'deny' },
});

app.register(rateLimit, {
  max: 100,
  timeWindow: '15 minutes',
  allowList: ['127.0.0.1', '::1'],
  ...(redisClient ? { redis: redisClient } : {}),
});

app.register(multipart, {
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
});

// Health check
app.get('/health', async () => {
  return {
    status: 'ok',
    timestamp: new Date().toISOString(),
    environment: env.NODE_ENV,
  };
});

// Testar conexao com banco
app.get('/health/db', async () => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return {
      status: 'ok',
      database: 'connected',
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    return {
      status: 'error',
      database: 'disconnected',
      timestamp: new Date().toISOString(),
    };
  }
});

// Rotas da API
app.register(authRoutes, { prefix: '/api/auth' });
app.register(magicLinkRoutes, { prefix: '/api/auth' });
app.register(usuariosRoutes, { prefix: '/api/usuarios' });
app.register(eventosRoutes, { prefix: '/api/eventos' });
app.register(inscricoesRoutes, { prefix: '/api/inscricoes' });
app.register(inscricoesGuestRoutes, { prefix: '/api/inscricoes' });
app.register(categoriasRoutes, { prefix: '/api' });
app.register(cuponsRoutes, { prefix: '/api' });
app.register(kitsRoutes, { prefix: '/api/kits' });
app.register(pagamentosRoutes, { prefix: '/api/pagamentos' });
app.register(webhooksRoutes, { prefix: '/api/webhooks' });
app.register(uploadsRoutes, { prefix: '/api/uploads' });
app.register(colaboradoresPdvRoutes, { prefix: '/api/colaboradores-pdv' });
app.register(cpfBansRoutes, { prefix: '/api/admin/cpf-bans' });
app.register(reembolsosRoutes, { prefix: '/api/admin/inscricoes' });

// Error handler global
app.setErrorHandler((error: Error & { statusCode?: number }, request, reply) => {
  app.log.error(error);

  // Erros de validacao Zod
  if (error.name === 'ZodError') {
    return reply.status(400).send({
      error: 'Dados invalidos',
      statusCode: 400,
      details: error,
    });
  }

  // Erros do Prisma
  if (error.name === 'PrismaClientKnownRequestError') {
    return reply.status(400).send({
      error: 'Erro no banco de dados',
      statusCode: 400,
    });
  }

  reply.status(error.statusCode || 500).send({
    error: error.message || 'Erro interno do servidor',
    statusCode: error.statusCode || 500,
  });
});

// 404 handler
app.setNotFoundHandler((request, reply) => {
  reply.status(404).send({
    error: 'Rota nao encontrada',
    statusCode: 404,
  });
});
