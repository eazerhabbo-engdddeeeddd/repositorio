import { prisma } from '../config/database.js';
import { gatewayParaPagamento } from './gateway/index.js';
import { reservationService } from './reservation.service.js';
import { enqueueEmailJob } from '../queues/email.queue.js';

export async function refundInscricao(params: {
  inscricaoId: string;
  adminId: string;
  motivo: string;
  amountCentavos?: number;
  ip?: string;
  userAgent?: string;
}): Promise<{ ok: boolean; message: string }> {

  // 1. Buscar inscrição + pagamento APROVADO mais recente
  const inscricao = await prisma.inscricao.findUnique({
    where: { id: params.inscricaoId },
    include: {
      evento: { select: { titulo: true } },
      pagamentos: {
        where: { status: 'APROVADO' },
        orderBy: { criadoEm: 'desc' },
        take: 1,
      },
    },
  });

  if (!inscricao) {
    throw new Error('Inscrição não encontrada');
  }

  if (inscricao.status === 'REEMBOLSADA') {
    return { ok: true, message: 'Inscrição já foi reembolsada' };
  }

  if (inscricao.status !== 'CONFIRMADA') {
    throw new Error('Apenas inscrições CONFIRMADAS podem ser reembolsadas');
  }

  const pagamento = inscricao.pagamentos[0];
  if (!pagamento) {
    throw new Error('Nenhum pagamento aprovado encontrado para esta inscrição');
  }

  const gatewayId = pagamento.gatewayId ?? pagamento.mercadopagoId;
  if (!gatewayId) {
    throw new Error('Pagamento sem ID de gateway — não é possível reembolsar automaticamente');
  }

  // 2. Idempotência — se já está REEMBOLSADO no banco, retorna sucesso
  if (pagamento.status === 'REEMBOLSADO') {
    return { ok: true, message: 'Reembolso já processado' };
  }
  // Se reembolsoEm está setado mas status ainda é APROVADO, tentativa anterior
  // falhou no Mercado Pago — reseta o flag para permitir retry
  if (pagamento.reembolsoEm !== null) {
    await prisma.pagamento.update({
      where: { id: pagamento.id },
      data: { reembolsoEm: null, reembolsoMotivo: null },
    });
  }

  // 3. Validar valor parcial
  if (params.amountCentavos !== undefined && params.amountCentavos > pagamento.valor) {
    throw new Error(`Valor do reembolso (${params.amountCentavos}) não pode ser maior que o valor pago (${pagamento.valor})`);
  }

  // 4. Pré-marcar idempotência ANTES de chamar API externa
  await prisma.pagamento.update({
    where: { id: pagamento.id },
    data: { reembolsoMotivo: params.motivo, reembolsoEm: new Date() },
  });

  // 5. Chamar Mercado Pago (com reset do flag se falhar, para permitir retry)
  let refundId: string | null = null;
  try {
    const gateway = gatewayParaPagamento(pagamento.gatewaySource);
    const result = await gateway.estornarPagamento({
      gatewayId,
      amountCentavos: params.amountCentavos,
    });
    refundId = result.refundId;
  } catch (gwError: any) {
    // Reseta o flag de idempotência para que o admin possa tentar novamente
    await prisma.pagamento.update({
      where: { id: pagamento.id },
      data: { reembolsoEm: null, reembolsoMotivo: null },
    }).catch(() => {});
    throw new Error(gwError.message || 'Erro ao processar reembolso no gateway de pagamento');
  }

  // 6. Atualizar banco
  await prisma.pagamento.update({
    where: { id: pagamento.id },
    data: { status: 'REEMBOLSADO' },
  });

  await prisma.inscricao.update({
    where: { id: params.inscricaoId },
    data: { status: 'REEMBOLSADA', canceladaEm: new Date() },
  });

  // 7. Liberar vaga
  await reservationService.cancelarInscricaoConfirmada(inscricao.kitId);

  // 8. Enfileirar email de reembolso para o atleta
  await enqueueEmailJob({
    type: 'REEMBOLSO_PROCESSADO',
    to: inscricao.email,
    payloadJson: {
      nome: inscricao.nomeAtleta,
      nomeEvento: inscricao.evento.titulo,
      valorReembolsado: params.amountCentavos ?? pagamento.valor,
    },
    dedupeKey: `reembolso-${inscricao.id}`,
  }).catch((e) => console.error('[Reembolso] Erro ao enfileirar email:', e));

  // 9. LogAuditoria
  await prisma.logAuditoria.create({
    data: {
      usuarioId: params.adminId,
      tipo: 'OUTRO',
      entidade: 'Pagamento',
      descricao: `Reembolso da inscrição #${inscricao.numero ?? inscricao.id}`,
      dadosDepois: {
        inscricaoId: params.inscricaoId,
        pagamentoId: pagamento.id,
        motivo: params.motivo,
        amountCentavos: params.amountCentavos ?? pagamento.valor,
        refundId: refundId ?? null,
      },
      ipAddress: params.ip,
      userAgent: params.userAgent,
    },
  });

  return { ok: true, message: 'Reembolso realizado com sucesso' };
}
