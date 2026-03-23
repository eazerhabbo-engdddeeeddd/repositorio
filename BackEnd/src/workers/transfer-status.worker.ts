// BackEnd/src/workers/transfer-status.worker.ts

/**
 * Worker de status de transferências — verifica transferências PENDENTE/PROCESSANDO
 * e atualiza o status consultando a API do MercadoPago.
 *
 * - Padrão: iniciar/parar (mesmo padrão dos outros workers do projeto).
 * - Intervalo padrão: 60s.
 * - Só processa transferências com mpTransactionId (criadas via API, não manuais).
 * - Só processa transferências criadas há mais de 2 minutos (evita race conditions).
 */

import { prisma } from '../config/database.js';
import { pixTransferService } from '../services/pix-transfer.service.js';
import { StatusTransferencia } from '@prisma/client';
import { pixRateLimiter } from '../lib/rate-limiters.js';

const BATCH_SIZE = 10;
const MIN_AGE_MS = 2 * 60 * 1000; // 2 minutos

let intervalId: NodeJS.Timeout | null = null;

async function processarLote(): Promise<void> {
  const cutoff = new Date(Date.now() - MIN_AGE_MS);

  const transferencias = await prisma.transferencia.findMany({
    where: {
      status: { in: ['PENDENTE', 'PROCESSANDO'] },
      mpTransactionId: { not: null },
      criadoEm: { lte: cutoff },
    },
    take: BATCH_SIZE,
    orderBy: { criadoEm: 'asc' },
  });

  if (transferencias.length === 0) return;

  for (const t of transferencias) {
    try {
      // Rate limiting: compartilha bucket com pix-execution worker
      await pixRateLimiter.waitForToken();
      const resultado = await pixTransferService.consultarTransferencia(t.mpTransactionId!);
      const novoStatus = pixTransferService.mapearStatus(resultado.status);

      if (!novoStatus || novoStatus === t.status) continue;

      await prisma.transferencia.update({
        where: { id: t.id },
        data: {
          status: novoStatus as StatusTransferencia,
          mpStatus: resultado.status,
          mpResponse: resultado.rawResponse,
          tentativas: t.tentativas + 1,
          ...(novoStatus === 'APROVADA' ? { confirmadoEm: new Date() } : {}),
        },
      });

      console.log(`[TransferWorker] ${t.id}: ${t.status} → ${novoStatus} (MP: ${resultado.status})`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro desconhecido';
      console.error(`[TransferWorker] Erro ao processar ${t.id}: ${message}`);

      await prisma.transferencia
        .update({
          where: { id: t.id },
          data: { tentativas: t.tentativas + 1, erro: message },
        })
        .catch(() => {});
    }
  }
}

export function iniciarTransferWorker(intervalMs = 60_000): void {
  if (intervalId) return;
  intervalId = setInterval(async () => {
    try {
      await processarLote();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro desconhecido';
      console.error('[TransferWorker] Erro no loop:', message);
    }
  }, intervalMs);
  console.log(`⚡ Worker de transferências: ativo (${intervalMs}ms)`);
}

export function pararTransferWorker(): void {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
}
