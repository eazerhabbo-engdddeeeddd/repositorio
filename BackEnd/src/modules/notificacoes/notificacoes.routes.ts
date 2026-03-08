import { FastifyInstance } from 'fastify';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { prisma } from '../../config/database.js';

export async function notificacoesRoutes(app: FastifyInstance) {

  // GET /api/notificacoes — lista notificações do usuário logado (mais recentes primeiro)
  app.get('/', { preHandler: authMiddleware }, async (request, reply) => {
    const usuarioId = request.usuario!.id;

    const notificacoes = await prisma.notificacao.findMany({
      where: { usuarioId },
      orderBy: { criadoEm: 'desc' },
      take: 50,
    });

    return reply.send({ notificacoes });
  });

  // GET /api/notificacoes/nao-lidas — contagem de não lidas
  app.get('/nao-lidas', { preHandler: authMiddleware }, async (request, reply) => {
    const usuarioId = request.usuario!.id;

    const total = await prisma.notificacao.count({
      where: { usuarioId, lida: false },
    });

    return reply.send({ total });
  });

  // PATCH /api/notificacoes/:id/lida — marca uma notificação como lida
  app.patch<{ Params: { id: string } }>(
    '/:id/lida',
    { preHandler: authMiddleware },
    async (request, reply) => {
      const usuarioId = request.usuario!.id;
      const { id } = request.params;

      await prisma.notificacao.updateMany({
        where: { id, usuarioId },
        data: { lida: true },
      });

      return reply.send({ ok: true });
    },
  );

  // PATCH /api/notificacoes/lida-todas — marca todas como lidas
  app.patch('/lida-todas', { preHandler: authMiddleware }, async (request, reply) => {
    const usuarioId = request.usuario!.id;

    await prisma.notificacao.updateMany({
      where: { usuarioId, lida: false },
      data: { lida: true },
    });

    return reply.send({ ok: true });
  });
}
