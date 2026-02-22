import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { adminMiddleware } from '../../middlewares/auth.middleware.js';

const colaboradorSchema = z.object({
  nome:     z.string().min(3, 'Nome deve ter pelo menos 3 caracteres'),
  cpfCnpj:  z.string().min(11, 'CPF/CNPJ inválido').max(18, 'CPF/CNPJ inválido'),
  endereco: z.string().min(5, 'Endereço deve ter pelo menos 5 caracteres'),
  cep:      z.string().min(8, 'CEP inválido').max(9, 'CEP inválido'),
  cidade:   z.string().min(2, 'Cidade inválida'),
  estado:   z.string().length(2, 'Estado deve ter 2 caracteres'),
});

const vincularEventoSchema = z.object({
  eventoId: z.string().min(1, 'Evento é obrigatório'),
  remessa:  z.number().int().min(0).default(0),
});

const atualizarVendasSchema = z.object({
  remessa:            z.number().int().min(0).optional(),
  inscricoesVendidas: z.number().int().min(0).optional(),
  valorPix:           z.number().min(0).optional(),
  valorCartao:        z.number().min(0).optional(),
  valorDinheiro:      z.number().min(0).optional(),
});

const colaboradorInclude = {
  eventos: {
    include: {
      evento: {
        select: {
          id: true,
          titulo: true,
          dataEvento: true,
          cidade: true,
          estado: true,
          status: true,
        },
      },
    },
    orderBy: { criadoEm: 'desc' as const },
  },
};

export async function colaboradoresPdvRoutes(app: FastifyInstance) {
  // GET /api/colaboradores-pdv — listar todos
  app.get('/', { preHandler: [adminMiddleware] }, async (request, reply) => {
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
    return { colaborador };
  });

  // POST /api/colaboradores-pdv — criar
  app.post('/', { preHandler: [adminMiddleware] }, async (request, reply) => {
    try {
      const body = colaboradorSchema.parse(request.body);
      const colaborador = await prisma.colaboradorPdv.create({
        data: {
          nome:     body.nome,
          cpfCnpj:  body.cpfCnpj,
          endereco: body.endereco,
          cep:      body.cep,
          cidade:   body.cidade,
          estado:   body.estado.toUpperCase(),
        },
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

  // PUT /api/colaboradores-pdv/:id — atualizar
  app.put<{ Params: { id: string } }>('/:id', { preHandler: [adminMiddleware] }, async (request, reply) => {
    try {
      const { id } = request.params;
      const body = colaboradorSchema.partial().parse(request.body);

      const existe = await prisma.colaboradorPdv.findUnique({ where: { id } });
      if (!existe) {
        return reply.status(404).send({ error: 'Colaborador não encontrado', statusCode: 404 });
      }

      const dados: Record<string, unknown> = { ...body };
      if (body.estado) dados.estado = body.estado.toUpperCase();

      const colaborador = await prisma.colaboradorPdv.update({
        where: { id },
        data: dados,
        include: colaboradorInclude,
      });
      return { colaborador };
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
        update: { remessa: body.remessa },
        create: { colaboradorId: id, eventoId: body.eventoId, remessa: body.remessa },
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

  // PATCH /api/colaboradores-pdv/:id/eventos/:eventoId — atualizar dados de venda
  app.patch<{ Params: { id: string; eventoId: string } }>('/:id/eventos/:eventoId', { preHandler: [adminMiddleware] }, async (request, reply) => {
    try {
      const { id, eventoId } = request.params;
      const body = atualizarVendasSchema.parse(request.body);

      const vinculo = await prisma.colaboradorPdvEvento.findUnique({
        where: { colaboradorId_eventoId: { colaboradorId: id, eventoId } },
      });
      if (!vinculo) {
        return reply.status(404).send({ error: 'Vínculo não encontrado', statusCode: 404 });
      }

      const atualizado = await prisma.colaboradorPdvEvento.update({
        where: { colaboradorId_eventoId: { colaboradorId: id, eventoId } },
        data: {
          ...(body.remessa            !== undefined && { remessa: body.remessa }),
          ...(body.inscricoesVendidas !== undefined && { inscricoesVendidas: body.inscricoesVendidas }),
          ...(body.valorPix           !== undefined && { valorPix: body.valorPix }),
          ...(body.valorCartao        !== undefined && { valorCartao: body.valorCartao }),
          ...(body.valorDinheiro      !== undefined && { valorDinheiro: body.valorDinheiro }),
        },
        include: {
          evento: {
            select: { id: true, titulo: true, dataEvento: true, cidade: true, estado: true, status: true },
          },
        },
      });

      return { vinculo: atualizado };
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({ error: 'Dados inválidos', details: error.errors, statusCode: 400 });
      }
      throw error;
    }
  });

  // DELETE /api/colaboradores-pdv/:id/eventos/:eventoId — desvincular evento
  app.delete<{ Params: { id: string; eventoId: string } }>('/:id/eventos/:eventoId', { preHandler: [adminMiddleware] }, async (request, reply) => {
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
  });
}
