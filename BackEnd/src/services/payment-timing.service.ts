import { prisma } from '../config/database.js';

export interface PaymentTimingStats {
  avgInscricaoToPagamentoMs: number | null;
  avgPagamentoToWebhookMs: number | null;
  avgWebhookToConfirmacaoMs: number | null;
  sampleSize: number;
}

export async function getPaymentTimingStats(): Promise<PaymentTimingStats> {
  try {
    // Buscar pagamentos aprovados com webhook processado nas últimas 72h
    const pagamentos = await prisma.pagamento.findMany({
      where: {
        status: 'APROVADO',
        webhookProcessadoEm: { not: null },
        criadoEm: { gte: new Date(Date.now() - 72 * 3600 * 1000) },
      },
      select: {
        criadoEm: true,
        webhookProcessadoEm: true,
        inscricao: {
          select: {
            criadoEm: true,
            confirmadaEm: true,
          },
        },
      },
      take: 100,
    });

    if (pagamentos.length === 0) {
      return { avgInscricaoToPagamentoMs: null, avgPagamentoToWebhookMs: null, avgWebhookToConfirmacaoMs: null, sampleSize: 0 };
    }

    let sumInscricaoToPagamento = 0;
    let sumPagamentoToWebhook = 0;
    let sumWebhookToConfirmacao = 0;
    let countWebhook = 0;
    let countConfirmacao = 0;

    for (const p of pagamentos) {
      if (!p.inscricao) continue;

      // Inscrição → Pagamento
      sumInscricaoToPagamento += p.criadoEm.getTime() - p.inscricao.criadoEm.getTime();

      // Pagamento → Webhook
      if (p.webhookProcessadoEm) {
        sumPagamentoToWebhook += p.webhookProcessadoEm.getTime() - p.criadoEm.getTime();
        countWebhook++;

        // Webhook → Confirmação
        if (p.inscricao.confirmadaEm) {
          sumWebhookToConfirmacao += p.inscricao.confirmadaEm.getTime() - p.webhookProcessadoEm.getTime();
          countConfirmacao++;
        }
      }
    }

    return {
      avgInscricaoToPagamentoMs: Math.round(sumInscricaoToPagamento / pagamentos.length),
      avgPagamentoToWebhookMs: countWebhook > 0 ? Math.round(sumPagamentoToWebhook / countWebhook) : null,
      avgWebhookToConfirmacaoMs: countConfirmacao > 0 ? Math.round(sumWebhookToConfirmacao / countConfirmacao) : null,
      sampleSize: pagamentos.length,
    };
  } catch {
    return { avgInscricaoToPagamentoMs: null, avgPagamentoToWebhookMs: null, avgWebhookToConfirmacaoMs: null, sampleSize: 0 };
  }
}
