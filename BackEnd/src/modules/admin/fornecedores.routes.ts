import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { TipoChavePix } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { adminMiddleware } from '../../middlewares/auth.middleware.js';

const tipoChavePixValues = ['CPF', 'CNPJ', 'EMAIL', 'TELEFONE', 'CHAVE_ALEATORIA'] as const;

export async function fornecedoresRoutes(app: FastifyInstance) {

  // GET /api/admin/fornecedores
  app.get('/', { preHandler: [adminMiddleware] }, async (request, reply) => {
    const { ativo } = request.query as { ativo?: string };

    const where: any = {};
    if (ativo === 'true') where.ativo = true;
    if (ativo === 'false') where.ativo = false;

    const fornecedores = await prisma.fornecedor.findMany({
      where,
      orderBy: { criadoEm: 'desc' },
      include: {
        _count: { select: { despesas: true } },
      },
    });

    return reply.send({ fornecedores });
  });

  // GET /api/admin/fornecedores/:id
  app.get<{ Params: { id: string } }>(
    '/:id',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      const fornecedor = await prisma.fornecedor.findUnique({
        where: { id: request.params.id },
        include: {
          despesas: {
            orderBy: { criadoEm: 'desc' },
            include: { transferencia: true },
          },
        },
      });

      if (!fornecedor) {
        return reply.status(404).send({ error: 'Fornecedor não encontrado' });
      }

      return reply.send({ fornecedor });
    }
  );

  // POST /api/admin/fornecedores
  app.post('/', { preHandler: [adminMiddleware] }, async (request, reply) => {
    const body = z.object({
      nome: z.string().min(1, 'Nome é obrigatório'),
      pixTipoChave: z.enum(tipoChavePixValues),
      pixChave: z.string().min(1, 'Chave PIX é obrigatória'),
      documento: z.string().optional(),
      email: z.string().email().optional().or(z.literal('')),
      telefone: z.string().optional(),
      observacoes: z.string().optional(),
    }).parse(request.body);

    const fornecedor = await prisma.fornecedor.create({
      data: {
        nome: body.nome,
        pixTipoChave: body.pixTipoChave as TipoChavePix,
        pixChave: body.pixChave,
        documento: body.documento || null,
        email: body.email || null,
        telefone: body.telefone || null,
        observacoes: body.observacoes || null,
      },
    });

    await prisma.logAuditoria.create({
      data: {
        usuarioId: request.usuario!.id,
        tipo: 'CRIAR',
        entidade: 'Fornecedor',
        entidadeId: fornecedor.id,
        descricao: `Fornecedor "${fornecedor.nome}" criado`,
        dadosDepois: fornecedor as any,
        ipAddress: request.ip,
        userAgent: request.headers['user-agent'],
      },
    });

    return reply.status(201).send({ fornecedor });
  });

  // PUT /api/admin/fornecedores/:id
  app.put<{ Params: { id: string } }>(
    '/:id',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      const body = z.object({
        nome: z.string().min(1).optional(),
        pixTipoChave: z.enum(tipoChavePixValues).optional(),
        pixChave: z.string().min(1).optional(),
        documento: z.string().optional(),
        email: z.string().email().optional().or(z.literal('')),
        telefone: z.string().optional(),
        observacoes: z.string().optional(),
      }).parse(request.body);

      const existente = await prisma.fornecedor.findUnique({
        where: { id: request.params.id },
      });

      if (!existente) {
        return reply.status(404).send({ error: 'Fornecedor não encontrado' });
      }

      const fornecedor = await prisma.fornecedor.update({
        where: { id: request.params.id },
        data: {
          ...(body.nome !== undefined && { nome: body.nome }),
          ...(body.pixTipoChave !== undefined && { pixTipoChave: body.pixTipoChave as TipoChavePix }),
          ...(body.pixChave !== undefined && { pixChave: body.pixChave }),
          ...(body.documento !== undefined && { documento: body.documento || null }),
          ...(body.email !== undefined && { email: body.email || null }),
          ...(body.telefone !== undefined && { telefone: body.telefone || null }),
          ...(body.observacoes !== undefined && { observacoes: body.observacoes || null }),
        },
      });

      await prisma.logAuditoria.create({
        data: {
          usuarioId: request.usuario!.id,
          tipo: 'EDITAR',
          entidade: 'Fornecedor',
          entidadeId: fornecedor.id,
          descricao: `Fornecedor "${fornecedor.nome}" editado`,
          dadosAntes: existente as any,
          dadosDepois: fornecedor as any,
          ipAddress: request.ip,
          userAgent: request.headers['user-agent'],
        },
      });

      return reply.send({ fornecedor });
    }
  );

  // DELETE /api/admin/fornecedores/:id (soft delete)
  app.delete<{ Params: { id: string } }>(
    '/:id',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      const fornecedor = await prisma.fornecedor.findUnique({
        where: { id: request.params.id },
        include: {
          despesas: {
            where: {
              transferencia: {
                status: { in: ['PENDENTE', 'PROCESSANDO'] },
              },
            },
          },
        },
      });

      if (!fornecedor) {
        return reply.status(404).send({ error: 'Fornecedor não encontrado' });
      }

      if (fornecedor.despesas.length > 0) {
        return reply.status(400).send({
          error: 'Fornecedor possui transferências pendentes. Não é possível desativar.',
        });
      }

      await prisma.fornecedor.update({
        where: { id: request.params.id },
        data: { ativo: false },
      });

      await prisma.logAuditoria.create({
        data: {
          usuarioId: request.usuario!.id,
          tipo: 'DELETAR',
          entidade: 'Fornecedor',
          entidadeId: fornecedor.id,
          descricao: `Fornecedor "${fornecedor.nome}" desativado`,
          ipAddress: request.ip,
          userAgent: request.headers['user-agent'],
        },
      });

      return reply.send({ ok: true });
    }
  );
}
