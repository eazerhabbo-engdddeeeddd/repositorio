import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { adminMiddleware } from '../../middlewares/auth.middleware.js';

const tamanhoSchema = z.object({
  id: z.string().optional(),
  nome: z.string().min(1, 'Nome do tamanho obrigatório'),
  ordem: z.number().default(0),
  quantidadeTotal: z.number().int().min(0).default(0),
});

const itemEventoSchema = z.object({
  eventoId: z.string().min(1),
  nome: z.string().min(1, 'Nome obrigatório'),
  descricao: z.string().optional().nullable(),
  temTamanhos: z.boolean().default(false),
  quantidadeTotal: z.number().int().min(0).optional().nullable(),
  ordem: z.number().default(0),
  tamanhos: z.array(tamanhoSchema).default([]),
});

const atualizarSchema = itemEventoSchema.omit({ eventoId: true });

export async function itensEventoRoutes(app: FastifyInstance) {
  // Fix 1: try/catch + 404 guard for nonexistent evento
  app.get<{ Params: { eventoId: string } }>(
    '/evento/:eventoId',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      try {
        const { eventoId } = request.params;
        const evento = await prisma.evento.findUnique({ where: { id: eventoId }, select: { id: true } });
        if (!evento) return reply.status(404).send({ error: 'Evento não encontrado', statusCode: 404 });
        const itens = await prisma.itemEvento.findMany({
          where: { eventoId },
          include: { tamanhos: { orderBy: { ordem: 'asc' } } },
          orderBy: { ordem: 'asc' },
        });
        return { itens };
      } catch (error) {
        console.error('Erro ao listar itens:', error);
        return reply.status(500).send({ error: 'Erro interno do servidor', statusCode: 500 });
      }
    }
  );

  app.post('/', { preHandler: [adminMiddleware] }, async (request, reply) => {
    try {
      const data = itemEventoSchema.parse(request.body);
      const item = await prisma.itemEvento.create({
        data: {
          eventoId: data.eventoId,
          nome: data.nome,
          descricao: data.descricao ?? null,
          temTamanhos: data.temTamanhos,
          quantidadeTotal: data.temTamanhos ? null : (data.quantidadeTotal ?? null),
          ordem: data.ordem,
          tamanhos: {
            create: data.tamanhos.map((t) => ({
              nome: t.nome,
              ordem: t.ordem,
              quantidadeTotal: t.quantidadeTotal,
            })),
          },
        },
        include: { tamanhos: { orderBy: { ordem: 'asc' } } },
      });
      return reply.status(201).send({ item });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({ error: 'Dados inválidos', statusCode: 400, details: error.errors });
      }
      console.error('Erro ao criar item:', error);
      return reply.status(500).send({ error: 'Erro interno do servidor', statusCode: 500 });
    }
  });

  app.put<{ Params: { id: string } }>(
    '/:id',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      try {
        const { id } = request.params;
        const data = atualizarSchema.parse(request.body);

        // Fix 2: 404 guard for nonexistent item before transaction
        const existente = await prisma.itemEvento.findUnique({ where: { id }, select: { id: true } });
        if (!existente) return reply.status(404).send({ error: 'Item não encontrado', statusCode: 404 });

        const item = await prisma.$transaction(async (tx) => {
          await tx.itemEvento.update({
            where: { id },
            data: {
              nome: data.nome,
              descricao: data.descricao ?? null,
              temTamanhos: data.temTamanhos,
              quantidadeTotal: data.temTamanhos ? null : (data.quantidadeTotal ?? null),
              ordem: data.ordem,
            },
          });

          const existentes = await tx.tamanhoItemEvento.findMany({
            where: { itemEventoId: id },
            select: { id: true },
          });
          const existentesIds = new Set(existentes.map((t) => t.id));
          const incomingIds = new Set(
            data.tamanhos.filter((t) => t.id).map((t) => t.id!)
          );

          for (const t of existentes) {
            if (!incomingIds.has(t.id)) {
              await tx.tamanhoItemEvento.delete({ where: { id: t.id } });
            }
          }

          for (const t of data.tamanhos) {
            if (t.id && existentesIds.has(t.id)) {
              await tx.tamanhoItemEvento.update({
                where: { id: t.id },
                data: { nome: t.nome, ordem: t.ordem, quantidadeTotal: t.quantidadeTotal },
              });
            } else {
              await tx.tamanhoItemEvento.create({
                data: {
                  itemEventoId: id,
                  nome: t.nome,
                  ordem: t.ordem,
                  quantidadeTotal: t.quantidadeTotal,
                },
              });
            }
          }

          return tx.itemEvento.findUnique({
            where: { id },
            include: { tamanhos: { orderBy: { ordem: 'asc' } } },
          });
        });

        return { item };
      } catch (error) {
        if (error instanceof z.ZodError) {
          return reply.status(400).send({ error: 'Dados inválidos', statusCode: 400, details: error.errors });
        }
        console.error('Erro ao atualizar item:', error);
        return reply.status(500).send({ error: 'Erro interno do servidor', statusCode: 500 });
      }
    }
  );

  app.delete<{ Params: { id: string } }>(
    '/:id',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      try {
        await prisma.itemEvento.delete({ where: { id: request.params.id } });
        return reply.status(204).send();
      } catch (error: any) {
        // Fix 3: detect Prisma P2025 (record not found) and return 404
        if (error?.code === 'P2025') {
          return reply.status(404).send({ error: 'Item não encontrado', statusCode: 404 });
        }
        console.error('Erro ao deletar item:', error);
        return reply.status(500).send({ error: 'Erro interno do servidor', statusCode: 500 });
      }
    }
  );
}
