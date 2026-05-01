import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { adminMiddleware, colaboradorPdvMiddleware } from '../../middlewares/auth.middleware.js';

const criarColaboradorSchema = z.object({
  cpf: z.string().length(11, 'CPF deve ter 11 dígitos'),
});

const vincularEventoSchema = z.object({
  eventoId: z.string().min(1, 'Evento é obrigatório'),
});

const colaboradorInclude = {
  usuario: {
    select: { id: true, nome: true, cpf: true, email: true, cidade: true, estado: true, avatar: true },
  },
  eventos: {
    include: {
      evento: {
        select: { id: true, titulo: true, dataEvento: true, cidade: true, estado: true, status: true },
      },
    },
    orderBy: { criadoEm: 'desc' as const },
  },
  _count: { select: { inscricoes: true } },
};

export async function colaboradoresPdvRoutes(app: FastifyInstance) {

  // GET /api/colaboradores-pdv/buscar-cpf?cpf=xxx — preview de atleta antes de vincular
  app.get<{ Querystring: { cpf?: string } }>(
    '/buscar-cpf',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      const cpf = request.query.cpf?.replace(/\D/g, '');
      if (!cpf || cpf.length !== 11) {
        return reply.status(400).send({ error: 'CPF inválido', statusCode: 400 });
      }

      const usuario = await prisma.usuario.findUnique({
        where: { cpf },
        select: { id: true, nome: true, cpf: true, email: true, cidade: true, estado: true, avatar: true },
      });

      if (!usuario) {
        return reply.status(404).send({ error: 'Nenhum atleta encontrado com este CPF.', statusCode: 404 });
      }

      const jaColaborador = await prisma.colaboradorPdv.findUnique({ where: { usuarioId: usuario.id } });
      if (jaColaborador) {
        return reply.status(409).send({ error: 'Este atleta já é um colaborador PDV.', statusCode: 409 });
      }

      return { usuario };
    }
  );

  // GET /api/colaboradores-pdv/me/eventos — meus eventos autorizados
  app.get('/me/eventos', { preHandler: [colaboradorPdvMiddleware] }, async (request, reply) => {
    const colaboradorId = request.colaboradorPdv!.id;

    const vinculos = await prisma.colaboradorPdvEvento.findMany({
      where: { colaboradorId },
      include: {
        evento: {
          select: {
            id: true, titulo: true, slug: true, dataEvento: true,
            cidade: true, estado: true, status: true, cardImagemKey: true,
          },
        },
      },
      orderBy: { criadoEm: 'desc' },
    });

    // Contagem de inscrições por evento
    const counts = await prisma.inscricao.groupBy({
      by: ['eventoId'],
      where: { colaboradorPdvId: colaboradorId },
      _count: { id: true },
    });
    const countMap = Object.fromEntries(counts.map((c) => [c.eventoId, c._count.id]));

    const eventos = vinculos.map((v) => ({
      ...v.evento,
      inscricoesCount: countMap[v.eventoId] ?? 0,
    }));

    return { eventos };
  });

  // GET /api/colaboradores-pdv/me/eventos/:eventoId/inscricoes — inscrições do colaborador neste evento
  app.get<{ Params: { eventoId: string } }>(
    '/me/eventos/:eventoId/inscricoes',
    { preHandler: [colaboradorPdvMiddleware] },
    async (request, reply) => {
      const colaboradorId = request.colaboradorPdv!.id;
      const { eventoId } = request.params;

      // Verificar autorização
      const vinculo = await prisma.colaboradorPdvEvento.findUnique({
        where: { colaboradorId_eventoId: { colaboradorId, eventoId } },
      });
      if (!vinculo) {
        return reply.status(403).send({ error: 'Evento não autorizado para este colaborador.', statusCode: 403 });
      }

      const evento = await prisma.evento.findUnique({
        where: { id: eventoId },
        select: {
          id: true, titulo: true, dataEvento: true, cidade: true, estado: true,
          categorias: { select: { id: true, nome: true, distancia: true, genero: true } },
          possuiKit: true, tamanhosDisponiveis: true,
          kits: {
            where: { habilitadoParaPdv: true, ativo: true },
            include: {
              itens: {
                include: { tamanhos: { orderBy: { ordem: 'asc' } } },
                orderBy: { ordem: 'asc' },
              },
              categoriaLinks: { select: { categoriaId: true } },
            },
            orderBy: { ordem: 'asc' },
          },
        },
      });

      const inscricoes = await prisma.inscricao.findMany({
        where: { eventoId, colaboradorPdvId: colaboradorId },
        include: {
          categoria: { select: { id: true, nome: true, distancia: true, genero: true } },
        },
        orderBy: { criadoEm: 'desc' },
      });

      return { evento, inscricoes };
    }
  );

  // GET /api/colaboradores-pdv/admin/relatorio — relatório de inscrições PDV (admin)
  app.get<{ Querystring: { colaboradorId?: string; eventoId?: string } }>(
    '/admin/relatorio',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      const { colaboradorId, eventoId } = request.query;

      if (!colaboradorId) {
        return reply.status(400).send({ error: 'colaboradorId é obrigatório' });
      }

      const colaborador = await prisma.colaboradorPdv.findUnique({
        where: { id: colaboradorId },
        select: {
          id: true,
          usuario: { select: { nome: true, cpf: true, email: true } },
        },
      });

      if (!colaborador) {
        return reply.status(404).send({ error: 'Colaborador não encontrado' });
      }

      const where: any = { colaboradorPdvId: colaboradorId };
      if (eventoId) where.eventoId = eventoId;

      const inscricoes = await prisma.inscricao.findMany({
        where,
        select: {
          id: true,
          numero: true,
          nomeAtleta: true,
          cpf: true,
          status: true,
          criadoEm: true,
          evento: { select: { id: true, titulo: true } },
          categoria: { select: { nome: true } },
        },
        orderBy: { criadoEm: 'desc' },
      });

      const resumo = {
        total: inscricoes.length,
        confirmadas: inscricoes.filter((i) => i.status === 'CONFIRMADA').length,
        canceladas: inscricoes.filter((i) =>
          ['CANCELADA', 'EXPIRADA', 'REEMBOLSADA'].includes(i.status)
        ).length,
      };

      return reply.send({ colaborador, inscricoes, resumo });
    }
  );

  // GET /api/colaboradores-pdv — listar todos
  app.get('/', { preHandler: [adminMiddleware] }, async (_request, _reply) => {
    const colaboradores = await prisma.colaboradorPdv.findMany({
      include: colaboradorInclude,
      orderBy: { criadoEm: 'desc' },
    });
    return { colaboradores };
  });

  // GET /api/colaboradores-pdv/:id — buscar por id
  app.get<{ Params: { id: string } }>('/:id', { preHandler: [adminMiddleware] }, async (request, reply) => {
    const { id } = request.params;

    const colaborador = await prisma.colaboradorPdv.findUnique({
      where: { id },
      include: colaboradorInclude,
    });

    if (!colaborador) {
      return reply.status(404).send({ error: 'Colaborador não encontrado', statusCode: 404 });
    }

    // Contagem de inscrições por evento
    const inscricoesPorEvento = await prisma.inscricao.groupBy({
      by: ['eventoId'],
      where: { colaboradorPdvId: id },
      _count: { id: true },
    });

    const inscricoesPorEventoMap = Object.fromEntries(
      inscricoesPorEvento.map((r) => [r.eventoId, r._count.id])
    );

    return { colaborador, inscricoesPorEvento: inscricoesPorEventoMap };
  });

  // GET /api/colaboradores-pdv/:id/eventos/:eventoId/inscricoes — admin: inscrições deste colaborador neste evento
  app.get<{ Params: { id: string; eventoId: string } }>(
    '/:id/eventos/:eventoId/inscricoes',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      const { id, eventoId } = request.params;

      const colaborador = await prisma.colaboradorPdv.findUnique({
        where: { id },
        select: { id: true, usuario: { select: { id: true, nome: true, cpf: true, email: true } } },
      });
      if (!colaborador) {
        return reply.status(404).send({ error: 'Colaborador não encontrado', statusCode: 404 });
      }

      const evento = await prisma.evento.findUnique({
        where: { id: eventoId },
        select: { id: true, titulo: true, dataEvento: true, cidade: true, estado: true, status: true },
      });
      if (!evento) {
        return reply.status(404).send({ error: 'Evento não encontrado', statusCode: 404 });
      }

      const inscricoes = await prisma.inscricao.findMany({
        where: { eventoId, colaboradorPdvId: id },
        include: {
          categoria: { select: { id: true, nome: true, distancia: true, genero: true } },
        },
        orderBy: { criadoEm: 'desc' },
      });

      return { colaborador, evento, inscricoes };
    }
  );

  // POST /api/colaboradores-pdv — criar (vincula atleta existente via CPF)
  app.post('/', { preHandler: [adminMiddleware] }, async (request, reply) => {
    try {
      const body = criarColaboradorSchema.parse(request.body);
      const cpf = body.cpf.replace(/\D/g, '');

      const usuario = await prisma.usuario.findUnique({ where: { cpf } });
      if (!usuario) {
        return reply.status(404).send({ error: 'Nenhum atleta encontrado com este CPF.', statusCode: 404 });
      }

      const jaExiste = await prisma.colaboradorPdv.findUnique({ where: { usuarioId: usuario.id } });
      if (jaExiste) {
        return reply.status(409).send({ error: 'Este atleta já é um colaborador PDV.', statusCode: 409 });
      }

      const colaborador = await prisma.colaboradorPdv.create({
        data: { usuarioId: usuario.id },
        include: colaboradorInclude,
      });

      return reply.status(201).send({ colaborador });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({ error: 'Dados inválidos', details: error.errors, statusCode: 400 });
      }
      throw error;
    }
  });

  // DELETE /api/colaboradores-pdv/:id — deletar
  app.delete<{ Params: { id: string } }>('/:id', { preHandler: [adminMiddleware] }, async (request, reply) => {
    const { id } = request.params;
    const existe = await prisma.colaboradorPdv.findUnique({ where: { id } });
    if (!existe) {
      return reply.status(404).send({ error: 'Colaborador não encontrado', statusCode: 404 });
    }
    await prisma.colaboradorPdv.delete({ where: { id } });
    return { message: 'Colaborador removido com sucesso' };
  });

  // POST /api/colaboradores-pdv/:id/eventos — vincular evento
  app.post<{ Params: { id: string } }>('/:id/eventos', { preHandler: [adminMiddleware] }, async (request, reply) => {
    try {
      const { id } = request.params;
      const body = vincularEventoSchema.parse(request.body);

      const colaborador = await prisma.colaboradorPdv.findUnique({ where: { id } });
      if (!colaborador) {
        return reply.status(404).send({ error: 'Colaborador não encontrado', statusCode: 404 });
      }

      const evento = await prisma.evento.findUnique({ where: { id: body.eventoId } });
      if (!evento) {
        return reply.status(404).send({ error: 'Evento não encontrado', statusCode: 404 });
      }

      const vinculo = await prisma.colaboradorPdvEvento.upsert({
        where: { colaboradorId_eventoId: { colaboradorId: id, eventoId: body.eventoId } },
        update: {},
        create: { colaboradorId: id, eventoId: body.eventoId },
        include: {
          evento: {
            select: { id: true, titulo: true, dataEvento: true, cidade: true, estado: true, status: true },
          },
        },
      });

      return reply.status(201).send({ vinculo });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({ error: 'Dados inválidos', details: error.errors, statusCode: 400 });
      }
      throw error;
    }
  });

  // DELETE /api/colaboradores-pdv/:id/eventos/:eventoId — desvincular evento
  app.delete<{ Params: { id: string; eventoId: string } }>(
    '/:id/eventos/:eventoId',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      const { id, eventoId } = request.params;
      const vinculo = await prisma.colaboradorPdvEvento.findUnique({
        where: { colaboradorId_eventoId: { colaboradorId: id, eventoId } },
      });
      if (!vinculo) {
        return reply.status(404).send({ error: 'Vínculo não encontrado', statusCode: 404 });
      }
      await prisma.colaboradorPdvEvento.delete({
        where: { colaboradorId_eventoId: { colaboradorId: id, eventoId } },
      });
      return { message: 'Evento desvinculado com sucesso' };
    }
  );
}
