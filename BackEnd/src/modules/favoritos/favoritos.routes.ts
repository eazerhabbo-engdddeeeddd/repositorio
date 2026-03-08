import { FastifyInstance } from 'fastify';
import { authMiddleware } from '../../middlewares/auth.middleware.js';
import { prisma } from '../../config/database.js';
import { uploadsService } from '../uploads/uploads.service.js';

export async function favoritosRoutes(app: FastifyInstance) {

  // GET /api/favoritos — lista todos os favoritos do usuário logado
  app.get('/', { preHandler: authMiddleware }, async (request, reply) => {
    const usuarioId = request.usuario!.id;

    const favoritos = await prisma.eventoFavorito.findMany({
      where: { usuarioId },
      orderBy: { criadoEm: 'desc' },
      include: {
        evento: {
          select: {
            id: true,
            titulo: true,
            slug: true,
            dataEvento: true,
            cidade: true,
            estado: true,
            localNome: true,
            cardImagemKey: true,
            status: true,
            categorias: {
              select: { distancia: true },
            },
          },
        },
      },
    });

    const favoritosComUrls = favoritos.map(f => ({
      ...f,
      evento: uploadsService.formatarEventoComUrls(f.evento),
    }));

    return reply.send({ favoritos: favoritosComUrls });
  });

  // GET /api/favoritos/:eventoId/check — verifica se o evento está favoritado
  app.get('/:eventoId/check', { preHandler: authMiddleware }, async (request, reply) => {
    const { eventoId } = request.params as { eventoId: string };
    const usuarioId = request.usuario!.id;

    const fav = await prisma.eventoFavorito.findUnique({
      where: { usuarioId_eventoId: { usuarioId, eventoId } },
    });

    return reply.send({ favoritado: !!fav });
  });

  // POST /api/favoritos/:eventoId — toggle (favorita ou desfavorita)
  app.post('/:eventoId', { preHandler: authMiddleware }, async (request, reply) => {
    const { eventoId } = request.params as { eventoId: string };
    const usuarioId = request.usuario!.id;

    const evento = await prisma.evento.findUnique({ where: { id: eventoId }, select: { id: true } });
    if (!evento) return reply.status(404).send({ error: 'Evento não encontrado' });

    const existing = await prisma.eventoFavorito.findUnique({
      where: { usuarioId_eventoId: { usuarioId, eventoId } },
    });

    if (existing) {
      await prisma.eventoFavorito.delete({ where: { id: existing.id } });
      return reply.send({ favoritado: false });
    }

    await prisma.eventoFavorito.create({ data: { usuarioId, eventoId } });
    return reply.status(201).send({ favoritado: true });
  });

  // PUT /api/favoritos/:eventoId — sempre adiciona (upsert), nunca remove
  // Usado no redirect pós-login para garantir que sempre favorita, independente do estado anterior
  app.put('/:eventoId', { preHandler: authMiddleware }, async (request, reply) => {
    const { eventoId } = request.params as { eventoId: string };
    const usuarioId = request.usuario!.id;

    const evento = await prisma.evento.findUnique({ where: { id: eventoId }, select: { id: true } });
    if (!evento) return reply.status(404).send({ error: 'Evento não encontrado' });

    await prisma.eventoFavorito.upsert({
      where: { usuarioId_eventoId: { usuarioId, eventoId } },
      create: { usuarioId, eventoId },
      update: {},
    });

    return reply.send({ favoritado: true });
  });
}
