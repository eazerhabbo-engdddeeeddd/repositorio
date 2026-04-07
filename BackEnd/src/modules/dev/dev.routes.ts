import { FastifyInstance } from 'fastify';
import { devMiddleware } from '../../middlewares/auth.middleware.js';
import { prisma } from '../../config/database.js';
import { metricsCollector } from '../../services/metrics.service.js';
import { redisClient } from '../../config/redis.js';
import { getAlertStates, getDiagnosis } from '../../services/alert.service.js';
import { getRedisStats } from '../../services/cache-stats.service.js';
import { getPaymentTimingStats } from '../../services/payment-timing.service.js';
import { getActiveUsersCount } from '../../services/active-users.service.js';
import { getAllInstancesMetrics, aggregateMetrics, INSTANCE_ID } from '../../services/instance.service.js';
import { emailRateLimiter, claudeRateLimiter, pixRateLimiter } from '../../lib/rate-limiters.js';

// Retorna lista de IPs confiáveis para excluí-los dos logs/eventos
async function getTrustedIps(): Promise<string[]> {
  const rows = await prisma.trustedIp.findMany({ select: { ip: true } });
  return rows.map(r => r.ip);
}

// Cláusula Prisma que exclui registros cujo `ip` está na lista de confiáveis ou é nulo.
function excludeTrustedIps(trustedIps: string[]) {
  if (trustedIps.length === 0) return { ip: { not: null } };
  return {
    ip: { notIn: trustedIps, not: null },
  };
}

export async function devRoutes(app: FastifyInstance) {

  // GET /api/dev/health - Probes de todos os serviços
  app.get('/health', { preHandler: devMiddleware }, async (request, reply) => {
    const results: Record<string, { status: string; latencyMs?: number; detail?: string }> = {};

    // Backend
    results.backend = { status: 'ok', detail: process.env.npm_package_version ?? '1.0.0' };

    // PostgreSQL — testa conexão (usa $primary se replica configurada, senão direto)
    try {
      const start = Date.now();
      const db = typeof (prisma as any).$primary === 'function' ? (prisma as any).$primary() : prisma;
      await db.$queryRaw`SELECT 1`;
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

  // GET /api/dev/dashboard - KPIs + semáforo + active users + multi-instance
  app.get('/dashboard', { preHandler: devMiddleware }, async (request, reply) => {
    const trustedIps = await getTrustedIps();
    const since24h = new Date(Date.now() - 86400000);

    const [totalInscricoes, totalEventos, totalPagamentos, errorCount, slowCount, activeUsers, instances, httpTrending] = await Promise.all([
      prisma.inscricao.count(),
      prisma.evento.count({ where: { status: 'INSCRICOES_ABERTAS' } }),
      prisma.pagamento.count({ where: { status: 'APROVADO' } }),
      prisma.errorLog.count({ where: { timestamp: { gte: since24h } } }),
      prisma.slowRequestLog.count({ where: { timestamp: { gte: since24h }, ...excludeTrustedIps(trustedIps) } }),
      getActiveUsersCount(),
      getAllInstancesMetrics(),
      // HTTP 4xx/5xx trending (últimas 24h)
      prisma.errorLog.groupBy({
        by: ['statusCode'],
        where: { timestamp: { gte: since24h } },
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 10,
      }),
    ]);

    // Métricas agregadas de todas as instâncias
    const aggregated = aggregateMetrics(instances);

    // Semáforo baseado nas métricas agregadas
    let semaforo = 'SAUDAVEL';
    if (aggregated) {
      if (aggregated.errorRate > 0.1) semaforo = 'CRITICO';
      else if (aggregated.errorRate > 0.05 || aggregated.p95 > 1000) semaforo = 'ATENCAO';
    }

    return reply.send({
      semaforo,
      metrics: aggregated,
      kpis: { totalInscricoes, eventosAtivos: totalEventos, pagamentosAprovados: totalPagamentos, erros24h: errorCount, slow24h: slowCount },
      activeUsers,
      instances: instances.map(i => ({
        instanceId: i.instanceId,
        uptime: i.uptime,
        startedAt: i.startedAt,
        metrics: i.metrics,
      })),
      currentInstance: INSTANCE_ID,
      httpTrending: httpTrending.map(h => ({ statusCode: h.statusCode, count: h._count.id })),
      timestamp: new Date().toISOString(),
    });
  });

  // GET /api/dev/performance - Métricas RED
  app.get('/performance', { preHandler: devMiddleware }, async (request, reply) => {
    const summary5m = metricsCollector.getSummary(5);
    const summary60m = metricsCollector.getSummary(60);
    const history = metricsCollector.getHistory();
    const trustedIps = await getTrustedIps();

    const topSlow = await prisma.slowRequestLog.groupBy({
      by: ['route'],
      where: { timestamp: { gte: new Date(Date.now() - 86400000) }, ...excludeTrustedIps(trustedIps) },
      _avg: { durationMs: true },
      _max: { durationMs: true },
      _count: { id: true },
      orderBy: { _avg: { durationMs: 'desc' } },
      take: 10,
    });

    const recentSlow = await prisma.slowRequestLog.findMany({
      where: { timestamp: { gte: new Date(Date.now() - 3600000) }, ...excludeTrustedIps(trustedIps) },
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

    // Card rejection breakdown por gatewayStatus
    const recusadosPorMotivo = await prisma.pagamento.groupBy({
      by: ['gatewayStatus'],
      where: { status: 'RECUSADO', metodoPagamento: 'CARTAO_CREDITO', criadoEm: { gte: since24h } },
      _count: { id: true },
      orderBy: { _count: { id: 'desc' } },
    });

    // Métodos de pagamento breakdown
    const metodoBreakdown = await prisma.pagamento.groupBy({
      by: ['metodoPagamento'],
      where: { criadoEm: { gte: since24h } },
      _count: { id: true },
    });

    const timing = await getPaymentTimingStats();

    return reply.send({
      kpis: { criados, aprovados, recusados, reembolsados },
      inconsistencias: { aprovadoSemConfirmacao, confirmadaSemAprovado },
      recentes,
      timing,
      cardRejections: recusadosPorMotivo.map(r => ({ motivo: r.gatewayStatus ?? 'unknown', count: r._count.id })),
      metodoBreakdown: metodoBreakdown.map(m => ({ metodo: m.metodoPagamento, count: m._count.id })),
    });
  });

  // GET /api/dev/webhooks
  app.get('/webhooks', { preHandler: devMiddleware }, async (request, reply) => {
    const query = request.query as any;
    const page = parseInt(query.page ?? '1');
    const limit = parseInt(query.limit ?? '20');
    const since24h = new Date(Date.now() - 86400000);

    const [logs, total, kpis, duplicados24h] = await Promise.all([
      prisma.webhookLog.findMany({ orderBy: { timestamp: 'desc' }, skip: (page - 1) * limit, take: limit }),
      prisma.webhookLog.count(),
      Promise.all([
        prisma.webhookLog.count({ where: { timestamp: { gte: since24h } } }),
        prisma.webhookLog.count({ where: { result: 'processed', timestamp: { gte: since24h } } }),
        prisma.webhookLog.count({ where: { result: 'ignored', timestamp: { gte: since24h } } }),
        prisma.webhookLog.count({ where: { result: 'error', timestamp: { gte: since24h } } }),
      ]),
      prisma.webhookLog.count({ where: { isDuplicate: true, timestamp: { gte: since24h } } }),
    ]);

    const total24h = kpis[0];
    const dedupRate = total24h > 0 ? (duplicados24h / total24h * 100).toFixed(1) : '0.0';

    return reply.send({
      logs, total, page, limit,
      kpis: { total24h, processados: kpis[1], ignorados: kpis[2], erros: kpis[3], duplicados: duplicados24h, dedupRate },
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

  // GET /api/dev/queues — Status ao vivo das filas rate-limited
  app.get('/queues', { preHandler: devMiddleware }, async (request, reply) => {
    const [
      emailPending, emailProcessing, emailFailed, emailSent,
      emailRecentFailed, emailRecentSent,
      pixPendente, pixProcessando, pixAprovada, pixFalha,
      pixRecent, pixRecentFailed,
    ] = await Promise.all([
      // Email counts
      prisma.emailJob.count({ where: { status: 'PENDING' } }),
      prisma.emailJob.count({ where: { status: 'PROCESSING' } }),
      prisma.emailJob.count({ where: { status: 'FAILED' } }),
      prisma.emailJob.count({ where: { status: 'SENT' } }),
      // Email recent failed (com erro)
      prisma.emailJob.findMany({
        where: { status: 'FAILED' },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: { id: true, type: true, to: true, lastError: true, attempts: true, createdAt: true, scheduledAt: true },
      }),
      // Email recent sent
      prisma.emailJob.findMany({
        where: { status: 'SENT' },
        orderBy: { sentAt: 'desc' },
        take: 10,
        select: { id: true, type: true, to: true, sentAt: true, providerId: true },
      }),
      // PIX transfer counts
      prisma.transferencia.count({ where: { status: 'PENDENTE' } }),
      prisma.transferencia.count({ where: { status: 'PROCESSANDO' } }),
      prisma.transferencia.count({ where: { status: 'APROVADA' } }),
      prisma.transferencia.count({ where: { status: 'FALHA' } }),
      // PIX recent transfers (todos status, últimos 15)
      prisma.transferencia.findMany({
        orderBy: { criadoEm: 'desc' },
        take: 15,
        select: {
          id: true, status: true, valorCentavos: true, erro: true,
          gatewayTransfId: true, gatewayStatus: true, tentativas: true,
          criadoEm: true, executadoEm: true, confirmadoEm: true,
          despesa: {
            select: {
              descricao: true,
              fornecedor: { select: { nome: true } },
            },
          },
        },
      }),
      // PIX recent failed
      prisma.transferencia.findMany({
        where: { status: { in: ['FALHA', 'REJEITADA'] } },
        orderBy: { criadoEm: 'desc' },
        take: 10,
        select: {
          id: true, status: true, valorCentavos: true, erro: true, tentativas: true, criadoEm: true,
          despesa: { select: { descricao: true, fornecedor: { select: { nome: true } } } },
        },
      }),
    ]);

    // Contagens de NotificacaoJob
    const [
      notifPending,
      notifProcessing,
      notifDone,
      notifFailed,
      notifRecentFailed,
    ] = await Promise.all([
      prisma.notificacaoJob.count({ where: { status: 'PENDING' } }),
      prisma.notificacaoJob.count({ where: { status: 'PROCESSING' } }),
      prisma.notificacaoJob.count({ where: { status: 'DONE' } }),
      prisma.notificacaoJob.count({ where: { status: 'FAILED' } }),
      prisma.notificacaoJob.findMany({
        where: { status: 'FAILED' },
        orderBy: { createdAt: 'desc' },
        take: 10,
        select: { id: true, tipo: true, usuarioId: true, attempts: true, lastError: true, createdAt: true },
      }),
    ]);

    return reply.send({
      email: {
        counts: { pending: emailPending, processing: emailProcessing, failed: emailFailed, sent: emailSent },
        recentFailed: emailRecentFailed,
        recentSent: emailRecentSent,
        rateLimiter: { configuredRate: emailRateLimiter.configuredRate, availableTokens: emailRateLimiter.availableTokens },
      },
      pix: {
        counts: { pendente: pixPendente, processando: pixProcessando, aprovada: pixAprovada, falha: pixFalha },
        recentTransfers: pixRecent,
        recentFailed: pixRecentFailed,
        rateLimiter: { configuredRate: pixRateLimiter.configuredRate, availableTokens: pixRateLimiter.availableTokens },
      },
      claude: {
        rateLimiter: { configuredRate: claudeRateLimiter.configuredRate, availableTokens: claudeRateLimiter.availableTokens },
      },
      notificacoes: {
        pending: notifPending,
        processing: notifProcessing,
        done: notifDone,
        failed: notifFailed,
        recentFailed: notifRecentFailed,
      },
    });
  });

  // GET /api/dev/security
  app.get('/security', { preHandler: devMiddleware }, async (request, reply) => {
    const query = request.query as any;
    const page = parseInt(query.page ?? '1');
    const limit = parseInt(query.limit ?? '20');
    const since24h = new Date(Date.now() - 86400000);
    const trustedIps = await getTrustedIps();
    const excludeFilter = excludeTrustedIps(trustedIps);

    const [events, total, kpis] = await Promise.all([
      prisma.securityEvent.findMany({ where: { ...excludeFilter }, orderBy: { timestamp: 'desc' }, skip: (page - 1) * limit, take: limit }),
      prisma.securityEvent.count({ where: { ...excludeFilter } }),
      Promise.all([
        prisma.securityEvent.count({ where: { event: 'RATE_LIMIT_HIT', timestamp: { gte: since24h }, ...excludeFilter } }),
        prisma.securityEvent.count({ where: { event: 'LOGIN_FAILED', timestamp: { gte: since24h }, ...excludeFilter } }),
        prisma.securityEvent.count({ where: { event: 'ORIGIN_BLOCKED', timestamp: { gte: since24h }, ...excludeFilter } }),
        prisma.securityEvent.count({ where: { event: 'FORBIDDEN_ACCESS', timestamp: { gte: since24h }, ...excludeFilter } }),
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

  // GET /api/dev/financeiro - Relatório financeiro com % do DEV
  app.get('/financeiro', { preHandler: devMiddleware }, async (request, reply) => {
    const query = request.query as any;
    const inicio = query.inicio ? new Date(query.inicio) : new Date(Date.now() - 30 * 86400_000);
    const fim = query.fim ? new Date(query.fim + 'T23:59:59') : new Date();
    const eventoId = query.eventoId as string | undefined;

    const DEV_PERCENTUAL = 0.04;

    const where: any = {
      status: 'APROVADO',
      pagamentoEm: { gte: inicio, lte: fim },
      ...(eventoId ? { inscricao: { eventoId } } : {}),
    };

    // Total geral
    const totalAgg = await prisma.pagamento.aggregate({
      where,
      _sum: { valor: true },
      _count: { id: true },
    });

    const totalFaturado = Number(totalAgg._sum.valor ?? 0);
    const totalInscricoes = totalAgg._count.id;
    const valorDev = totalFaturado * DEV_PERCENTUAL;
    const valorLiquido = totalFaturado - valorDev;

    // Breakdown por evento
    const pagamentosPorEvento = await prisma.pagamento.findMany({
      where,
      select: {
        valor: true,
        inscricao: { select: { evento: { select: { id: true, titulo: true } } } },
      },
    });

    const eventoMap = new Map<string, { id: string; titulo: string; faturado: number; inscricoes: number }>();
    for (const p of pagamentosPorEvento) {
      if (!p.inscricao) continue;
      const ev = p.inscricao.evento;
      if (!eventoMap.has(ev.id)) eventoMap.set(ev.id, { id: ev.id, titulo: ev.titulo, faturado: 0, inscricoes: 0 });
      const entry = eventoMap.get(ev.id)!;
      entry.faturado += Number(p.valor);
      entry.inscricoes += 1;
    }

    const eventos = Array.from(eventoMap.values())
      .sort((a, b) => b.faturado - a.faturado)
      .map((e) => ({
        ...e,
        valorDev: e.faturado * DEV_PERCENTUAL,
        valorLiquido: e.faturado * (1 - DEV_PERCENTUAL),
      }));

    // Lista de todos os eventos com pagamentos aprovados (para o filtro)
    const todosEventos = await prisma.evento.findMany({
      where: { inscricoes: { some: { pagamentos: { some: { status: 'APROVADO' } } } } },
      select: { id: true, titulo: true },
      orderBy: { titulo: 'asc' },
    });

    return reply.send({
      periodo: { inicio: inicio.toISOString(), fim: fim.toISOString() },
      percentualDev: DEV_PERCENTUAL,
      resumo: { totalFaturado, totalInscricoes, valorDev, valorLiquido },
      eventos,
      todosEventos,
    });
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

  // POST /api/dev/testes - Salvar resultado de teste k6
  app.post('/testes', { preHandler: devMiddleware }, async (request, reply) => {
    const { summary, label, scenario, baseUrl } = request.body as {
      summary: Record<string, any>;
      label?: string;
      scenario?: string;
      baseUrl?: string;
    };

    if (!summary || typeof summary !== 'object') {
      return reply.status(400).send({ error: 'summary é obrigatório' });
    }

    if (!redisClient) {
      return reply.status(503).send({ error: 'Redis indisponível — não é possível salvar testes sem Redis' });
    }

    const entry = JSON.stringify({
      id: Date.now().toString(),
      savedAt: new Date().toISOString(),
      label: label ?? null,
      scenario: scenario ?? null,
      baseUrl: baseUrl ?? null,
      summary,
    });

    const KEY = 'cp:test_runs';
    await redisClient.lpush(KEY, entry);
    await redisClient.ltrim(KEY, 0, 19); // mantém no máximo 20 runs

    return reply.status(201).send({ ok: true });
  });

  // GET /api/dev/testes - Listar resultados de testes k6
  app.get('/testes', { preHandler: devMiddleware }, async (_request, reply) => {
    if (!redisClient) {
      return reply.send({ runs: [] });
    }

    const KEY = 'cp:test_runs';
    const raw = await redisClient.lrange(KEY, 0, -1);
    const runs = raw.map(r => {
      try { return JSON.parse(r); } catch { return null; }
    }).filter(Boolean);

    return reply.send({ runs });
  });

  // DELETE /api/dev/testes/:id - Apagar um resultado de teste
  app.delete('/testes/:id', { preHandler: devMiddleware }, async (request, reply) => {
    if (!redisClient) return reply.status(503).send({ error: 'Redis indisponível' });

    const { id } = request.params as { id: string };
    const KEY = 'cp:test_runs';
    const raw = await redisClient.lrange(KEY, 0, -1);

    for (const item of raw) {
      try {
        const parsed = JSON.parse(item);
        if (parsed.id === id) {
          await redisClient.lrem(KEY, 1, item);
          return reply.send({ ok: true });
        }
      } catch {}
    }

    return reply.status(404).send({ error: 'Não encontrado' });
  });
}
