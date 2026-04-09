import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { CategoriaDespesa, StatusTransferencia } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { adminMiddleware } from '../../middlewares/auth.middleware.js';
import { pixTransferService } from '../../services/pix-transfer.service.js';
import { pixRateLimiter } from '../../lib/rate-limiters.js';
import { paymentGateway } from '../../services/gateway/index.js';

const categoriaDespesaValues = [
  'LOGISTICA', 'ALIMENTACAO', 'MATERIAL', 'PREMIACAO',
  'MARKETING', 'INFRAESTRUTURA', 'SERVICOS', 'OUTROS',
] as const;

export async function despesasRoutes(app: FastifyInstance) {

  // GET /api/admin/despesas/saldo — Saldo disponível na conta do gateway
  app.get('/saldo', { preHandler: [adminMiddleware] }, async (_request, reply) => {
    try {
      const saldo = await paymentGateway.consultarSaldo();
      return reply.send({
        disponivelCentavos: saldo.disponivelCentavos,
        totalCentavos: saldo.totalCentavos,
        disponivelFormatado: `R$ ${(saldo.disponivelCentavos / 100).toFixed(2)}`,
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro ao consultar saldo';
      return reply.status(502).send({ error: message });
    }
  });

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
            gatewayTransfId: true,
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

      if (
        existente.transferencia &&
        ['PENDENTE', 'PROCESSANDO', 'APROVADA'].includes(existente.transferencia.status)
      ) {
        return reply.status(400).send({ error: 'Não é possível editar despesa com transferência ativa' });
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

      if (
        despesa.transferencia &&
        ['PENDENTE', 'PROCESSANDO', 'APROVADA'].includes(despesa.transferencia.status)
      ) {
        return reply.status(400).send({
          error: `Não é possível excluir despesa com transferência ${despesa.transferencia.status === 'PENDENTE' ? 'na fila' : despesa.transferencia.status === 'PROCESSANDO' ? 'em processamento' : 'aprovada'}`,
        });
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

  // POST /api/admin/despesas/:id/pagar — Enfileirar transferencia PIX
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

      if (!despesa.fornecedor.pixChave || !despesa.fornecedor.pixTipoChave) {
        return reply.status(400).send({ error: 'Fornecedor não possui chave PIX cadastrada' });
      }

      // Bloquear se ja existe transferencia ativa
      if (
        despesa.transferencia &&
        ['PENDENTE', 'PROCESSANDO', 'APROVADA'].includes(despesa.transferencia.status)
      ) {
        return reply.status(400).send({
          error: `Transferência já existe com status: ${despesa.transferencia.status}`,
        });
      }

      // Limpar transferencia anterior com falha
      if (despesa.transferencia) {
        await prisma.transferencia.delete({ where: { id: despesa.transferencia.id } });
      }

      const externalReference = `pix-desp-${despesa.id}-${Date.now()}`;

      // Criar transferencia PENDENTE — sera processada pelo PIX Execution Worker
      let transferencia: Awaited<ReturnType<typeof prisma.transferencia.create>>;
      try {
        transferencia = await prisma.transferencia.create({
          data: {
            despesaId: despesa.id,
            valorCentavos: despesa.valorCentavos,
            status: 'PENDENTE',
            externalReference,
            executadoPorId: request.usuario!.id,
            executadoEm: new Date(),
            tentativas: 0,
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

      await prisma.logAuditoria.create({
        data: {
          usuarioId: request.usuario!.id,
          tipo: 'PAGAMENTO',
          entidade: 'Transferencia',
          entidadeId: transferencia.id,
          descricao: `Transferência PIX enfileirada: "${despesa.descricao}" — R$ ${(despesa.valorCentavos / 100).toFixed(2)} → ${despesa.fornecedor.nome}`,
          ipAddress: request.ip,
          userAgent: request.headers['user-agent'],
        },
      });

      return reply.status(202).send({
        transferencia: {
          id: transferencia.id,
          status: 'PENDENTE',
          mensagem: 'Transferência enfileirada — será processada em instantes',
        },
      });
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

      if (!despesa.transferencia?.gatewayTransfId) {
        return reply
          .status(400)
          .send({ error: 'Despesa não possui transferência enviada ao gateway para verificar' });
      }

      try {
        // Rate limiting: consulta manual tambem respeita o limite
        await pixRateLimiter.waitForToken();

        const resultado = await pixTransferService.consultarTransferencia(
          despesa.transferencia.gatewayTransfId,
        );

        const statusMudou = resultado.statusInterno !== despesa.transferencia.status;

        if (statusMudou) {
          await prisma.transferencia.update({
            where: { id: despesa.transferencia.id },
            data: {
              status:        resultado.statusInterno as StatusTransferencia,
              gatewayStatus: resultado.gatewayStatus,
              ...(resultado.statusInterno === 'APROVADA' ? { confirmadoEm: new Date() } : {}),
            },
          });
        }

        return reply.send({
          status: resultado.statusInterno,
          gatewayStatus: resultado.gatewayStatus,
          atualizado: statusMudou,
        });
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Erro ao consultar transferência';
        return reply.status(502).send({ error: message });
      }
    }
  );
}
