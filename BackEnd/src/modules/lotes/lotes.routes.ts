import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { adminMiddleware } from '../../middlewares/auth.middleware.js';

// Schema de validação para criar/atualizar lote
const loteSchema = z.object({
  nome: z.string().min(1, 'Nome é obrigatório'),
  descricao: z.string().optional(),
  valor: z.number().int().positive('Valor deve ser positivo (em centavos)'),
  valorPcd: z.number().int().positive().optional(),
  valorIdoso: z.number().int().positive().optional(),
  quantidadeTotal: z.number().int().positive().optional(),
  dataInicio: z.string().transform((str) => new Date(str)),
  dataFim: z.string().transform((str) => new Date(str)),
  status: z.enum(['ATIVO', 'ESGOTADO', 'EXPIRADO', 'INATIVO']).optional(),
  ordem: z.number().int().optional(),
});

const atualizarLoteSchema = loteSchema.partial();

export async function lotesRoutes(app: FastifyInstance) {
  // POST /api/eventos/:eventoId/lotes - Criar lote
  app.post<{ Params: { eventoId: string } }>(
    '/eventos/:eventoId/lotes',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      try {
        const { eventoId } = request.params;
        const body = loteSchema.parse(request.body);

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
          const ultimoLote = await prisma.lote.findFirst({
            where: { eventoId },
            orderBy: { ordem: 'desc' },
          });
          ordem = (ultimoLote?.ordem ?? 0) + 1;
        }

        const lote = await prisma.lote.create({
          data: {
            eventoId,
            nome: body.nome,
            descricao: body.descricao,
            valor: body.valor,
            valorPcd: body.valorPcd,
            valorIdoso: body.valorIdoso,
            quantidadeTotal: body.quantidadeTotal,
            dataInicio: body.dataInicio,
            dataFim: body.dataFim,
            status: body.status || 'ATIVO',
            ordem,
          },
        });

        return reply.status(201).send({
          message: 'Lote criado com sucesso',
          lote,
        });
      } catch (error) {
        if (error instanceof z.ZodError) {
          return reply.status(400).send({
            error: 'Dados inválidos',
            details: error.errors,
            statusCode: 400,
          });
        }
        console.error('Erro ao criar lote:', error);
        return reply.status(500).send({
          error: 'Erro interno do servidor',
          statusCode: 500,
        });
      }
    }
  );

  // GET /api/eventos/:eventoId/lotes - Listar lotes do evento
  app.get<{ Params: { eventoId: string } }>(
    '/eventos/:eventoId/lotes',
    async (request, reply) => {
      try {
        const { eventoId } = request.params;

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

        const lotes = await prisma.lote.findMany({
          where: { eventoId },
          orderBy: { ordem: 'asc' },
          include: {
            _count: {
              select: {
                inscricoes: true,
              },
            },
          },
        });

        // Calcular vagas disponíveis para cada lote
        const lotesComVagas = lotes.map((lote) => ({
          ...lote,
          vagasDisponiveis: lote.quantidadeTotal
            ? lote.quantidadeTotal - lote.quantidadeVendida
            : null,
          esgotado: lote.quantidadeTotal
            ? lote.quantidadeVendida >= lote.quantidadeTotal
            : false,
        }));

        return { lotes: lotesComVagas };
      } catch (error) {
        console.error('Erro ao listar lotes:', error);
        return reply.status(500).send({
          error: 'Erro interno do servidor',
          statusCode: 500,
        });
      }
    }
  );

  // GET /api/eventos/:eventoId/lotes/ativo - Buscar lote ativo atual
  app.get<{ Params: { eventoId: string } }>(
    '/eventos/:eventoId/lotes/ativo',
    async (request, reply) => {
      try {
        const { eventoId } = request.params;
        const agora = new Date();

        // Buscar lote ativo dentro do período
        const lote = await prisma.lote.findFirst({
          where: {
            eventoId,
            status: 'ATIVO',
            dataInicio: { lte: agora },
            dataFim: { gte: agora },
          },
          orderBy: { ordem: 'asc' },
        });

        if (!lote) {
          return reply.status(404).send({
            error: 'Nenhum lote ativo no momento',
            statusCode: 404,
          });
        }

        // Verificar se ainda tem vagas
        const esgotado = lote.quantidadeTotal
          ? lote.quantidadeVendida >= lote.quantidadeTotal
          : false;

        return {
          lote: {
            ...lote,
            vagasDisponiveis: lote.quantidadeTotal
              ? lote.quantidadeTotal - lote.quantidadeVendida
              : null,
            esgotado,
          },
        };
      } catch (error) {
        console.error('Erro ao buscar lote ativo:', error);
        return reply.status(500).send({
          error: 'Erro interno do servidor',
          statusCode: 500,
        });
      }
    }
  );

  // PUT /api/lotes/:id - Atualizar lote
  app.put<{ Params: { id: string } }>(
    '/lotes/:id',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      try {
        const { id } = request.params;
        const body = atualizarLoteSchema.parse(request.body);

        // Verificar se lote existe
        const loteExistente = await prisma.lote.findUnique({
          where: { id },
        });

        if (!loteExistente) {
          return reply.status(404).send({
            error: 'Lote não encontrado',
            statusCode: 404,
          });
        }

        const lote = await prisma.lote.update({
          where: { id },
          data: body,
        });

        return reply.send({
          message: 'Lote atualizado com sucesso',
          lote,
        });
      } catch (error) {
        if (error instanceof z.ZodError) {
          return reply.status(400).send({
            error: 'Dados inválidos',
            details: error.errors,
            statusCode: 400,
          });
        }
        console.error('Erro ao atualizar lote:', error);
        return reply.status(500).send({
          error: 'Erro interno do servidor',
          statusCode: 500,
        });
      }
    }
  );

  // DELETE /api/lotes/:id - Deletar lote
  app.delete<{ Params: { id: string } }>(
    '/lotes/:id',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      try {
        const { id } = request.params;

        // Verificar se lote existe
        const lote = await prisma.lote.findUnique({
          where: { id },
          include: {
            _count: {
              select: {
                inscricoes: true,
              },
            },
          },
        });

        if (!lote) {
          return reply.status(404).send({
            error: 'Lote não encontrado',
            statusCode: 404,
          });
        }

        // Verificar se tem inscrições
        if (lote._count.inscricoes > 0) {
          return reply.status(400).send({
            error: 'Não é possível deletar lote com inscrições',
            statusCode: 400,
          });
        }

        await prisma.lote.delete({
          where: { id },
        });

        return reply.send({
          message: 'Lote deletado com sucesso',
        });
      } catch (error) {
        console.error('Erro ao deletar lote:', error);
        return reply.status(500).send({
          error: 'Erro interno do servidor',
          statusCode: 500,
        });
      }
    }
  );
}
