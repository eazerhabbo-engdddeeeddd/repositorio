import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { adminMiddleware } from '../../middlewares/auth.middleware.js';

// Schema de validação para criar/atualizar categoria
const categoriaSchema = z.object({
  nome:        z.string().min(1, 'Nome é obrigatório'),
  descricao:   z.string().optional(),
  distancia:   z.string().min(1, 'Distância é obrigatória'),
  tipo:        z.enum(['UNISSEX', 'SENIOR', 'PCD']).default('UNISSEX'),
  valor:       z.number().int().min(0, 'Valor deve ser 0 ou mais'),
  genero:      z.enum(['MASCULINO', 'FEMININO', 'MISTO']).optional().default('MISTO'),
  idadeMinima: z.number().int().min(0).optional(),
  idadeMaxima: z.number().int().positive().optional(),
  vagasTotal:  z.number().int().positive().optional(),
  ordem:       z.number().int().optional(),
  ativo:       z.boolean().optional(),
});

const atualizarCategoriaSchema = categoriaSchema.partial();

export async function categoriasRoutes(app: FastifyInstance) {
  // POST /api/eventos/:eventoId/categorias - Criar categoria
  app.post<{ Params: { eventoId: string } }>(
    '/eventos/:eventoId/categorias',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      try {
        const { eventoId } = request.params;
        const body = categoriaSchema.parse(request.body);

        // Verificar se evento existe
        const evento = await prisma.evento.findUnique({
          where: { id: eventoId },
        });

        if (!evento) {
          return reply.status(404).send({
            error: 'Evento não encontrado',
            statusCode: 404,
          });
        }

        // Verificar ordem (próxima disponível se não fornecida)
        let ordem = body.ordem;
        if (ordem === undefined) {
          const ultimaCategoria = await prisma.categoria.findFirst({
            where: { eventoId },
            orderBy: { ordem: 'desc' },
          });
          ordem = (ultimaCategoria?.ordem ?? 0) + 1;
        }

        const categoria = await prisma.categoria.create({
          data: {
            eventoId,
            nome:        body.nome,
            descricao:   body.descricao,
            distancia:   body.distancia,
            tipo:        body.tipo,
            valor:       body.valor,
            genero:      body.genero ?? 'MISTO',
            idadeMinima: body.idadeMinima,
            idadeMaxima: body.idadeMaxima,
            vagasTotal:  body.vagasTotal,
            ordem,
            ativo: body.ativo ?? true,
          },
        });

        return reply.status(201).send({
          message: 'Categoria criada com sucesso',
          categoria,
        });
      } catch (error) {
        if (error instanceof z.ZodError) {
          return reply.status(400).send({
            error: 'Dados inválidos',
            details: error.errors,
            statusCode: 400,
          });
        }
        console.error('Erro ao criar categoria:', error);
        return reply.status(500).send({
          error: 'Erro interno do servidor',
          statusCode: 500,
        });
      }
    }
  );

  // GET /api/eventos/:eventoId/categorias - Listar categorias do evento
  app.get<{ Params: { eventoId: string }; Querystring: { ativo?: string } }>(
    '/eventos/:eventoId/categorias',
    async (request, reply) => {
      try {
        const { eventoId } = request.params;
        const { ativo } = request.query;

        // Verificar se evento existe
        const evento = await prisma.evento.findUnique({
          where: { id: eventoId },
        });

        if (!evento) {
          return reply.status(404).send({
            error: 'Evento não encontrado',
            statusCode: 404,
          });
        }

        // Montar filtro
        const where: any = { eventoId };
        if (ativo !== undefined) {
          where.ativo = ativo === 'true';
        }

        const categorias = await prisma.categoria.findMany({
          where,
          orderBy: { ordem: 'asc' },
          include: {
            _count: {
              select: {
                inscricoes: true,
              },
            },
          },
        });

        // Calcular vagas disponíveis para cada categoria
        const categoriasComVagas = categorias.map((categoria) => ({
          ...categoria,
          vagasDisponiveis: categoria.vagasTotal
            ? categoria.vagasTotal - categoria.vagasOcupadas
            : null,
          esgotada: categoria.vagasTotal
            ? categoria.vagasOcupadas >= categoria.vagasTotal
            : false,
        }));

        return { categorias: categoriasComVagas };
      } catch (error) {
        console.error('Erro ao listar categorias:', error);
        return reply.status(500).send({
          error: 'Erro interno do servidor',
          statusCode: 500,
        });
      }
    }
  );

  // GET /api/categorias/:id - Buscar categoria por ID
  app.get<{ Params: { id: string } }>(
    '/categorias/:id',
    async (request, reply) => {
      try {
        const { id } = request.params;

        const categoria = await prisma.categoria.findUnique({
          where: { id },
          include: {
            evento: {
              select: {
                id: true,
                titulo: true,
                slug: true,
              },
            },
            _count: {
              select: {
                inscricoes: true,
              },
            },
          },
        });

        if (!categoria) {
          return reply.status(404).send({
            error: 'Categoria não encontrada',
            statusCode: 404,
          });
        }

        return {
          categoria: {
            ...categoria,
            vagasDisponiveis: categoria.vagasTotal
              ? categoria.vagasTotal - categoria.vagasOcupadas
              : null,
            esgotada: categoria.vagasTotal
              ? categoria.vagasOcupadas >= categoria.vagasTotal
              : false,
          },
        };
      } catch (error) {
        console.error('Erro ao buscar categoria:', error);
        return reply.status(500).send({
          error: 'Erro interno do servidor',
          statusCode: 500,
        });
      }
    }
  );

  // PUT /api/categorias/:id - Atualizar categoria
  app.put<{ Params: { id: string } }>(
    '/categorias/:id',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      try {
        const { id } = request.params;
        const body = atualizarCategoriaSchema.parse(request.body);

        // Verificar se categoria existe
        const categoriaExistente = await prisma.categoria.findUnique({
          where: { id },
        });

        if (!categoriaExistente) {
          return reply.status(404).send({
            error: 'Categoria não encontrada',
            statusCode: 404,
          });
        }

        const categoria = await prisma.categoria.update({
          where: { id },
          data: body,
        });

        return reply.send({
          message: 'Categoria atualizada com sucesso',
          categoria,
        });
      } catch (error) {
        if (error instanceof z.ZodError) {
          return reply.status(400).send({
            error: 'Dados inválidos',
            details: error.errors,
            statusCode: 400,
          });
        }
        console.error('Erro ao atualizar categoria:', error);
        return reply.status(500).send({
          error: 'Erro interno do servidor',
          statusCode: 500,
        });
      }
    }
  );

  // GET /api/eventos/:eventoId/kit-categorias — retorna links kit↔categoria do evento (admin)
  app.get<{ Params: { eventoId: string } }>(
    '/eventos/:eventoId/kit-categorias',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      const { eventoId } = request.params;
      const links = await prisma.kitCategoria.findMany({
        where: { kit: { eventoId } },
        select: { kitId: true, categoriaId: true },
      });
      const mapa: Record<string, string[]> = {};
      for (const { categoriaId, kitId } of links) {
        (mapa[categoriaId] ??= []).push(kitId);
      }
      return reply.send({ kitLinks: mapa });
    }
  );

  // PUT /api/eventos/:eventoId/kit-categorias — substitui todos os links do evento (admin)
  app.put<{ Params: { eventoId: string }; Body: { links: { categoriaId: string; kitIds: string[] }[] } }>(
    '/eventos/:eventoId/kit-categorias',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      const { eventoId } = request.params;
      const { links } = request.body;

      await prisma.$transaction(async (tx) => {
        await tx.kitCategoria.deleteMany({ where: { kit: { eventoId } } });
        const registros = links.flatMap(({ categoriaId, kitIds }) =>
          kitIds.map((kitId) => ({ kitId, categoriaId }))
        );
        if (registros.length > 0) {
          await tx.kitCategoria.createMany({ data: registros, skipDuplicates: true });
        }
      });

      return reply.send({ ok: true });
    }
  );

  // DELETE /api/categorias/:id - Deletar categoria
  app.delete<{ Params: { id: string } }>(
    '/categorias/:id',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      try {
        const { id } = request.params;

        // Verificar se categoria existe
        const categoria = await prisma.categoria.findUnique({
          where: { id },
          include: {
            _count: {
              select: {
                inscricoes: true,
              },
            },
          },
        });

        if (!categoria) {
          return reply.status(404).send({
            error: 'Categoria não encontrada',
            statusCode: 404,
          });
        }

        // Verificar se tem inscrições
        if (categoria._count.inscricoes > 0) {
          return reply.status(400).send({
            error: 'Não é possível deletar categoria com inscrições',
            statusCode: 400,
          });
        }

        await prisma.categoria.delete({
          where: { id },
        });

        return reply.send({
          message: 'Categoria deletada com sucesso',
        });
      } catch (error) {
        console.error('Erro ao deletar categoria:', error);
        return reply.status(500).send({
          error: 'Erro interno do servidor',
          statusCode: 500,
        });
      }
    }
  );
}
