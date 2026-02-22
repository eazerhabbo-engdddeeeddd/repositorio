import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { adminMiddleware } from '../../middlewares/auth.middleware.js';

// Schema de validação para criar/atualizar cupom
const cupomSchema = z.object({
  codigo: z.string().min(3, 'Código deve ter pelo menos 3 caracteres').toUpperCase(),
  descricao: z.string().optional(),
  tipo: z.enum(['PORCENTAGEM', 'VALOR_FIXO']),
  valor: z.number().int().positive('Valor deve ser positivo'),
  eventoId: z.string().optional().nullable(),
  quantidadeTotal: z.number().int().positive().optional().nullable(),
  dataInicio: z.string().transform((str) => new Date(str)),
  dataFim: z.string().transform((str) => new Date(str)),
  valorMinimo: z.number().int().positive().optional().nullable(),
  primeiraCompra: z.boolean().optional().default(false),
  ativo: z.boolean().optional().default(true),
});

const atualizarCupomSchema = cupomSchema.partial();

// Schema para validar cupom (usado no frontend de inscrição)
const validarCupomSchema = z.object({
  codigo: z.string().min(1),
  eventoId: z.string().optional(),
  valorInscricao: z.number().int().positive().optional(),
});

export async function cuponsRoutes(app: FastifyInstance) {
  // ============================================
  // ROTAS ADMIN (protegidas)
  // ============================================

  // GET /api/cupons - Listar todos os cupons (admin)
  app.get('/cupons', { preHandler: [adminMiddleware] }, async (request, reply) => {
    try {
      const cupons = await prisma.cupom.findMany({
        include: {
          evento: {
            select: {
              id: true,
              titulo: true,
            },
          },
          _count: {
            select: {
              inscricoes: true,
            },
          },
        },
        orderBy: {
          criadoEm: 'desc',
        },
      });

      // Adicionar informações calculadas
      const cuponsComInfo = cupons.map((cupom) => {
        const agora = new Date();
        const fimDoDia = new Date(cupom.dataFim);
        fimDoDia.setUTCHours(23, 59, 59, 999);
        const expirado = fimDoDia < agora;
        const aindaNaoIniciou = cupom.dataInicio > agora;
        const esgotado = cupom.quantidadeTotal
          ? cupom.quantidadeUsada >= cupom.quantidadeTotal
          : false;

        return {
          ...cupom,
          expirado,
          aindaNaoIniciou,
          esgotado,
          usosRestantes: cupom.quantidadeTotal
            ? cupom.quantidadeTotal - cupom.quantidadeUsada
            : null,
          valorFormatado:
            cupom.tipo === 'PORCENTAGEM'
              ? `${cupom.valor}%`
              : `R$ ${(cupom.valor / 100).toFixed(2)}`,
        };
      });

      return reply.send({ cupons: cuponsComInfo });
    } catch (error) {
      console.error('Erro ao listar cupons:', error);
      return reply.status(500).send({ error: 'Erro ao listar cupons' });
    }
  });

  // GET /api/cupons/:id - Buscar cupom por ID (admin)
  app.get<{ Params: { id: string } }>(
    '/cupons/:id',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      try {
        const { id } = request.params;

        const cupom = await prisma.cupom.findUnique({
          where: { id },
          include: {
            evento: {
              select: {
                id: true,
                titulo: true,
              },
            },
            inscricoes: {
              select: {
                id: true,
                numero: true,
                nomeAtleta: true,
                criadoEm: true,
              },
              orderBy: {
                criadoEm: 'desc',
              },
              take: 10,
            },
          },
        });

        if (!cupom) {
          return reply.status(404).send({ error: 'Cupom não encontrado' });
        }

        return reply.send({ cupom });
      } catch (error) {
        console.error('Erro ao buscar cupom:', error);
        return reply.status(500).send({ error: 'Erro ao buscar cupom' });
      }
    }
  );

  // POST /api/cupons - Criar cupom (admin)
  app.post('/cupons', { preHandler: [adminMiddleware] }, async (request, reply) => {
    try {
      const body = cupomSchema.parse(request.body);

      // Verificar se código já existe
      const cupomExistente = await prisma.cupom.findUnique({
        where: { codigo: body.codigo },
      });

      if (cupomExistente) {
        return reply.status(400).send({ error: 'Já existe um cupom com este código' });
      }

      // Se tem eventoId, verificar se evento existe
      if (body.eventoId) {
        const evento = await prisma.evento.findUnique({
          where: { id: body.eventoId },
        });

        if (!evento) {
          return reply.status(400).send({ error: 'Evento não encontrado' });
        }
      }

      const cupom = await prisma.cupom.create({
        data: {
          codigo: body.codigo,
          descricao: body.descricao,
          tipo: body.tipo,
          valor: body.valor,
          eventoId: body.eventoId || null,
          quantidadeTotal: body.quantidadeTotal || null,
          dataInicio: body.dataInicio,
          dataFim: body.dataFim,
          valorMinimo: body.valorMinimo || null,
          primeiraCompra: body.primeiraCompra,
          ativo: body.ativo,
        },
        include: {
          evento: {
            select: {
              id: true,
              titulo: true,
            },
          },
        },
      });

      return reply.status(201).send({
        message: 'Cupom criado com sucesso',
        cupom,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({
          error: 'Dados inválidos',
          details: error.errors,
        });
      }
      console.error('Erro ao criar cupom:', error);
      return reply.status(500).send({ error: 'Erro ao criar cupom' });
    }
  });

  // PUT /api/cupons/:id - Atualizar cupom (admin)
  app.put<{ Params: { id: string } }>(
    '/cupons/:id',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      try {
        const { id } = request.params;
        const body = atualizarCupomSchema.parse(request.body);

        // Verificar se cupom existe
        const cupomExistente = await prisma.cupom.findUnique({
          where: { id },
        });

        if (!cupomExistente) {
          return reply.status(404).send({ error: 'Cupom não encontrado' });
        }

        // Se está alterando o código, verificar se já não existe
        if (body.codigo && body.codigo !== cupomExistente.codigo) {
          const codigoEmUso = await prisma.cupom.findUnique({
            where: { codigo: body.codigo },
          });

          if (codigoEmUso) {
            return reply.status(400).send({ error: 'Já existe um cupom com este código' });
          }
        }

        // Se tem eventoId, verificar se evento existe
        if (body.eventoId) {
          const evento = await prisma.evento.findUnique({
            where: { id: body.eventoId },
          });

          if (!evento) {
            return reply.status(400).send({ error: 'Evento não encontrado' });
          }
        }

        const cupom = await prisma.cupom.update({
          where: { id },
          data: body,
          include: {
            evento: {
              select: {
                id: true,
                titulo: true,
              },
            },
          },
        });

        return reply.send({
          message: 'Cupom atualizado com sucesso',
          cupom,
        });
      } catch (error) {
        if (error instanceof z.ZodError) {
          return reply.status(400).send({
            error: 'Dados inválidos',
            details: error.errors,
          });
        }
        console.error('Erro ao atualizar cupom:', error);
        return reply.status(500).send({ error: 'Erro ao atualizar cupom' });
      }
    }
  );

  // DELETE /api/cupons/:id - Deletar cupom (admin)
  app.delete<{ Params: { id: string } }>(
    '/cupons/:id',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      try {
        const { id } = request.params;

        // Verificar se cupom existe
        const cupom = await prisma.cupom.findUnique({
          where: { id },
          include: {
            _count: {
              select: {
                inscricoes: true,
              },
            },
          },
        });

        if (!cupom) {
          return reply.status(404).send({ error: 'Cupom não encontrado' });
        }

        // Verificar se tem inscrições usando este cupom
        if (cupom._count.inscricoes > 0) {
          return reply.status(400).send({
            error: `Não é possível deletar. Este cupom foi usado em ${cupom._count.inscricoes} inscrição(ões).`,
          });
        }

        await prisma.cupom.delete({
          where: { id },
        });

        return reply.send({ message: 'Cupom deletado com sucesso' });
      } catch (error) {
        console.error('Erro ao deletar cupom:', error);
        return reply.status(500).send({ error: 'Erro ao deletar cupom' });
      }
    }
  );

  // ============================================
  // ROTA PÚBLICA - Validar cupom (para inscrição)
  // ============================================

  // POST /api/cupons/validar - Validar cupom (público)
  app.post('/cupons/validar', async (request, reply) => {
    try {
      const body = validarCupomSchema.parse(request.body);

      const cupom = await prisma.cupom.findUnique({
        where: { codigo: body.codigo.toUpperCase() },
        include: {
          evento: {
            select: {
              id: true,
              titulo: true,
            },
          },
        },
      });

      if (!cupom) {
        return reply.status(404).send({
          valido: false,
          error: 'Cupom não encontrado',
        });
      }

      // Verificar se está ativo
      if (!cupom.ativo) {
        return reply.status(400).send({
          valido: false,
          error: 'Este cupom está inativo',
        });
      }

      // Verificar datas
      const agora = new Date();

      if (cupom.dataInicio > agora) {
        return reply.status(400).send({
          valido: false,
          error: 'Este cupom ainda não está válido',
        });
      }

      const fimDoDia = new Date(cupom.dataFim);
      fimDoDia.setUTCHours(23, 59, 59, 999);
      if (fimDoDia < agora) {
        return reply.status(400).send({
          valido: false,
          error: 'Este cupom expirou',
        });
      }

      // Verificar quantidade
      if (cupom.quantidadeTotal && cupom.quantidadeUsada >= cupom.quantidadeTotal) {
        return reply.status(400).send({
          valido: false,
          error: 'Este cupom esgotou',
        });
      }

      // Verificar se é específico de um evento
      if (cupom.eventoId && body.eventoId && cupom.eventoId !== body.eventoId) {
        return reply.status(400).send({
          valido: false,
          error: 'Este cupom não é válido para este evento',
        });
      }

      // Verificar valor mínimo
      if (cupom.valorMinimo && body.valorInscricao && body.valorInscricao < cupom.valorMinimo) {
        return reply.status(400).send({
          valido: false,
          error: `Valor mínimo para usar este cupom: R$ ${(cupom.valorMinimo / 100).toFixed(2)}`,
        });
      }

      // Calcular desconto
      let valorDesconto = 0;
      if (body.valorInscricao) {
        if (cupom.tipo === 'PORCENTAGEM') {
          valorDesconto = Math.floor((body.valorInscricao * cupom.valor) / 100);
        } else {
          valorDesconto = Math.min(cupom.valor, body.valorInscricao);
        }
      }

      return reply.send({
        valido: true,
        cupom: {
          id: cupom.id,
          codigo: cupom.codigo,
          descricao: cupom.descricao,
          tipo: cupom.tipo,
          valor: cupom.valor,
          valorFormatado:
            cupom.tipo === 'PORCENTAGEM'
              ? `${cupom.valor}%`
              : `R$ ${(cupom.valor / 100).toFixed(2)}`,
          valorDesconto,
          valorDescontoFormatado: `R$ ${(valorDesconto / 100).toFixed(2)}`,
        },
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({
          valido: false,
          error: 'Dados inválidos',
        });
      }
      console.error('Erro ao validar cupom:', error);
      return reply.status(500).send({
        valido: false,
        error: 'Erro ao validar cupom',
      });
    }
  });
}
