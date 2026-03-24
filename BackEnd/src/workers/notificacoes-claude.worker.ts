/**
 * notificacoes-claude.worker.ts
 *
 * Processa NotificacaoJobs: chama Claude API (rate-limited) para gerar
 * mensagem personalizada e cria o registro Notificacao no banco.
 *
 * Em caso de falha após MAX_ATTEMPTS, usa mensagemFallback para garantir
 * que o usuário sempre receba a notificação.
 *
 * Backoff: 1, 5, 15, 30, 60 minutos por tentativa.
 */

import { prisma } from '../config/database.js';
import {
  type TipoNotificacao,
  type DadosNotificacao,
  TITULOS,
  gerarMensagemClaude,
  mensagemFallback,
} from '../modules/notificacoes/notificacoes.service.js';

const MAX_ATTEMPTS = 5;
const BATCH_SIZE = 5; // respeita rate limit de Claude (50/min, burst 3)
const BACKOFF_MINUTES = [1, 5, 15, 30, 60];

let intervalId: NodeJS.Timeout | null = null;

function proximoScheduledAt(attempts: number): Date {
  const minutes = BACKOFF_MINUTES[Math.min(attempts, BACKOFF_MINUTES.length - 1)];
  return new Date(Date.now() + minutes * 60_000);
}

async function processarLote(): Promise<void> {
  const candidatos = await prisma.notificacaoJob.findMany({
    where: { status: 'PENDING', scheduledAt: { lte: new Date() } },
    orderBy: { createdAt: 'asc' },
    take: BATCH_SIZE,
    select: { id: true },
  });

  if (candidatos.length === 0) return;

  const ids = candidatos.map(j => j.id);

  await prisma.notificacaoJob.updateMany({
    where: { id: { in: ids }, status: 'PENDING' },
    data: { status: 'PROCESSING' },
  });

  const jobs = await prisma.notificacaoJob.findMany({
    where: { id: { in: ids }, status: 'PROCESSING' },
  });

  for (const job of jobs) {
    const tipo = job.tipo as TipoNotificacao;
    const dados = job.dadosJson as unknown as DadosNotificacao;

    try {
      const mensagem = await gerarMensagemClaude(tipo, dados);
      const titulo = TITULOS[tipo];

      await prisma.notificacao.create({
        data: {
          usuarioId: job.usuarioId,
          tipo,
          titulo,
          mensagem,
          linkUrl: job.linkUrl ?? null,
        },
      });

      await prisma.notificacaoJob.update({
        where: { id: job.id },
        data: { status: 'DONE', processedAt: new Date() },
      });

      console.log(`[NotificacaoClaudeWorker] DONE: ${tipo} → usuário ${job.usuarioId}`);
    } catch (err: any) {
      const novasAttempts = job.attempts + 1;
      const falhou = novasAttempts >= MAX_ATTEMPTS;

      console.error(`[NotificacaoClaudeWorker] Erro (tentativa ${novasAttempts}): ${err.message}`);

      if (falhou) {
        // Fallback: garante que o usuário receba notificação mesmo sem Claude
        try {
          const titulo = TITULOS[tipo];
          const mensagem = mensagemFallback(tipo, dados);
          await prisma.notificacao.create({
            data: { usuarioId: job.usuarioId, tipo, titulo, mensagem, linkUrl: job.linkUrl ?? null },
          });
        } catch (fbErr) {
          console.error('[NotificacaoClaudeWorker] Fallback create failed:', fbErr);
        }
      }

      await prisma.notificacaoJob.update({
        where: { id: job.id },
        data: {
          status: falhou ? 'FAILED' : 'PENDING',
          attempts: novasAttempts,
          lastError: err.message ?? String(err),
          scheduledAt: falhou ? undefined : proximoScheduledAt(novasAttempts),
        },
      });
    }
  }
}

export function iniciarNotificacaoClaudeWorker(intervalMs = 5_000): void {
  if (intervalId) return;
  intervalId = setInterval(async () => {
    try { await processarLote(); } catch (err: any) {
      console.error('[NotificacaoClaudeWorker] Erro no loop:', err.message);
    }
  }, intervalMs);
  console.log(`🤖 Worker de notificações Claude: ativo (${intervalMs}ms)`);
}

export function pararNotificacaoClaudeWorker(): void {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
}
