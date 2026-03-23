import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { CategoriaDespesa, StatusTransferencia } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { adminMiddleware } from '../../middlewares/auth.middleware.js';
import { pixTransferService, PixTransferError } from '../../services/pix-transfer.service.js';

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

  // POST /api/admin/despesas/:id/pagar — Executar transferência PIX via MercadoPago Payouts
  app.post<{ Params: { id: string } }>(
    '/:id/pagar',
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

      // Bloquear se já existe transferência ativa (sem duplicatas)
      if (
        despesa.transferencia &&
        ['PENDENTE', 'PROCESSANDO', 'APROVADA'].includes(despesa.transferencia.status)
      ) {
        return reply.status(400).send({
          error: `Transferência já existe com status: ${despesa.transferencia.status}`,
        });
      }

      // Limpar transferência anterior com falha para permitir nova tentativa
      if (despesa.transferencia) {
        await prisma.transferencia.delete({ where: { id: despesa.transferencia.id } });
      }

      const externalReference = `pix-desp-${despesa.id}-${Date.now()}`;

      // Criar registro PROCESSANDO (pre-mark para idempotência antes de chamar API externa)
      // Wrapped in try/catch to handle concurrent double-clicks (Prisma P2002 unique constraint on despesaId)
      let transferencia: Awaited<ReturnType<typeof prisma.transferencia.create>>;
      try {
        transferencia = await prisma.transferencia.create({
          data: {
            despesaId: despesa.id,
            valorCentavos: despesa.valorCentavos,
            status: 'PROCESSANDO',
            externalReference,
            executadoPorId: request.usuario!.id,
            executadoEm: new Date(),
            tentativas: 1,
          },
        });
      } catch (createErr: unknown) {
        const isUniqueViolation =
          createErr instanceof Error && 'code' in createErr && (createErr as any).code === 'P2002';
        if (isUniqueViolation) {
          return reply.status(400).send({ error: 'Transferência já em andamento para esta despesa' });
        }
        throw createErr;
      }

      try {
        const resultado = await pixTransferService.executarTransferencia({
          valorCentavos: despesa.valorCentavos,
          pixTipoChave: despesa.fornecedor.pixTipoChave,
          pixChave: despesa.fornecedor.pixChave,
          descricao: `ContaPassos: ${despesa.descricao}`,
          externalReference,
        });

        const statusMapeado = pixTransferService.mapearStatus(resultado.status) ?? 'PROCESSANDO';

        await prisma.transferencia.update({
          where: { id: transferencia.id },
          data: {
            mpTransactionId: resultado.transactionId,
            mpStatus: resultado.status,
            mpResponse: resultado.rawResponse,
            status: statusMapeado as StatusTransferencia,
            ...(statusMapeado === 'APROVADA' ? { confirmadoEm: new Date() } : {}),
          },
        });

        await prisma.logAuditoria.create({
          data: {
            usuarioId: request.usuario!.id,
            tipo: 'PAGAMENTO',
            entidade: 'Transferencia',
            entidadeId: transferencia.id,
            descricao: `Transferência PIX executada: "${despesa.descricao}" — R$ ${(despesa.valorCentavos / 100).toFixed(2)} → ${despesa.fornecedor.nome}`,
            dadosDepois: resultado.rawResponse as any,
            ipAddress: request.ip,
            userAgent: request.headers['user-agent'],
          },
        });

        return reply.send({
          transferencia: {
            id: transferencia.id,
            status: statusMapeado,
            mpTransactionId: resultado.transactionId,
          },
        });
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Erro desconhecido na transferência';
        const apiResponse = err instanceof PixTransferError ? err.apiResponse : null;

        await prisma.transferencia.update({
          where: { id: transferencia.id },
          data: {
            status: 'FALHA',
            erro: message,
            mpResponse: apiResponse as any,
          },
        });

        await prisma.logAuditoria.create({
          data: {
            usuarioId: request.usuario!.id,
            tipo: 'PAGAMENTO',
            entidade: 'Transferencia',
            entidadeId: transferencia.id,
            descricao: `FALHA na transferência PIX: "${despesa.descricao}" — ${message}`,
            ipAddress: request.ip,
            userAgent: request.headers['user-agent'],
          },
        });

        return reply.status(502).send({
          error: 'Falha ao processar transferência PIX',
          detalhe: message,
        });
      }
    }
  );

  // POST /api/admin/despesas/:id/verificar — Re-consultar status da transferência no MercadoPago
  app.post<{ Params: { id: string } }>(
    '/:id/verificar',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      const despesa = await prisma.despesa.findUnique({
        where: { id: request.params.id },
        include: { transferencia: true },
      });

      if (!despesa) {
        return reply.status(404).send({ error: 'Despesa não encontrada' });
      }

      if (!despesa.transferencia?.mpTransactionId) {
        return reply
          .status(400)
          .send({ error: 'Despesa não possui transferência via MercadoPago para verificar' });
      }

      try {
        const resultado = await pixTransferService.consultarTransferencia(
          despesa.transferencia.mpTransactionId,
        );

        const statusMapeado = pixTransferService.mapearStatus(resultado.status);
        const statusMudou =
          statusMapeado !== null && statusMapeado !== despesa.transferencia.status;

        if (statusMudou) {
          await prisma.transferencia.update({
            where: { id: despesa.transferencia.id },
            data: {
              status: statusMapeado as StatusTransferencia,
              mpStatus: resultado.status,
              mpResponse: resultado.rawResponse,
              ...(statusMapeado === 'APROVADA' ? { confirmadoEm: new Date() } : {}),
            },
          });
        }

        return reply.send({
          status: statusMapeado ?? despesa.transferencia.status,
          mpStatus: resultado.status,
          atualizado: statusMudou,
        });
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Erro ao consultar transferência';
        return reply.status(502).send({ error: message });
      }
    }
  );
}
