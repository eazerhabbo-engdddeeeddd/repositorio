import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { adminMiddleware } from '../../middlewares/auth.middleware.js';
import { cacheService } from '../../services/cache.service.js';

// ── Cache do relatório de kits (TTL: 2 minutos, via Redis) ──────────────────
const RELATORIO_TTL = 120; // 2 minutos em segundos
const RELATORIO_PREFIX = 'kits:relatorio:';

import { invalidarCacheRelatorio } from '../../services/kits-cache.js';
export { invalidarCacheRelatorio };

// ============================================
// SCHEMAS DE VALIDAÇÃO
// ============================================

const tamanhoSchema = z.object({
  id: z.string().optional(),
  nome: z.string().min(1, 'Nome do tamanho é obrigatório'),
  ordem: z.number().default(0),
  quantidade: z.number().int().min(0).default(0),
});

const itemKitSchema = z.object({
  id: z.string().optional(),
  nome: z.string().min(1, 'Nome do item é obrigatório'),
  descricao: z.string().optional().nullable(),
  temTamanhos: z.boolean().default(false),
  isOpcional: z.boolean().default(false),
  preco: z.number().int().min(0).optional().nullable(),
  quantidade: z.number().int().min(0).optional().nullable(),
  quantidadeExtra: z.number().int().min(0).optional().default(0),
  tamanhos: z.array(tamanhoSchema).default([]),
  ordem: z.number().default(0),
  itemEventoId: z.string().optional().nullable(),
});

const kitSchema = z.object({
  id: z.string().optional(),
  nome: z.string().min(1, 'Nome do kit é obrigatório'),
  descricao: z.string().optional().nullable(),
  valor: z.number().int().min(0).default(0),
  quantidade: z.number().int().positive().optional().nullable(),
  itens: z.array(itemKitSchema).default([]),
  ordem: z.number().default(0),
  habilitadoParaPdv: z.boolean().default(false),
});

const criarKitSchema = z.object({
  eventoId: z.string().min(1, 'ID do evento é obrigatório'),
  kit: kitSchema,
});

const atualizarKitSchema = z.object({
  kit: kitSchema,
});

// ============================================
// HELPERS
// ============================================

type PrismaTx = Parameters<Parameters<typeof prisma.$transaction>[0]>[0];

async function sincronizarTamanhosDeItemEvento(
  tx: PrismaTx,
  itemKitId: string,
  itemEventoId: string
): Promise<void> {
  const itemEvento = await tx.itemEvento.findUnique({
    where: { id: itemEventoId },
    include: { tamanhos: { orderBy: { ordem: 'asc' } } },
  });
  if (!itemEvento) return;

  await tx.tamanhoItem.deleteMany({ where: { itemKitId } });
  if (itemEvento.tamanhos.length > 0) {
    await tx.tamanhoItem.createMany({
      data: itemEvento.tamanhos.map((t) => ({
        itemKitId,
        nome: t.nome,
        ordem: t.ordem,
        quantidade: t.quantidadeTotal,
      })),
    });
  }
}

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
          valor: data.kit.valor ?? 0,
          quantidade: data.kit.quantidade ?? null,
          ordem: data.kit.ordem,
          habilitadoParaPdv: data.kit.habilitadoParaPdv ?? false,
          itens: {
            create: data.kit.itens.map((item) => ({
              nome: item.nome,
              descricao: item.descricao ?? null,
              temTamanhos: item.itemEventoId
                ? false  // será sincronizado abaixo
                : item.temTamanhos,
              isOpcional: item.isOpcional,
              preco: item.preco ?? null,
              quantidade: item.quantidade ?? data.kit.quantidade ?? null,
              quantidadeExtra: item.quantidadeExtra ?? 0,
              ordem: item.ordem,
              itemEventoId: item.itemEventoId ?? null,
              tamanhos: item.itemEventoId
                ? undefined
                : {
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

      // Sync tamanhos for items linked to ItemEvento
      for (const itemCriado of kit.itens) {
        if (itemCriado.itemEventoId) {
          const itemEvento = await prisma.itemEvento.findUnique({
            where: { id: itemCriado.itemEventoId },
            select: { temTamanhos: true },
          });
          await prisma.$transaction(async (tx) => {
            if (itemEvento?.temTamanhos) {
              await sincronizarTamanhosDeItemEvento(tx, itemCriado.id, itemCriado.itemEventoId!);
            }
            await tx.itemKit.update({
              where: { id: itemCriado.id },
              data: { temTamanhos: itemEvento?.temTamanhos ?? false },
            });
          });
        }
      }

      // Re-fetch after sync to return correct temTamanhos
      const kitAtualizado = await prisma.kit.findUniqueOrThrow({
        where: { id: kit.id },
        include: {
          itens: {
            include: { tamanhos: { orderBy: { ordem: 'asc' } } },
            orderBy: { ordem: 'asc' },
          },
        },
      });

      return reply.status(201).send({
        message: 'Kit criado com sucesso',
        kit: kitAtualizado,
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
  app.get<{ Params: { eventoId: string }; Querystring: { minimal?: string; categoriaId?: string; admin?: string } }>(
    '/evento/:eventoId',
    async (request, reply) => {
      try {
        const { eventoId } = request.params;
        const minimal = request.query.minimal === 'true';
        const { categoriaId } = request.query;
        const isAdmin = request.query.admin === 'true';

        // Cache-Control: CDN cacheia por 60s, browser por 30s (nunca cachear para admin)
        if (!isAdmin) {
          reply.header('Cache-Control', 'public, s-maxage=60, max-age=30, stale-while-revalidate=300');
        }

        // Verificar se evento existe
        const evento = await prisma.evento.findUnique({
          where: { id: eventoId },
          select: { id: true },
        });

        if (!evento) {
          return reply.status(404).send({
            error: 'Evento não encontrado',
            statusCode: 404,
          });
        }

        if (minimal) {
          const kits = await prisma.kit.findMany({
            where: { eventoId, ativo: true, NOT: { habilitadoParaPdv: true } },
            select: { id: true, nome: true, ordem: true },
            orderBy: { ordem: 'asc' },
          });
          return { kits };
        }

        // Admin bypassa o filtro de PDV para ver todos os kits do evento
        const whereKits = isAdmin
          ? { eventoId, ativo: true }
          : categoriaId
          ? {
              eventoId,
              ativo: true,
              NOT: { habilitadoParaPdv: true },
              OR: [
                { categoriaLinks: { some: { categoriaId } } },
                { categoriaLinks: { none: {} } },
              ],
            }
          : { eventoId, ativo: true, NOT: { habilitadoParaPdv: true } };

        const kits = await prisma.kit.findMany({
          where: whereKits,
          include: {
            itens: {
              include: {
                tamanhos: {
                  orderBy: { ordem: 'asc' },
                },
              },
              orderBy: { ordem: 'asc' },
            },
            categoriaLinks: {
              include: {
                categoria: {
                  select: { id: true, nome: true, distancia: true, tipo: true },
                },
              },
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

  // GET /api/kits/relatorio - Relatório de kits por evento (admin)
  app.get<{ Querystring: { eventoId?: string; kitId?: string } }>(
    '/relatorio',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      const { eventoId, kitId } = request.query;

      if (!eventoId) {
        return reply.status(400).send({ error: 'eventoId é obrigatório' });
      }

      // ── Cache hit (Redis) ────────────────────────────────────────────────────
      const cacheKey = `${RELATORIO_PREFIX}${eventoId}${kitId ? `:${kitId}` : ''}`;
      const cached = await cacheService.get(cacheKey);
      if (cached) {
        return reply.send(cached);
      }

      const evento = await prisma.evento.findUnique({
        where: { id: eventoId },
        select: { id: true, titulo: true },
      });

      if (!evento) {
        return reply.status(404).send({ error: 'Evento não encontrado' });
      }

      const kitsWhere: any = { eventoId, ativo: true };
      if (kitId) kitsWhere.id = kitId;

      const STATUS_PENDENTES = ['RESERVADA', 'PENDENTE_PAGAMENTO', 'AGUARDANDO_CONFIRMACAO'] as const;

      // ── 4 queries globais independente da quantidade de kits ─────────────────
      const kits = await prisma.kit.findMany({
        where: kitsWhere,
        include: { itens: { orderBy: { ordem: 'asc' } } },
        orderBy: { ordem: 'asc' },
      });

      const kitIds = kits.map(k => k.id);
      const todosItemIds = kits.flatMap(k => k.itens.map(i => i.id));

      const [
        inscricoesVendidas,
        inscricoesPendentes,
        itensVendidos,
        itensPendentes,
        itensVendidosPagos,
        vendidosPorTamanho,
        pendentesPorTamanho,
      ] = await Promise.all([
        prisma.inscricao.groupBy({
          by: ['kitId'],
          where: { kitId: { in: kitIds }, status: 'CONFIRMADA' },
          _count: { kitId: true },
        }),
        prisma.inscricao.groupBy({
          by: ['kitId'],
          where: { kitId: { in: kitIds }, status: { in: [...STATUS_PENDENTES] } },
          _count: { kitId: true },
        }),
        // Todos os itens confirmados (para contagem de estoque/uso)
        prisma.inscricaoItemKit.groupBy({
          by: ['itemKitId'],
          where: { itemKitId: { in: todosItemIds }, inscricao: { status: 'CONFIRMADA' } },
          _count: { itemKitId: true },
        }),
        prisma.inscricaoItemKit.groupBy({
          by: ['itemKitId'],
          where: { itemKitId: { in: todosItemIds }, inscricao: { status: { in: [...STATUS_PENDENTES] } } },
          _count: { itemKitId: true },
        }),
        // Somente itens de inscrições com valorFinal > 0 (pagas online) — para subtotal de faturamento
        prisma.inscricaoItemKit.groupBy({
          by: ['itemKitId'],
          where: { itemKitId: { in: todosItemIds }, inscricao: { status: 'CONFIRMADA', valorFinal: { gt: 0 } } },
          _count: { itemKitId: true },
        }),
        prisma.inscricaoItemKit.groupBy({
          by: ['itemKitId', 'tamanho'],
          where: { itemKitId: { in: todosItemIds }, tamanho: { not: null }, inscricao: { status: 'CONFIRMADA' } },
          _count: { itemKitId: true },
        }),
        prisma.inscricaoItemKit.groupBy({
          by: ['itemKitId', 'tamanho'],
          where: { itemKitId: { in: todosItemIds }, tamanho: { not: null }, inscricao: { status: { in: [...STATUS_PENDENTES] } } },
          _count: { itemKitId: true },
        }),
      ]);

      const kitVendidasMap = new Map(inscricoesVendidas.map(c => [c.kitId as string, c._count.kitId]));
      const kitPendentesMap = new Map(inscricoesPendentes.map(c => [c.kitId as string, c._count.kitId]));
      const itemVendidasMap = new Map(itensVendidos.map(c => [c.itemKitId, c._count.itemKitId]));
      const itemPendentesMap = new Map(itensPendentes.map(c => [c.itemKitId, c._count.itemKitId]));
      const itemVendidasPagosMap = new Map(itensVendidosPagos.map(c => [c.itemKitId, c._count.itemKitId]));

      // ── Montar resultado em memória ───────────────────────────────────────────
      const result = kits.map((kit) => {
        const vendidas = kitVendidasMap.get(kit.id) ?? 0;
        const pendentes = kitPendentesMap.get(kit.id) ?? 0;
        const quantidadeTotal = kit.quantidade ?? null;
        const restantes = quantidadeTotal !== null
          ? Math.max(0, quantidadeTotal - vendidas - pendentes)
          : null;

        const itens = kit.itens.map((item) => {
          const preco = item.preco ?? 0;
          const quantidadeUsada = itemVendidasMap.get(item.id) ?? 0;
          const quantidadePendente = itemPendentesMap.get(item.id) ?? 0;
          // Apenas inscrições pagas via sistema (valorFinal > 0) contam para faturamento
          const quantidadeUsadaPaga = itemVendidasPagosMap.get(item.id) ?? 0;
          const quantidadeBase = item.quantidade ?? null;
          const quantidadeExtra = item.quantidadeExtra;
          const quantidadeTotalItem = quantidadeBase !== null
            ? quantidadeBase + quantidadeExtra
            : null;

          // Breakdown por tamanho
          const tamanhoNomes = new Set<string>();
          vendidosPorTamanho.filter(r => r.itemKitId === item.id).forEach(r => r.tamanho && tamanhoNomes.add(r.tamanho));
          pendentesPorTamanho.filter(r => r.itemKitId === item.id).forEach(r => r.tamanho && tamanhoNomes.add(r.tamanho));
          const tamanhoBreakdown = [...tamanhoNomes].map(tamanho => ({
            tamanho,
            vendidos: vendidosPorTamanho.find(r => r.itemKitId === item.id && r.tamanho === tamanho)?._count.itemKitId ?? 0,
            pendentes: pendentesPorTamanho.find(r => r.itemKitId === item.id && r.tamanho === tamanho)?._count.itemKitId ?? 0,
          }));

          return {
            id: item.id,
            nome: item.nome,
            isOpcional: item.isOpcional,
            pago: preco > 0,
            preco,
            quantidadeBase,
            quantidadeExtra,
            quantidadeTotal: quantidadeTotalItem,
            quantidadeUsada,
            quantidadePendente,
            subtotal: preco * quantidadeUsadaPaga,
            tamanhoBreakdown,
          };
        });

        const valorArrecadado = itens
          .filter((i) => i.pago)
          .reduce((acc, item) => acc + item.subtotal, 0);

        return { id: kit.id, nome: kit.nome, quantidadeTotal, vendidas, pendentes, restantes, itens, valorArrecadado };
      });

      const totalGeral = {
        vendidas: result.reduce((acc, k) => acc + k.vendidas, 0),
        pendentes: result.reduce((acc, k) => acc + k.pendentes, 0),
        valorTotal: result.reduce((acc, k) => acc + k.valorArrecadado, 0),
      };

      const payload = { evento, kits: result, totalGeral };

      // ── Armazenar no cache (Redis) ────────────────────────────────────────────
      await cacheService.set(cacheKey, payload, RELATORIO_TTL);

      return reply.send(payload);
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

        // Atualizar em transação preservando IDs dos itens existentes
        const kit = await prisma.$transaction(async (tx) => {
          // 1. Atualizar dados do kit
          await tx.kit.update({
            where: { id },
            data: {
              nome: data.kit.nome,
              descricao: data.kit.descricao,
              valor: data.kit.valor ?? 0,
              quantidade: data.kit.quantidade ?? null,
              ordem: data.kit.ordem,
              habilitadoParaPdv: data.kit.habilitadoParaPdv ?? false,
            },
          });

          // 2. IDs dos itens existentes no banco
          const existingItems = await tx.itemKit.findMany({
            where: { kitId: id },
            select: { id: true },
          });
          const existingIds = new Set(existingItems.map(i => i.id));
          const incomingIds = new Set(data.kit.itens.filter(i => i.id).map(i => i.id!));

          // 3. Deletar itens removidos pelo admin
          const toDelete = [...existingIds].filter(eid => !incomingIds.has(eid));
          if (toDelete.length > 0) {
            await tx.tamanhoItem.deleteMany({ where: { itemKitId: { in: toDelete } } });
            await tx.itemKit.deleteMany({ where: { id: { in: toDelete } } });
          }

          // 4. Upsert de cada item
          for (const item of data.kit.itens) {
            if (item.id && existingIds.has(item.id)) {
              // Item existente: atualizar preservando quantidadeUsada e InscricaoItemKit
              await tx.itemKit.update({
                where: { id: item.id },
                data: {
                  nome: item.nome,
                  descricao: item.descricao ?? null,
                  temTamanhos: item.temTamanhos,
                  isOpcional: item.isOpcional,
                  preco: item.preco ?? null,
                  quantidade: item.quantidade ?? data.kit.quantidade ?? null,
                  quantidadeExtra: item.quantidadeExtra ?? 0,
                  ordem: item.ordem,
                  itemEventoId: item.itemEventoId ?? null,
                },
              });

              if (item.itemEventoId) {
                const itemEvento = await tx.itemEvento.findUnique({
                  where: { id: item.itemEventoId },
                  select: { temTamanhos: true },
                });
                if (itemEvento?.temTamanhos) {
                  await sincronizarTamanhosDeItemEvento(tx, item.id!, item.itemEventoId);
                } else {
                  await tx.tamanhoItem.deleteMany({ where: { itemKitId: item.id! } });
                }
                await tx.itemKit.update({
                  where: { id: item.id! },
                  data: { temTamanhos: itemEvento?.temTamanhos ?? false },
                });
              } else {
                // Existing logic: delete old tamanhos and recreate from payload
                await tx.tamanhoItem.deleteMany({ where: { itemKitId: item.id! } });
                if (item.tamanhos.length > 0) {
                  await tx.tamanhoItem.createMany({
                    data: item.tamanhos.map(t => ({
                      itemKitId: item.id!,
                      nome: t.nome,
                      ordem: t.ordem,
                      quantidade: t.quantidade ?? 0,
                    })),
                  });
                }
              }
            } else {
              // Novo item
              const novoItem = await tx.itemKit.create({
                data: {
                  kitId: id,
                  nome: item.nome,
                  descricao: item.descricao ?? null,
                  temTamanhos: item.temTamanhos,
                  isOpcional: item.isOpcional,
                  preco: item.preco ?? null,
                  quantidade: item.quantidade ?? data.kit.quantidade ?? null,
                  quantidadeExtra: item.quantidadeExtra ?? 0,
                  ordem: item.ordem,
                  itemEventoId: item.itemEventoId ?? null,
                },
              });

              if (item.itemEventoId) {
                const itemEvento = await tx.itemEvento.findUnique({
                  where: { id: item.itemEventoId },
                  select: { temTamanhos: true },
                });
                if (itemEvento?.temTamanhos) {
                  await sincronizarTamanhosDeItemEvento(tx, novoItem.id, item.itemEventoId);
                }
                await tx.itemKit.update({
                  where: { id: novoItem.id },
                  data: { temTamanhos: itemEvento?.temTamanhos ?? false },
                });
              } else {
                await tx.tamanhoItem.createMany({
                  data: item.tamanhos.map(t => ({
                    itemKitId: novoItem.id,
                    nome: t.nome,
                    ordem: t.ordem,
                    quantidade: t.quantidade ?? 0,
                  })),
                });
              }
            }
          }

          // 5. Retornar kit atualizado
          return tx.kit.findUniqueOrThrow({
            where: { id },
            include: {
              itens: {
                include: { tamanhos: { orderBy: { ordem: 'asc' } } },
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
                habilitadoParaPdv: kitData.habilitadoParaPdv ?? false,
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

  // GET /api/kits/evento/:eventoId/estoque - Controle de estoque por evento (admin)
  app.get<{ Params: { eventoId: string } }>(
    '/evento/:eventoId/estoque',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      try {
        const { eventoId } = request.params;

        const kitsRaw = await prisma.kit.findMany({
          where: { eventoId, ativo: true },
          include: {
            itens: {
              include: {
                tamanhos: { orderBy: { ordem: 'asc' } },
              },
              orderBy: { ordem: 'asc' },
            },
          },
          orderBy: { ordem: 'asc' },
        });

        if (kitsRaw.length === 0) {
          return reply.send({ kits: [] });
        }

        const kitIds = kitsRaw.map((k) => k.id);
        const inscricoesPorKit = await prisma.inscricao.groupBy({
          by: ['kitId'],
          where: { kitId: { in: kitIds }, status: 'CONFIRMADA' },
          _count: { id: true },
        });

        const itemIds = kitsRaw.flatMap((k) => k.itens.map((i) => i.id));
        const vendidosPorItem = await prisma.inscricaoItemKit.groupBy({
          by: ['itemKitId'],
          where: { itemKitId: { in: itemIds }, inscricao: { status: 'CONFIRMADA' } },
          _count: { id: true },
        });

        const vendidosPorTamanho = await prisma.inscricaoItemKit.groupBy({
          by: ['itemKitId', 'tamanho'],
          where: { itemKitId: { in: itemIds }, tamanho: { not: null }, inscricao: { status: 'CONFIRMADA' } },
          _count: { id: true },
        });

        const kits = kitsRaw.map((kit) => {
          const kitVendas = inscricoesPorKit.find((g) => g.kitId === kit.id);
          return {
            id: kit.id,
            nome: kit.nome,
            quantidade: kit.quantidade,
            quantidadeVendida: kitVendas?._count.id ?? 0,
            itens: kit.itens.map((item) => {
              const itemVendas = vendidosPorItem.find((g) => g.itemKitId === item.id);
              const quantidadeVendida = itemVendas?._count.id ?? 0;
              return {
                id: item.id,
                nome: item.nome,
                descricao: item.descricao,
                isOpcional: item.isOpcional,
                preco: item.preco,
                quantidade: item.quantidade,
                quantidadeExtra: item.quantidadeExtra,
                quantidadeVendida,
                valorArrecadado: item.preco ? quantidadeVendida * item.preco : 0,
                temTamanhos: item.temTamanhos,
                tamanhos: item.tamanhos.map((t) => {
                  const tVendas = vendidosPorTamanho.find(
                    (g) => g.itemKitId === item.id && g.tamanho === t.nome,
                  );
                  return {
                    id: t.id,
                    nome: t.nome,
                    ordem: t.ordem,
                    quantidade: t.quantidade,
                    quantidadeVendida: tVendas?._count.id ?? 0,
                  };
                }),
              };
            }),
          };
        });

        return reply.send({ kits });
      } catch (error) {
        console.error('Erro ao buscar estoque:', error);
        return reply.status(500).send({ error: 'Erro interno do servidor' });
      }
    },
  );

  // PATCH /api/kits/item/:itemId/estoque - Atualizar estoque de um item (admin)
  app.patch<{ Params: { itemId: string } }>(
    '/item/:itemId/estoque',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      try {
        const { itemId } = request.params;
        const body = z.object({
          quantidade: z.number().int().min(0).nullable().optional(),
          quantidadeExtra: z.number().int().min(0).optional(),
          tamanhos: z.array(z.object({
            id: z.string(),
            quantidade: z.number().int().min(0),
          })).optional().default([]),
        }).parse(request.body);

        const item = await prisma.itemKit.findUnique({
          where: { id: itemId },
          select: { id: true, kit: { select: { eventoId: true } } },
        });
        if (!item) {
          return reply.status(404).send({ error: 'Item não encontrado' });
        }

        await prisma.$transaction(async (tx) => {
          await tx.itemKit.update({
            where: { id: itemId },
            data: {
              ...(body.quantidade !== undefined && { quantidade: body.quantidade }),
              ...(body.quantidadeExtra !== undefined && { quantidadeExtra: body.quantidadeExtra }),
            },
          });
          for (const t of body.tamanhos) {
            await tx.tamanhoItem.upsert({
              where: { id: t.id },
              update: { quantidade: t.quantidade },
              create: { id: t.id, itemKitId: itemId, nome: '', ordem: 0, quantidade: t.quantidade },
            });
          }
        });

        invalidarCacheRelatorio(item.kit.eventoId);
        return reply.send({ ok: true });
      } catch (error) {
        if (error instanceof z.ZodError) {
          return reply.status(400).send({ error: 'Dados inválidos', details: error.errors });
        }
        console.error('Erro ao atualizar estoque do item:', error);
        return reply.status(500).send({ error: 'Erro interno do servidor' });
      }
    },
  );

  // PATCH /api/kits/:id/quantidade - Atualizar limite de kits (admin)
  app.patch<{ Params: { id: string } }>(
    '/:id/quantidade',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      try {
        const { id } = request.params;
        const { quantidade } = z.object({
          quantidade: z.number().int().positive().nullable(),
        }).parse(request.body);

        const kit = await prisma.kit.findUnique({
          where: { id },
          select: { id: true, eventoId: true },
        });
        if (!kit) {
          return reply.status(404).send({ error: 'Kit não encontrado' });
        }

        await prisma.kit.update({
          where: { id },
          data: { quantidade },
        });

        invalidarCacheRelatorio(kit.eventoId);
        return reply.send({ ok: true });
      } catch (error) {
        if (error instanceof z.ZodError) {
          return reply.status(400).send({ error: 'Dados inválidos' });
        }
        console.error('Erro ao atualizar quantidade do kit:', error);
        return reply.status(500).send({ error: 'Erro interno do servidor' });
      }
    },
  );

}
