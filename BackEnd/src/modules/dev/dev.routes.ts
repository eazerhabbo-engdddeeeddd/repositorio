import { FastifyInstance } from 'fastify';
import { devMiddleware } from '../../middlewares/auth.middleware.js';
import { prisma } from '../../config/database.js';
import { metricsCollector } from '../../services/metrics.service.js';
import { redisClient } from '../../config/redis.js';
import { getAlertStates, getDiagnosis } from '../../services/alert.service.js';
import { getRedisStats } from '../../services/cache-stats.service.js';
import { getPaymentTimingStats } from '../../services/payment-timing.service.js';

export async function devRoutes(app: FastifyInstance) {

  // GET /api/dev/health - Probes de todos os serviços
  app.get('/health', { preHandler: devMiddleware }, async (request, reply) => {
    const results: Record<string, { status: string; latencyMs?: number; detail?: string }> = {};

    // Backend
    results.backend = { status: 'ok', detail: process.env.npm_package_version ?? '1.0.0' };

    // PostgreSQL
    try {
      const start = Date.now();
      await prisma.$queryRaw`SELECT 1`;
      results.postgres = { status: 'ok', latencyMs: Date.now() - start };
    } catch (e: any) {
      results.postgres = { status: 'error', detail: e.message };
    }

    // Redis
    if (redisClient) {
      try {
        const start = Date.now();
        await redisClient.ping();
        results.redis = { status: 'ok', latencyMs: Date.now() - start };
      } catch (e: any) {
        results.redis = { status: 'error', detail: e.message };
      }
    } else {
      results.redis = { status: 'unavailable' };
    }

    const allOk = Object.values(results).every(r => r.status === 'ok' || r.status === 'unavailable');
    return reply.send({ status: allOk ? 'SAUDAVEL' : 'CRITICO', services: results, timestamp: new Date().toISOString() });
  });

  // GET /api/dev/dashboard - KPIs + semáforo
  app.get('/dashboard', { preHandler: devMiddleware }, async (request, reply) => {
    const summary = metricsCollector.getSummary(5);

    const [totalInscricoes, totalEventos, totalPagamentos, errorCount, slowCount] = await Promise.all([
      prisma.inscricao.count(),
      prisma.evento.count({ where: { status: 'INSCRICOES_ABERTAS' } }),
      prisma.pagamento.count({ where: { status: 'APROVADO' } }),
      prisma.errorLog.count({ where: { timestamp: { gte: new Date(Date.now() - 86400000) } } }),
      prisma.slowRequestLog.count({ where: { timestamp: { gte: new Date(Date.now() - 86400000) } } }),
    ]);

    // Semáforo simples
    let semaforo = 'SAUDAVEL';
    if (summary.errorRate > 0.1) semaforo = 'CRITICO';
    else if (summary.errorRate > 0.05 || summary.p95 > 1000) semaforo = 'ATENCAO';

    return reply.send({
      semaforo,
      metrics: summary,
      kpis: { totalInscricoes, eventosAtivos: totalEventos, pagamentosAprovados: totalPagamentos, erros24h: errorCount, slow24h: slowCount },
      timestamp: new Date().toISOString(),
    });
  });

  // GET /api/dev/performance - Métricas RED
  app.get('/performance', { preHandler: devMiddleware }, async (request, reply) => {
    const summary5m = metricsCollector.getSummary(5);
    const summary60m = metricsCollector.getSummary(60);
    const history = metricsCollector.getHistory();

    const topSlow = await prisma.slowRequestLog.groupBy({
      by: ['route'],
      where: { timestamp: { gte: new Date(Date.now() - 86400000) } },
      _avg: { durationMs: true },
      _max: { durationMs: true },
      _count: { id: true },
      orderBy: { _avg: { durationMs: 'desc' } },
      take: 10,
    });

    const recentSlow = await prisma.slowRequestLog.findMany({
      where: { timestamp: { gte: new Date(Date.now() - 3600000) } },
      orderBy: { timestamp: 'desc' },
      take: 20,
    });

    return reply.send({ summary5m, summary60m, history, topSlow, recentSlow });
  });

  // GET /api/dev/errors - ErrorLog paginado
  app.get('/errors', { preHandler: devMiddleware }, async (request, reply) => {
    const query = (request.query as any);
    const page = parseInt(query.page ?? '1');
    const limit = parseInt(query.limit ?? '20');
    const severity = query.severity as string | undefined;
    const route = query.route as string | undefined;

    const where: any = {};
    if (severity) where.severity = severity;
    if (route) where.route = { contains: route };

    const [errors, total] = await Promise.all([
      prisma.errorLog.findMany({
        where,
        orderBy: { timestamp: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.errorLog.count({ where }),
    ]);

    // Agrupamento por tipo
    const grouped = await prisma.errorLog.groupBy({
      by: ['errorType'],
      where: { timestamp: { gte: new Date(Date.now() - 86400000) } },
      _count: { id: true },
      orderBy: { _count: { id: 'desc' } },
      take: 5,
    });

    return reply.send({ errors, total, page, limit, grouped });
  });

  // GET /api/dev/errors/:id - Detalhe de erro
  app.get('/errors/:id', { preHandler: devMiddleware }, async (request, reply) => {
    const { id } = request.params as { id: string };
    const error = await prisma.errorLog.findUnique({ where: { id } });
    if (!error) return reply.status(404).send({ error: 'Não encontrado' });
    return reply.send(error);
  });

  // GET /api/dev/payments
  app.get('/payments', { preHandler: devMiddleware }, async (request, reply) => {
    const since24h = new Date(Date.now() - 86400000);
    const [criados, aprovados, recusados, reembolsados] = await Promise.all([
      prisma.pagamento.count({ where: { criadoEm: { gte: since24h } } }),
      prisma.pagamento.count({ where: { status: 'APROVADO', criadoEm: { gte: since24h } } }),
      prisma.pagamento.count({ where: { status: 'RECUSADO', criadoEm: { gte: since24h } } }),
      prisma.pagamento.count({ where: { status: 'REEMBOLSADO', criadoEm: { gte: since24h } } }),
    ]);

    // Inconsistências
    const aprovadoSemConfirmacao = await prisma.pagamento.count({
      where: { status: 'APROVADO', inscricao: { status: { not: 'CONFIRMADA' } } },
    });
    const confirmadaSemAprovado = await prisma.inscricao.count({
      where: { status: 'CONFIRMADA', pagamentos: { none: { status: 'APROVADO' } } },
    });

    const recentes = await prisma.pagamento.findMany({
      where: { criadoEm: { gte: since24h } },
      orderBy: { criadoEm: 'desc' },
      take: 20,
      select: { id: true, status: true, metodoPagamento: true, valor: true, criadoEm: true, inscricao: { select: { nomeAtleta: true } } },
    });

    const timing = await getPaymentTimingStats();

    return reply.send({
      kpis: { criados, aprovados, recusados, reembolsados },
      inconsistencias: { aprovadoSemConfirmacao, confirmadaSemAprovado },
      recentes,
      timing,
    });
  });

  // GET /api/dev/webhooks
  app.get('/webhooks', { preHandler: devMiddleware }, async (request, reply) => {
    const query = request.query as any;
    const page = parseInt(query.page ?? '1');
    const limit = parseInt(query.limit ?? '20');
    const since24h = new Date(Date.now() - 86400000);

    const [logs, total, kpis] = await Promise.all([
      prisma.webhookLog.findMany({ orderBy: { timestamp: 'desc' }, skip: (page - 1) * limit, take: limit }),
      prisma.webhookLog.count(),
      Promise.all([
        prisma.webhookLog.count({ where: { timestamp: { gte: since24h } } }),
        prisma.webhookLog.count({ where: { result: 'processed', timestamp: { gte: since24h } } }),
        prisma.webhookLog.count({ where: { result: 'ignored', timestamp: { gte: since24h } } }),
        prisma.webhookLog.count({ where: { result: 'error', timestamp: { gte: since24h } } }),
      ]),
    ]);

    return reply.send({
      logs, total, page, limit,
      kpis: { total24h: kpis[0], processados: kpis[1], ignorados: kpis[2], erros: kpis[3] },
    });
  });

  // GET /api/dev/workers
  app.get('/workers', { preHandler: devMiddleware }, async (request, reply) => {
    const [emailLogs, expirationLogs, emailJobs] = await Promise.all([
      prisma.workerLog.findMany({ where: { jobName: 'email_worker' }, orderBy: { timestamp: 'desc' }, take: 10 }),
      prisma.workerLog.findMany({ where: { jobName: 'expiration_worker' }, orderBy: { timestamp: 'desc' }, take: 10 }),
      Promise.all([
        prisma.emailJob.count({ where: { status: 'PENDING' } }),
        prisma.emailJob.count({ where: { status: 'PROCESSING' } }),
        prisma.emailJob.count({ where: { status: 'FAILED' } }),
        prisma.emailJob.count({ where: { status: 'SENT' } }),
      ]),
    ]);

    return reply.send({
      workers: {
        email_worker: { recentLogs: emailLogs, lastRun: emailLogs[0] ?? null },
        expiration_worker: { recentLogs: expirationLogs, lastRun: expirationLogs[0] ?? null },
      },
      emailQueue: { pending: emailJobs[0], processing: emailJobs[1], failed: emailJobs[2], sent: emailJobs[3] },
    });
  });

  // GET /api/dev/security
  app.get('/security', { preHandler: devMiddleware }, async (request, reply) => {
    const query = request.query as any;
    const page = parseInt(query.page ?? '1');
    const limit = parseInt(query.limit ?? '20');
    const since24h = new Date(Date.now() - 86400000);

    const [events, total, kpis] = await Promise.all([
      prisma.securityEvent.findMany({ orderBy: { timestamp: 'desc' }, skip: (page - 1) * limit, take: limit }),
      prisma.securityEvent.count(),
      Promise.all([
        prisma.securityEvent.count({ where: { event: 'RATE_LIMIT_HIT', timestamp: { gte: since24h } } }),
        prisma.securityEvent.count({ where: { event: 'LOGIN_FAILED', timestamp: { gte: since24h } } }),
        prisma.securityEvent.count({ where: { event: 'ORIGIN_BLOCKED', timestamp: { gte: since24h } } }),
        prisma.securityEvent.count({ where: { event: 'FORBIDDEN_ACCESS', timestamp: { gte: since24h } } }),
      ]),
    ]);

    return reply.send({
      events, total, page, limit,
      kpis: { rateLimitHits: kpis[0], loginFailed: kpis[1], originBlocked: kpis[2], forbiddenAccess: kpis[3] },
    });
  });

  // GET /api/dev/cache
  app.get('/cache', { preHandler: devMiddleware }, async (request, reply) => {
    const stats = await getRedisStats();
    return reply.send(stats);
  });

  // GET /api/dev/trusted-ips - Listar IPs conhecidos
  app.get('/trusted-ips', { preHandler: devMiddleware }, async (_request, reply) => {
    const trusted = await prisma.trustedIp.findMany({ orderBy: { addedAt: 'desc' } });
    return reply.send({ trusted });
  });

  // POST /api/dev/trusted-ips - Marcar IP como conhecido
  app.post('/trusted-ips', { preHandler: devMiddleware }, async (request, reply) => {
    const { ip, label } = request.body as { ip: string; label?: string };
    if (!ip) return reply.status(400).send({ error: 'IP obrigatório' });

    const trusted = await prisma.trustedIp.upsert({
      where: { ip },
      create: { ip, label: label ?? null },
      update: { label: label ?? undefined },
    });
    return reply.status(201).send({ trusted });
  });

  // DELETE /api/dev/trusted-ips/:ip - Remover IP da lista de conhecidos
  app.delete('/trusted-ips/:ip', { preHandler: devMiddleware }, async (request, reply) => {
    const { ip } = request.params as { ip: string };
    await prisma.trustedIp.delete({ where: { ip } }).catch(() => {});
    return reply.send({ ok: true });
  });

  // GET /api/dev/ip-bans - Listar IPs banidos
  app.get('/ip-bans', { preHandler: devMiddleware }, async (_request, reply) => {
    const bans = await prisma.ipBan.findMany({
      where: { ativo: true },
      orderBy: { banidoEm: 'desc' },
    });
    return reply.send({ bans });
  });

  // POST /api/dev/ip-bans - Banir um IP
  app.post('/ip-bans', { preHandler: devMiddleware }, async (request, reply) => {
    const { ip, motivo } = request.body as { ip: string; motivo?: string };
    if (!ip) return reply.status(400).send({ error: 'IP obrigatório' });

    const ban = await prisma.ipBan.upsert({
      where: { ip },
      create: { ip, motivo: motivo ?? null, ativo: true, banidoPorId: request.usuario?.id ?? null },
      update: { ativo: true, motivo: motivo ?? undefined, banidoEm: new Date(), expiresAt: null },
    });

    // Invalidar cache Redis
    const { redisClient } = await import('../../config/redis.js');
    if (redisClient) await redisClient.del(`ip_ban:${ip}`).catch(() => {});

    return reply.status(201).send({ ban });
  });

  // DELETE /api/dev/ip-bans/:ip - Revogar ban de um IP
  app.delete('/ip-bans/:ip', { preHandler: devMiddleware }, async (request, reply) => {
    const { ip } = request.params as { ip: string };

    await prisma.ipBan.update({
      where: { ip },
      data: { ativo: false },
    }).catch(() => {});

    // Invalidar cache Redis
    const { redisClient } = await import('../../config/redis.js');
    if (redisClient) await redisClient.del(`ip_ban:${ip}`).catch(() => {});

    return reply.send({ ok: true });
  });

  // GET /api/dev/incidents
  app.get('/incidents', { preHandler: devMiddleware }, async (request, reply) => {
    const [active, recent] = await Promise.all([
      prisma.incident.findMany({ where: { resolvedAt: null }, orderBy: { startedAt: 'desc' } }),
      prisma.incident.findMany({ orderBy: { startedAt: 'desc' }, take: 20 }),
    ]);

    const alertStatesData = getAlertStates();
    const diagnosis = getDiagnosis();

    return reply.send({ active, recent, alertStates: alertStatesData, diagnosis });
  });
}
