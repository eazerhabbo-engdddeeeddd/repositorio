/**
 * Worker de status de transferências — verifica transferências PIX pendentes
 * e atualiza o status consultando a API do MercadoPago.
 *
 * Intervalo: 60s (padrão)
 * Apenas processa transferências com status PENDENTE/PROCESSANDO há mais de 2min
 */

import { prisma } from '../config/database.js';
import { pixTransferService } from '../services/pix-transfer.service.js';

const BATCH_SIZE = 10;
const MIN_AGE_MS = 2 * 60 * 1000; // 2 minutos

let intervalId: NodeJS.Timeout | null = null;

async function processarLote() {
  const cutoff = new Date(Date.now() - MIN_AGE_MS);

  const transferencias = await prisma.transferencia.findMany({
    where: {
      status: { in: ['PENDENTE', 'PROCESSANDO'] },
      criadoEm: { lt: cutoff },
      mpTransactionId: { not: null },
    },
    take: BATCH_SIZE,
    orderBy: { criadoEm: 'asc' },
  });

  if (transferencias.length === 0) return;

  console.log(`[TransferWorker] Verificando ${transferencias.length} transferência(s)...`);

  for (const t of transferencias) {
    try {
      const consulta = await pixTransferService.consultarTransferencia(t.mpTransactionId!);

      if (consulta.status !== t.status) {
        await prisma.transferencia.update({
          where: { id: t.id },
          data: {
            status: consulta.status,
            mpStatus: consulta.mpStatus,
            mpResponse: consulta.data as any,
            confirmadoEm: consulta.status === 'APROVADA' ? new Date() : undefined,
          },
        });
        console.log(`[TransferWorker] ${t.id}: ${t.status} → ${consulta.status}`);
      }
    } catch (err: any) {
      console.error(`[TransferWorker] Erro ao verificar ${t.id}:`, err.message);

      // Incrementar tentativas
      await prisma.transferencia.update({
        where: { id: t.id },
        data: {
          tentativas: { increment: 1 },
          erro: err.message,
        },
      }).catch(() => {});
    }
  }
}

export function iniciarTransferWorker(intervalMs = 60_000) {
  if (intervalId) return;
  intervalId = setInterval(async () => {
    try {
      await processarLote();
    } catch (err: any) {
      console.error('[TransferWorker] Erro no loop:', err.message);
    }
  }, intervalMs);
  console.log(`⚡ Worker de transferências: ativo (${intervalMs}ms)`);
}

export function pararTransferWorker() {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
}
