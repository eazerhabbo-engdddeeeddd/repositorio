// BackEnd/src/workers/transfer-status.worker.ts

/**
 * Worker de status de transferências — verifica transferências PENDENTE/PROCESSANDO
 * e atualiza o status consultando o gateway de pagamento ativo.
 *
 * - Padrão: iniciar/parar (mesmo padrão dos outros workers do projeto).
 * - Intervalo padrão: 60s.
 * - Só processa transferências com gatewayTransfId (criadas via API, não manuais).
 * - Só processa transferências criadas há mais de 2 minutos (evita race conditions).
 */

import { prisma } from '../config/database.js';
import { pixTransferService } from '../services/pix-transfer.service.js';
import { StatusTransferencia } from '@prisma/client';
import { pixRateLimiter } from '../lib/rate-limiters.js';

const BATCH_SIZE = 10;
const MIN_AGE_MS = 2 * 60 * 1000; // 2 minutos

async function processarLote(): Promise<void> {
  const cutoff = new Date(Date.now() - MIN_AGE_MS);

  const transferencias = await prisma.transferencia.findMany({
    where: {
      status: { in: ['PENDENTE', 'PROCESSANDO'] },
      gatewayTransfId: { not: null },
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
      const resultado = await pixTransferService.consultarTransferencia(t.gatewayTransfId!);
      const novoStatus = resultado.statusInterno;

      if (novoStatus === t.status) continue;

      await prisma.transferencia.update({
        where: { id: t.id },
        data: {
          status:        novoStatus as StatusTransferencia,
          gatewayStatus: resultado.gatewayStatus,
          tentativas:    t.tentativas + 1,
          ...(novoStatus === 'APROVADA' ? { confirmadoEm: new Date() } : {}),
        },
      });

      console.log(`[TransferWorker] ${t.id}: ${t.status} → ${novoStatus} (gateway: ${resultado.gatewayStatus})`);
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

// ============================================
// BullMQ scheduling
// ============================================
import { Worker } from 'bullmq';
import { getTransferStatusQueue } from '../queues/schedulers.queue.js';
import { createWorkerConnection } from '../config/bullmq.js';

let _worker: Worker | null = null;

export async function iniciarTransferWorker(): Promise<void> {
  if (_worker) return;

  await getTransferStatusQueue().upsertJobScheduler(
    'transfer-status-periodica',
    { every: 60_000 },
    { name: 'transfer-status-periodica', opts: { removeOnComplete: 5, removeOnFail: 10 } },
  );

  _worker = new Worker('transfer-status', async () => {
    await processarLote();
  }, {
    connection: createWorkerConnection(),
    concurrency: 1,
  });

  _worker.on('failed', (job, err) => {
    console.error('[TransferWorker] Erro:', err.message);
  });

  console.log('⚡ TransferWorker BullMQ: ativo (every 60s)');
}

export async function pararTransferWorker(): Promise<void> {
  if (_worker) {
    await _worker.close();
    _worker = null;
  }
}
