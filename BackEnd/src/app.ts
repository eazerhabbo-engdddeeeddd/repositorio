import fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import compress from '@fastify/compress';
import multipart from '@fastify/multipart';
import cookie from '@fastify/cookie';
import { randomUUID } from 'node:crypto';
import { env } from './config/env.js';
import { prisma } from './config/database.js';
import { redisClient } from './config/redis.js';
import { originMiddleware } from './middlewares/origin.middleware.js';
import { ipBanMiddleware } from './middlewares/ip-ban.middleware.js';
import { metricsCollector } from './services/metrics.service.js';
import { recordActiveUser } from './services/active-users.service.js';
import { startInstanceMetricsSync } from './services/instance.service.js';
import { createBullBoard } from '@bull-board/api';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';
import { FastifyAdapter } from '@bull-board/fastify';
import {
  getEmailQueue,
  getWebhookQueue,
  getNotificacoesQueue,
  getNotificacoesGeradorQueue,
  getPixExecQueue,
  getTransferStatusQueue,
  getExpirationQueue,
} from './queues/index.js';

// Modulos
import { authRoutes } from './modules/auth/auth.routes.js';
import { magicLinkRoutes } from './modules/auth/magic-link.routes.js';
import { googleRoutes } from './modules/auth/google.routes.js';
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
import { fornecedoresRoutes } from './modules/admin/fornecedores.routes.js';
import { despesasRoutes } from './modules/admin/despesas.routes.js';
import { devRoutes } from './modules/dev/dev.routes.js';
import { favoritosRoutes } from './modules/favoritos/favoritos.routes.js';
import { notificacoesRoutes } from './modules/notificacoes/notificacoes.routes.js';
import { suporteRoutes } from './modules/suporte/suporte.routes.js';
import { enriquecimentoRoutes } from './modules/enriquecimento/enriquecimento.routes.js';
import { pedidosRoutes } from './modules/pedidos/pedidos.routes.js';
import { prestacaoDeContasRoutes } from './modules/eventos/prestacao-de-contas.routes.js';
import { itensEventoRoutes } from './modules/itens-evento/itens-evento.routes.js';

export const app = fastify({
  logger: env.NODE_ENV === 'development',
  trustProxy: true, // lê x-forwarded-for para obter IP real atrás de proxy (Railway, Vercel)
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

// IP Ban: bloquear IPs banidos globalmente
app.addHook('onRequest', ipBanMiddleware);

// Request ID para rastreabilidade
app.addHook('onRequest', async (request) => {
  (request as any).requestId = randomUUID();
});

app.register(helmet, {
  // API-only server: CSP desativado (sem HTML)
  contentSecurityPolicy: false,
  // Permite imagens servidas do R2 (cross-origin)
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  // Garante X-Frame-Options: DENY
  frameguard: { action: 'deny' },
});

const rateLimitBypassIps = process.env.RATE_LIMIT_BYPASS_IPS
  ? process.env.RATE_LIMIT_BYPASS_IPS.split(',').map(ip => ip.trim()).filter(Boolean)
  : [];

app.register(rateLimit, {
  max: 600,
  timeWindow: '1 minute',
  allowList: ['127.0.0.1', '::1', ...rateLimitBypassIps],
  ...(redisClient ? { redis: redisClient } : {}),
});

// Compressão de resposta (gzip/brotli)
app.register(compress, { global: true });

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
    const db = typeof (prisma as any).$primary === 'function' ? (prisma as any).$primary() : prisma;
    await db.$queryRaw`SELECT 1`;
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
app.register(googleRoutes, { prefix: '/api/auth' });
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
app.register(fornecedoresRoutes, { prefix: '/api/admin/fornecedores' });
app.register(despesasRoutes, { prefix: '/api/admin/despesas' });
app.register(devRoutes, { prefix: '/api/dev' });
app.register(favoritosRoutes, { prefix: '/api/favoritos' });
app.register(notificacoesRoutes, { prefix: '/api/notificacoes' });
app.register(suporteRoutes, { prefix: '/api/suporte' });
app.register(enriquecimentoRoutes, { prefix: '/api/enriquecimento' });
app.register(pedidosRoutes, { prefix: '/api/pedidos' });
app.register(prestacaoDeContasRoutes, { prefix: '/api/eventos' });
app.register(itensEventoRoutes, { prefix: '/api/itens-evento' });

// Métricas RED + SlowRequestLog
app.addHook('onResponse', async (request, reply) => {
  const route = request.routeOptions?.url ?? request.url;
  const userTipo = (request as any).usuario?.tipo;

  // Ignorar rotas internas e usuários não-atleta
  const isInternal = route.startsWith('/api/dev') || route.startsWith('/api/admin');
  const isStaff = userTipo === 'ADMIN' || userTipo === 'DEV';
  if (isInternal || isStaff) return;

  const durationMs = Math.round(reply.elapsedTime);
  const isError = reply.statusCode >= 500;

  metricsCollector.record(durationMs, isError);

  // Registrar IP ativo para contagem em tempo real
  recordActiveUser(request.ip);

  // Gravar slow requests no banco (>500ms)
  if (durationMs > 500) {
    const slowLevel = durationMs > 1000 ? 'CRITICAL' : 'WARNING';
    prisma.slowRequestLog.create({
      data: {
        requestId: (request as any).requestId ?? 'unknown',
        route,
        method: request.method,
        statusCode: reply.statusCode,
        durationMs,
        slowLevel,
        userId: (request as any).usuario?.id ?? null,
        userRole: userTipo ?? null,
        ip: request.ip,
        service: 'web',
      },
    }).catch(() => {});
  }
});

// Error handler global
app.setErrorHandler((error: Error & { statusCode?: number }, request, reply) => {
  app.log.error(error);

  // Gravar no ErrorLog (400+ exceto Zod/Prisma e rotas internas/staff)
  const statusCode = error.statusCode || 500;
  const isExpectedValidation = error.name === 'ZodError' || error.name === 'PrismaClientKnownRequestError';
  const errorRoute = request.routeOptions?.url ?? request.url;
  const errorUserTipo = (request as any).usuario?.tipo;
  const isInternal = errorRoute.startsWith('/api/dev') || errorRoute.startsWith('/api/admin');
  const isStaff = errorUserTipo === 'ADMIN' || errorUserTipo === 'DEV';
  if (statusCode >= 400 && !isExpectedValidation && !isInternal && !isStaff) {
    prisma.errorLog.create({
      data: {
        errorType: error.name || 'UnknownError',
        message: error.message || 'Erro interno',
        stack: error.stack ?? null,
        requestId: (request as any).requestId ?? null,
        route: errorRoute,
        method: request.method,
        statusCode,
        userId: (request as any).usuario?.id ?? null,
        severity: statusCode >= 500 ? 'ERROR' : 'WARN',
        service: 'web',
      },
    }).catch(() => {});
  }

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

  reply.status(statusCode).send({
    error: error.message || 'Erro interno do servidor',
    statusCode,
  });
});

// 404 handler
app.setNotFoundHandler((request, reply) => {
  reply.status(404).send({
    error: 'Rota nao encontrada',
    statusCode: 404,
  });
});

// Bull-Board — monitoramento de filas (apenas admin)
const serverAdapter = new FastifyAdapter();
serverAdapter.setBasePath('/admin/queues');

createBullBoard({
  queues: [
    new BullMQAdapter(getEmailQueue()),
    new BullMQAdapter(getWebhookQueue()),
    new BullMQAdapter(getNotificacoesQueue()),
    new BullMQAdapter(getNotificacoesGeradorQueue()),
    new BullMQAdapter(getPixExecQueue()),
    new BullMQAdapter(getTransferStatusQueue()),
    new BullMQAdapter(getExpirationQueue()),
  ],
  serverAdapter,
});

app.register(serverAdapter.registerPlugin(), {
  prefix: '/admin/queues',
});

// Iniciar sync de métricas entre réplicas via Redis
startInstanceMetricsSync();
