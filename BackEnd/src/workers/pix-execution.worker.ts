// BackEnd/src/workers/pix-execution.worker.ts

/**
 * Worker de execucao de transferencias PIX — processa transferencias PENDENTE
 * que ainda nao foram enviadas ao gateway de pagamento ativo.
 *
 * Diferenca do transfer-status.worker:
 *   - Este worker EXECUTA transferencias novas (POST para o gateway)
 *   - O transfer-status worker CONSULTA status de transferencias ja enviadas (GET)
 *
 * Identificacao: transferencias PENDENTE sem gatewayTransfId = ainda nao chamou API.
 *
 * Rate limiting: usa pixRateLimiter compartilhado com transfer-status worker.
 * Ambos competem pelo mesmo bucket, garantindo que o total de chamadas ao
 * gateway nunca ultrapasse RATE_LIMIT_PIX_PER_MINUTE.
 */

import { prisma } from '../config/database.js';
import { pixTransferService } from '../services/pix-transfer.service.js';
import { pixRateLimiter } from '../lib/rate-limiters.js';
import { subcontaService } from '../services/asaas-subconta.service.js';
import { env } from '../config/env.js';

const BATCH_SIZE = 5;

let timeoutId: NodeJS.Timeout | null = null;
let running = false;

async function processarLote(): Promise<void> {
  // Buscar transferencias PENDENTE que ainda nao foram enviadas ao gateway
  const transferencias = await prisma.transferencia.findMany({
    where: {
      status: 'PENDENTE',
      gatewayTransfId: null, // Nunca foi enviada ao gateway
    },
    take: BATCH_SIZE,
    orderBy: { criadoEm: 'asc' }, // FIFO — primeiro a enfileirar, primeiro a executar
    include: {
      despesa: {
        select: {
          id: true,
          descricao: true,
          eventoId: true,
          fornecedor: {
            select: {
              nome: true,
              pixTipoChave: true,
              pixChave: true,
            },
          },
        },
      },
    },
  });

  if (transferencias.length === 0) return;

  for (const t of transferencias) {
    const fornecedor = t.despesa.fornecedor;
    const despesa = t.despesa;

    try {
      // Rate limiting: aguarda token antes de chamar o gateway
      const waitedMs = await pixRateLimiter.waitForToken();
      if (waitedMs > 0) {
        console.log(`[PixExecWorker] Rate limit: aguardou ${waitedMs}ms`);
      }

      // Marcar como PROCESSANDO antes de chamar API (para o status worker nao pegar)
      await prisma.transferencia.update({
        where: { id: t.id },
        data: { status: 'PROCESSANDO' },
      });

      // Resolver apiKey da subconta caso despesa seja de um evento
      let apiKeyOverride: string | undefined;
      if (despesa.eventoId && env.PAYMENT_GATEWAY === 'asaas') {
        const apiKey = await subcontaService.obterApiKey(despesa.eventoId);
        if (apiKey) {
          apiKeyOverride = apiKey;
          console.log(`[PixExecWorker] Usando subconta do evento ${despesa.eventoId}`);
        }
      }

      const resultado = await pixTransferService.executarTransferencia({
        valorCentavos: t.valorCentavos,
        pixTipoChave: fornecedor.pixTipoChave,
        pixChave: fornecedor.pixChave,
        descricao: `ContaPassos: ${despesa.descricao}`,
        externalReference: t.externalReference,
        apiKeyOverride,
      });

      await prisma.transferencia.update({
        where: { id: t.id },
        data: {
          gatewayTransfId: resultado.gatewayTransfId,
          gatewayStatus:   resultado.gatewayStatus,
          status:          resultado.statusInterno,
          ...(resultado.statusInterno === 'APROVADA' ? { confirmadoEm: new Date() } : {}),
        },
      });

      // Log de auditoria — sucesso
      await prisma.logAuditoria.create({
        data: {
          usuarioId: t.executadoPorId!,
          tipo: 'PAGAMENTO',
          entidade: 'Transferencia',
          entidadeId: t.id,
          descricao: `Transferencia PIX executada (via fila): "${despesa.descricao}" — R$ ${(t.valorCentavos / 100).toFixed(2)} → ${fornecedor.nome}`,
        },
      });

      console.log(`[PixExecWorker] Executada: ${t.id} → ${resultado.statusInterno} (gateway: ${resultado.gatewayStatus})`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro desconhecido';

      await prisma.transferencia.update({
        where: { id: t.id },
        data: {
          status: 'FALHA',
          erro: message,
          tentativas: t.tentativas + 1,
        },
      });

      // Log de auditoria — falha
      if (t.executadoPorId) {
        await prisma.logAuditoria.create({
          data: {
            usuarioId: t.executadoPorId,
            tipo: 'PAGAMENTO',
            entidade: 'Transferencia',
            entidadeId: t.id,
            descricao: `FALHA na transferencia PIX (via fila): "${despesa.descricao}" — ${message}`,
          },
        }).catch(() => {});
      }

      console.error(`[PixExecWorker] Falha ${t.id}: ${message}`);
    }
  }
}

/**
 * Usa setTimeout recursivo em vez de setInterval para evitar overlapping batches.
 *
 * Com setInterval, se processarLote() demora mais que intervalMs (ex: rate limiting
 * faz cada item esperar 3s, 5 items = 15s > 5s de intervalo), multiplas execucoes
 * concorrentes se acumulam. Com setTimeout recursivo, a proxima execucao so e
 * agendada APOS a conclusao da anterior.
 */
export function iniciarPixExecWorker(intervalMs = 5_000): void {
  if (running) return;
  running = true;

  async function loop(): Promise<void> {
    if (!running) return;
    try {
      await processarLote();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro desconhecido';
      console.error('[PixExecWorker] Erro no loop:', message);
    }
    if (running) {
      timeoutId = setTimeout(loop, intervalMs);
    }
  }

  timeoutId = setTimeout(loop, intervalMs);
  console.log(`⚡ Worker de execucao PIX: ativo (${intervalMs}ms)`);
}

export function pararPixExecWorker(): void {
  running = false;
  if (timeoutId) {
    clearTimeout(timeoutId);
    timeoutId = null;
  }
}
