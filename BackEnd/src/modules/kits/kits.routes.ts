import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { adminMiddleware } from '../../middlewares/auth.middleware.js';

// ============================================
// SCHEMAS DE VALIDAÇÃO
// ============================================

const tamanhoSchema = z.object({
  id: z.string().optional(),
  nome: z.string().min(1, 'Nome do tamanho é obrigatório'),
  ordem: z.number().default(0),
});

const itemKitSchema = z.object({
  id: z.string().optional(),
  nome: z.string().min(1, 'Nome do item é obrigatório'),
  descricao: z.string().optional().nullable(),
  temTamanhos: z.boolean().default(false),
  preco: z.number().int().min(0).optional().nullable(),
  quantidade: z.number().int().min(0).optional().nullable(),
  tamanhos: z.array(tamanhoSchema).default([]),
  ordem: z.number().default(0),
});

const kitSchema = z.object({
  id: z.string().optional(),
  nome: z.string().min(3, 'Nome do kit deve ter pelo menos 3 caracteres'),
  descricao: z.string().optional().nullable(),
  quantidade: z.number().int().positive().optional().nullable(),
  itens: z.array(itemKitSchema).min(1, 'Kit deve ter pelo menos 1 item'),
  ordem: z.number().default(0),
});

const criarKitSchema = z.object({
  eventoId: z.string().min(1, 'ID do evento é obrigatório'),
  kit: kitSchema,
});

const atualizarKitSchema = z.object({
  kit: kitSchema,
});

// ============================================
// ROTAS
// ============================================

export async function kitsRoutes(app: FastifyInstance) {
  // POST /api/kits - Criar kit completo
  app.post('/', { preHandler: [adminMiddleware] }, async (request, reply) => {
    try {
      const data = criarKitSchema.parse(request.body);

      // Verificar se evento existe
      const evento = await prisma.evento.findUnique({
        where: { id: data.eventoId },
      });

      if (!evento) {
        return reply.status(404).send({
          error: 'Evento não encontrado',
          statusCode: 404,
        });
      }

      // Criar kit com itens e tamanhos em uma transação
      const kit = await prisma.kit.create({
        data: {
          eventoId: data.eventoId,
          nome: data.kit.nome,
          descricao: data.kit.descricao,
          quantidade: data.kit.quantidade ?? null,
          ordem: data.kit.ordem,
          itens: {
            create: data.kit.itens.map((item) => ({
              nome: item.nome,
              descricao: item.descricao,
              temTamanhos: item.temTamanhos,
              preco: item.preco ?? null,
              quantidade: item.quantidade ?? null,
              ordem: item.ordem,
              tamanhos: {
                create: item.tamanhos.map((tamanho) => ({
                  nome: tamanho.nome,
                  ordem: tamanho.ordem,
                })),
              },
            })),
          },
        },
        include: {
          itens: {
            include: {
              tamanhos: {
                orderBy: { ordem: 'asc' },
              },
            },
            orderBy: { ordem: 'asc' },
          },
        },
      });

      return reply.status(201).send({
        message: 'Kit criado com sucesso',
        kit,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({
          error: 'Dados inválidos',
          details: error.errors,
          statusCode: 400,
        });
      }
      console.error('Erro ao criar kit:', error);
      return reply.status(500).send({
        error: 'Erro interno do servidor',
        statusCode: 500,
      });
    }
  });

  // GET /api/kits/evento/:eventoId - Listar kits de um evento
  app.get<{ Params: { eventoId: string } }>(
    '/evento/:eventoId',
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

        const kits = await prisma.kit.findMany({
          where: {
            eventoId,
            ativo: true,
          },
          include: {
            itens: {
              include: {
                tamanhos: {
                  orderBy: { ordem: 'asc' },
                },
              },
              orderBy: { ordem: 'asc' },
            },
          },
          orderBy: { ordem: 'asc' },
        });

        return { kits };
      } catch (error) {
        console.error('Erro ao listar kits:', error);
        return reply.status(500).send({
          error: 'Erro interno do servidor',
          statusCode: 500,
        });
      }
    }
  );

  // GET /api/kits/:id - Buscar kit por ID
  app.get<{ Params: { id: string } }>('/:id', async (request, reply) => {
    try {
      const { id } = request.params;

      const kit = await prisma.kit.findUnique({
        where: { id },
        include: {
          itens: {
            include: {
              tamanhos: {
                orderBy: { ordem: 'asc' },
              },
            },
            orderBy: { ordem: 'asc' },
          },
        },
      });

      if (!kit) {
        return reply.status(404).send({
          error: 'Kit não encontrado',
          statusCode: 404,
        });
      }

      return { kit };
    } catch (error) {
      console.error('Erro ao buscar kit:', error);
      return reply.status(500).send({
        error: 'Erro interno do servidor',
        statusCode: 500,
      });
    }
  });

  // PUT /api/kits/:id - Atualizar kit completo
  app.put<{ Params: { id: string } }>(
    '/:id',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      try {
        const { id } = request.params;
        const data = atualizarKitSchema.parse(request.body);

        // Verificar se kit existe
        const kitExistente = await prisma.kit.findUnique({
          where: { id },
        });

        if (!kitExistente) {
          return reply.status(404).send({
            error: 'Kit não encontrado',
            statusCode: 404,
          });
        }

        // Atualizar em transação
        const kit = await prisma.$transaction(async (tx) => {
          // 1. Deletar tamanhos antigos
          await tx.tamanhoItem.deleteMany({
            where: {
              itemKit: {
                kitId: id,
              },
            },
          });

          // 2. Deletar itens antigos
          await tx.itemKit.deleteMany({
            where: { kitId: id },
          });

          // 3. Atualizar kit e criar novos itens
          return await tx.kit.update({
            where: { id },
            data: {
              nome: data.kit.nome,
              descricao: data.kit.descricao,
              quantidade: data.kit.quantidade ?? null,
              ordem: data.kit.ordem,
              itens: {
                create: data.kit.itens.map((item) => ({
                  nome: item.nome,
                  descricao: item.descricao,
                  temTamanhos: item.temTamanhos,
                  preco: item.preco ?? null,
                  quantidade: item.quantidade ?? null,
                  ordem: item.ordem,
                  tamanhos: {
                    create: item.tamanhos.map((tamanho) => ({
                      nome: tamanho.nome,
                      ordem: tamanho.ordem,
                    })),
                  },
                })),
              },
            },
            include: {
              itens: {
                include: {
                  tamanhos: {
                    orderBy: { ordem: 'asc' },
                  },
                },
                orderBy: { ordem: 'asc' },
              },
            },
          });
        });

        return reply.send({
          message: 'Kit atualizado com sucesso',
          kit,
        });
      } catch (error) {
        if (error instanceof z.ZodError) {
          return reply.status(400).send({
            error: 'Dados inválidos',
            details: error.errors,
            statusCode: 400,
          });
        }
        console.error('Erro ao atualizar kit:', error);
        return reply.status(500).send({
          error: 'Erro interno do servidor',
          statusCode: 500,
        });
      }
    }
  );

  // DELETE /api/kits/:id - Deletar kit (soft delete)
  app.delete<{ Params: { id: string } }>(
    '/:id',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      try {
        const { id } = request.params;

        // Verificar se kit existe
        const kit = await prisma.kit.findUnique({
          where: { id },
        });

        if (!kit) {
          return reply.status(404).send({
            error: 'Kit não encontrado',
            statusCode: 404,
          });
        }

        // Soft delete (marcar como inativo)
        await prisma.kit.update({
          where: { id },
          data: { ativo: false },
        });

        return reply.send({
          message: 'Kit deletado com sucesso',
        });
      } catch (error) {
        console.error('Erro ao deletar kit:', error);
        return reply.status(500).send({
          error: 'Erro interno do servidor',
          statusCode: 500,
        });
      }
    }
  );

  // POST /api/kits/evento/:eventoId/batch - Criar múltiplos kits de uma vez
  app.post<{ Params: { eventoId: string } }>(
    '/evento/:eventoId/batch',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      try {
        const { eventoId } = request.params;
        const { kits } = z.object({ kits: z.array(kitSchema) }).parse(request.body);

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

        // Criar todos os kits em uma transação
        const kitsCriados = await prisma.$transaction(async (tx) => {
          const resultados = [];

          for (const kitData of kits) {
            const kit = await tx.kit.create({
              data: {
                eventoId,
                nome: kitData.nome,
                descricao: kitData.descricao,
                ordem: kitData.ordem,
                itens: {
                  create: kitData.itens.map((item) => ({
                    nome: item.nome,
                    descricao: item.descricao,
                    temTamanhos: item.temTamanhos,
                    preco: item.preco ?? null,
                    ordem: item.ordem,
                    tamanhos: {
                      create: item.tamanhos.map((tamanho) => ({
                        nome: tamanho.nome,
                        ordem: tamanho.ordem,
                      })),
                    },
                  })),
                },
              },
              include: {
                itens: {
                  include: {
                    tamanhos: {
                      orderBy: { ordem: 'asc' },
                    },
                  },
                  orderBy: { ordem: 'asc' },
                },
              },
            });
            resultados.push(kit);
          }

          return resultados;
        });

        return reply.status(201).send({
          message: `${kitsCriados.length} kit(s) criado(s) com sucesso`,
          kits: kitsCriados,
        });
      } catch (error) {
        if (error instanceof z.ZodError) {
          return reply.status(400).send({
            error: 'Dados inválidos',
            details: error.errors,
            statusCode: 400,
          });
        }
        console.error('Erro ao criar kits em batch:', error);
        return reply.status(500).send({
          error: 'Erro interno do servidor',
          statusCode: 500,
        });
      }
    }
  );

}
