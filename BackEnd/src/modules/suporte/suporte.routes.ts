import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { authMiddleware, adminMiddleware } from '../../middlewares/auth.middleware.js';

export async function suporteRoutes(app: FastifyInstance) {

  // POST /api/suporte — atleta cria ticket
  app.post<{ Body: { eventoId: string; titulo: string; mensagem: string } }>(
    '/',
    { preHandler: authMiddleware },
    async (request, reply) => {
      const schema = z.object({
        eventoId: z.string().min(1),
        titulo: z.string().min(3).max(200),
        mensagem: z.string().min(10).max(5000),
      });

      const parsed = schema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Dados inválidos', details: parsed.error.flatten() });
      }

      const { eventoId, titulo, mensagem } = parsed.data;
      const usuarioId = request.usuario!.id;

      const evento = await prisma.evento.findUnique({ where: { id: eventoId }, select: { id: true } });
      if (!evento) {
        return reply.status(404).send({ error: 'Evento não encontrado' });
      }

      const ticket = await prisma.solicitacaoSuporte.create({
        data: { usuarioId, eventoId, titulo, mensagem },
        select: { id: true, titulo: true, status: true, criadoEm: true },
      });

      return reply.status(201).send(ticket);
    }
  );

  // GET /api/suporte/minhas — atleta lista seus tickets
  app.get('/minhas', { preHandler: authMiddleware }, async (request, reply) => {
    const usuarioId = request.usuario!.id;

    const tickets = await prisma.solicitacaoSuporte.findMany({
      where: { usuarioId },
      orderBy: { criadoEm: 'desc' },
      select: {
        id: true,
        titulo: true,
        mensagem: true,
        status: true,
        resposta: true,
        respondidoEm: true,
        reaberturaMensagem: true,
        reaberturaEm: true,
        criadoEm: true,
        evento: { select: { id: true, titulo: true } },
      },
    });

    return tickets;
  });

  // GET /api/suporte/admin/evento/:eventoId — admin lista tickets do evento
  app.get<{ Params: { eventoId: string }; Querystring: { status?: string } }>(
    '/admin/evento/:eventoId',
    { preHandler: adminMiddleware },
    async (request, reply) => {
      const { eventoId } = request.params;
      const statusFiltro = request.query.status;

      const tickets = await prisma.solicitacaoSuporte.findMany({
        where: {
          eventoId,
          ...(statusFiltro ? { status: statusFiltro as 'ABERTA' | 'FINALIZADA' } : {}),
        },
        orderBy: { criadoEm: 'desc' },
        select: {
          id: true,
          titulo: true,
          mensagem: true,
          status: true,
          resposta: true,
          respondidoEm: true,
          reaberturaMensagem: true,
          reaberturaEm: true,
          criadoEm: true,
          usuario: {
            select: { id: true, nome: true, email: true, telefone: true, cpf: true },
          },
        },
      });

      return tickets;
    }
  );

  // PATCH /api/suporte/:id/responder — admin responde ticket
  app.patch<{ Params: { id: string }; Body: { resposta: string } }>(
    '/:id/responder',
    { preHandler: adminMiddleware },
    async (request, reply) => {
      const { id } = request.params;
      const schema = z.object({ resposta: z.string().min(1).max(5000) });

      const parsed = schema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Resposta inválida' });
      }

      const ticket = await prisma.solicitacaoSuporte.findUnique({ where: { id } });
      if (!ticket) return reply.status(404).send({ error: 'Ticket não encontrado' });

      const updated = await prisma.solicitacaoSuporte.update({
        where: { id },
        data: { resposta: parsed.data.resposta, respondidoEm: new Date() },
        select: { id: true, resposta: true, respondidoEm: true, status: true },
      });

      return updated;
    }
  );

  // PATCH /api/suporte/:id/finalizar — admin finaliza ticket
  app.patch<{ Params: { id: string } }>(
    '/:id/finalizar',
    { preHandler: adminMiddleware },
    async (request, reply) => {
      const { id } = request.params;

      const ticket = await prisma.solicitacaoSuporte.findUnique({ where: { id } });
      if (!ticket) return reply.status(404).send({ error: 'Ticket não encontrado' });

      const updated = await prisma.solicitacaoSuporte.update({
        where: { id },
        data: { status: 'FINALIZADA' },
        select: { id: true, status: true },
      });

      return updated;
    }
  );

  // PATCH /api/suporte/:id/reabrir — atleta reabre ticket finalizado com nova mensagem
  app.patch<{ Params: { id: string }; Body: { mensagem: string } }>(
    '/:id/reabrir',
    { preHandler: authMiddleware },
    async (request, reply) => {
      const { id } = request.params;
      const usuarioId = request.usuario!.id;

      const schema = z.object({ mensagem: z.string().min(10).max(5000) });
      const parsed = schema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Mensagem inválida' });
      }

      const ticket = await prisma.solicitacaoSuporte.findUnique({ where: { id } });
      if (!ticket) return reply.status(404).send({ error: 'Ticket não encontrado' });
      if (ticket.usuarioId !== usuarioId) return reply.status(403).send({ error: 'Sem permissão' });
      if (ticket.status === 'ENCERRADA') return reply.status(400).send({ error: 'Assunto encerrado pelo organizador' });
      if (ticket.status !== 'FINALIZADA') return reply.status(400).send({ error: 'Ticket não está finalizado' });

      const updated = await prisma.solicitacaoSuporte.update({
        where: { id },
        data: {
          status: 'ABERTA',
          reaberturaMensagem: parsed.data.mensagem,
          reaberturaEm: new Date(),
        },
        select: { id: true, status: true, reaberturaMensagem: true, reaberturaEm: true },
      });

      return updated;
    }
  );

  // PATCH /api/suporte/:id/encerrar — admin encerra definitivamente o ticket
  app.patch<{ Params: { id: string } }>(
    '/:id/encerrar',
    { preHandler: adminMiddleware },
    async (request, reply) => {
      const { id } = request.params;

      const ticket = await prisma.solicitacaoSuporte.findUnique({ where: { id } });
      if (!ticket) return reply.status(404).send({ error: 'Ticket não encontrado' });

      const updated = await prisma.solicitacaoSuporte.update({
        where: { id },
        data: { status: 'ENCERRADA' },
        select: { id: true, status: true },
      });

      return updated;
    }
  );
}
