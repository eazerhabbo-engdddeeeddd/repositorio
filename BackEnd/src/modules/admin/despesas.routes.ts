import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import crypto from 'crypto';
import { CategoriaDespesa } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { adminMiddleware } from '../../middlewares/auth.middleware.js';

const categoriaDespesaValues = [
  'LOGISTICA', 'ALIMENTACAO', 'MATERIAL', 'PREMIACAO',
  'MARKETING', 'INFRAESTRUTURA', 'SERVICOS', 'OUTROS',
] as const;

export async function despesasRoutes(app: FastifyInstance) {

  // GET /api/admin/despesas
  app.get('/', { preHandler: [adminMiddleware] }, async (request, reply) => {
    const query = request.query as {
      eventoId?: string;
      categoria?: string;
      fornecedorId?: string;
      status?: string;
    };

    const where: any = {};
    if (query.eventoId) where.eventoId = query.eventoId;
    if (query.fornecedorId) where.fornecedorId = query.fornecedorId;
    if (query.categoria && categoriaDespesaValues.includes(query.categoria as any)) {
      where.categoria = query.categoria;
    }

    // Filtro por status da transferência
    if (query.status === 'SEM_TRANSFERENCIA') {
      where.transferencia = null;
    } else if (query.status) {
      where.transferencia = { status: query.status };
    }

    const despesas = await prisma.despesa.findMany({
      where,
      orderBy: { criadoEm: 'desc' },
      include: {
        fornecedor: { select: { id: true, nome: true, pixTipoChave: true, pixChave: true } },
        evento: { select: { id: true, titulo: true } },
        transferencia: {
          select: {
            id: true,
            status: true,
            mpTransactionId: true,
            erro: true,
            executadoEm: true,
            confirmadoEm: true,
          },
        },
      },
    });

    // Totais
    const total = despesas.reduce((s, d) => s + d.valorCentavos, 0);
    const pagas = despesas
      .filter((d) => d.transferencia?.status === 'APROVADA')
      .reduce((s, d) => s + d.valorCentavos, 0);
    const pendentes = total - pagas;

    return reply.send({
      despesas,
      totais: { total, pagas, pendentes, quantidade: despesas.length },
    });
  });

  // GET /api/admin/despesas/:id
  app.get<{ Params: { id: string } }>(
    '/:id',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      const despesa = await prisma.despesa.findUnique({
        where: { id: request.params.id },
        include: {
          fornecedor: true,
          evento: { select: { id: true, titulo: true } },
          transferencia: {
            include: {
              executadoPor: { select: { id: true, nome: true, email: true } },
            },
          },
        },
      });

      if (!despesa) {
        return reply.status(404).send({ error: 'Despesa não encontrada' });
      }

      return reply.send({ despesa });
    }
  );

  // POST /api/admin/despesas
  app.post('/', { preHandler: [adminMiddleware] }, async (request, reply) => {
    const body = z.object({
      descricao: z.string().min(1, 'Descrição é obrigatória'),
      valorCentavos: z.number().int().positive('Valor deve ser positivo'),
      fornecedorId: z.string().min(1, 'Fornecedor é obrigatório'),
      eventoId: z.string().optional(),
      categoria: z.enum(categoriaDespesaValues).optional(),
      observacoes: z.string().optional(),
    }).parse(request.body);

    // Verificar fornecedor existe e está ativo
    const fornecedor = await prisma.fornecedor.findUnique({
      where: { id: body.fornecedorId },
    });

    if (!fornecedor || !fornecedor.ativo) {
      return reply.status(400).send({ error: 'Fornecedor não encontrado ou inativo' });
    }

    const despesa = await prisma.despesa.create({
      data: {
        descricao: body.descricao,
        valorCentavos: body.valorCentavos,
        fornecedorId: body.fornecedorId,
        eventoId: body.eventoId || null,
        categoria: (body.categoria as CategoriaDespesa) || 'OUTROS',
        observacoes: body.observacoes || null,
      },
      include: {
        fornecedor: { select: { id: true, nome: true } },
      },
    });

    await prisma.logAuditoria.create({
      data: {
        usuarioId: request.usuario!.id,
        tipo: 'CRIAR',
        entidade: 'Despesa',
        entidadeId: despesa.id,
        descricao: `Despesa "${despesa.descricao}" criada - R$ ${(despesa.valorCentavos / 100).toFixed(2)}`,
        dadosDepois: despesa as any,
        ipAddress: request.ip,
        userAgent: request.headers['user-agent'],
      },
    });

    return reply.status(201).send({ despesa });
  });

  // PUT /api/admin/despesas/:id
  app.put<{ Params: { id: string } }>(
    '/:id',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      const body = z.object({
        descricao: z.string().min(1).optional(),
        valorCentavos: z.number().int().positive().optional(),
        fornecedorId: z.string().optional(),
        eventoId: z.string().nullable().optional(),
        categoria: z.enum(categoriaDespesaValues).optional(),
        observacoes: z.string().nullable().optional(),
      }).parse(request.body);

      const existente = await prisma.despesa.findUnique({
        where: { id: request.params.id },
        include: { transferencia: true },
      });

      if (!existente) {
        return reply.status(404).send({ error: 'Despesa não encontrada' });
      }

      if (existente.transferencia && existente.transferencia.status === 'APROVADA') {
        return reply.status(400).send({ error: 'Não é possível editar despesa com transferência aprovada' });
      }

      const despesa = await prisma.despesa.update({
        where: { id: request.params.id },
        data: {
          ...(body.descricao !== undefined && { descricao: body.descricao }),
          ...(body.valorCentavos !== undefined && { valorCentavos: body.valorCentavos }),
          ...(body.fornecedorId !== undefined && { fornecedorId: body.fornecedorId }),
          ...(body.eventoId !== undefined && { eventoId: body.eventoId }),
          ...(body.categoria !== undefined && { categoria: body.categoria as CategoriaDespesa }),
          ...(body.observacoes !== undefined && { observacoes: body.observacoes }),
        },
      });

      await prisma.logAuditoria.create({
        data: {
          usuarioId: request.usuario!.id,
          tipo: 'EDITAR',
          entidade: 'Despesa',
          entidadeId: despesa.id,
          descricao: `Despesa "${despesa.descricao}" editada`,
          dadosAntes: existente as any,
          dadosDepois: despesa as any,
          ipAddress: request.ip,
          userAgent: request.headers['user-agent'],
        },
      });

      return reply.send({ despesa });
    }
  );

  // DELETE /api/admin/despesas/:id
  app.delete<{ Params: { id: string } }>(
    '/:id',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      const despesa = await prisma.despesa.findUnique({
        where: { id: request.params.id },
        include: { transferencia: true },
      });

      if (!despesa) {
        return reply.status(404).send({ error: 'Despesa não encontrada' });
      }

      if (despesa.transferencia && despesa.transferencia.status === 'APROVADA') {
        return reply.status(400).send({ error: 'Não é possível excluir despesa com transferência aprovada' });
      }

      // Deletar transferência associada (se FALHA/REJEITADA/CANCELADA)
      if (despesa.transferencia) {
        await prisma.transferencia.delete({ where: { id: despesa.transferencia.id } });
      }

      await prisma.despesa.delete({ where: { id: request.params.id } });

      await prisma.logAuditoria.create({
        data: {
          usuarioId: request.usuario!.id,
          tipo: 'DELETAR',
          entidade: 'Despesa',
          entidadeId: despesa.id,
          descricao: `Despesa "${despesa.descricao}" excluída - R$ ${(despesa.valorCentavos / 100).toFixed(2)}`,
          ipAddress: request.ip,
          userAgent: request.headers['user-agent'],
        },
      });

      return reply.send({ ok: true });
    }
  );

  // POST /api/admin/despesas/:id/marcar-paga — Marcar despesa como paga manualmente
  app.post<{ Params: { id: string } }>(
    '/:id/marcar-paga',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      const despesa = await prisma.despesa.findUnique({
        where: { id: request.params.id },
        include: {
          fornecedor: true,
          transferencia: true,
        },
      });

      if (!despesa) {
        return reply.status(404).send({ error: 'Despesa não encontrada' });
      }

      // Se já está marcada como paga, bloquear
      if (despesa.transferencia?.status === 'APROVADA') {
        return reply.status(400).send({ error: 'Despesa já está marcada como paga' });
      }

      // Se existe transferência anterior (FALHA/REJEITADA/etc), deletar
      if (despesa.transferencia) {
        await prisma.transferencia.delete({ where: { id: despesa.transferencia.id } });
      }

      // Criar transferência manual com status APROVADA
      const transferencia = await prisma.transferencia.create({
        data: {
          despesaId: despesa.id,
          valorCentavos: despesa.valorCentavos,
          status: 'APROVADA',
          externalReference: `manual-${crypto.randomUUID()}`,
          executadoPorId: request.usuario!.id,
          executadoEm: new Date(),
          confirmadoEm: new Date(),
          tentativas: 0,
        },
      });

      await prisma.logAuditoria.create({
        data: {
          usuarioId: request.usuario!.id,
          tipo: 'PAGAMENTO',
          entidade: 'Transferencia',
          entidadeId: transferencia.id,
          descricao: `Despesa "${despesa.descricao}" marcada como paga manualmente - R$ ${(despesa.valorCentavos / 100).toFixed(2)}`,
          dadosDepois: transferencia as any,
          ipAddress: request.ip,
          userAgent: request.headers['user-agent'],
        },
      });

      return reply.send({ transferencia });
    }
  );
}
