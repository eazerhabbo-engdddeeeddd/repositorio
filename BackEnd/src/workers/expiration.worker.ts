import { prisma } from '../config/database.js';
import { reservationService } from '../services/reservation.service.js';
import { cacheService } from '../services/cache.service.js';
import { env } from '../config/env.js';

// ============================================
// WORKER DE EXPIRACAO DE RESERVAS
// Roda a cada minuto para:
// 1. Expirar reservas nao pagas
// 2. Processar fila de espera
// ============================================

let isRunning = false;
let lastCleanupDate: string | null = null; // "YYYY-MM-DD" do último cleanup

/**
 * Expirar reservas que passaram do tempo limite
 */
async function expirarReservas(): Promise<number> {
  try {
    // Buscar inscricoes expiradas
    const inscricoesExpiradas = await prisma.inscricao.findMany({
      where: {
        status: {
          in: ['RESERVADA', 'PENDENTE_PAGAMENTO']
        },
        reservaExpiraEm: { not: null, lt: new Date() },  // ignora inscrições de Pedido (reservaExpiraEm = null)
      },
      select: {
        id: true,
        usuarioId: true,
        categoriaId: true,
        eventoId: true,
        nomeAtleta: true,
        kitId: true,
      }
    });

    if (inscricoesExpiradas.length === 0) {
      return 0;
    }

    console.log(`[Worker] Expirando ${inscricoesExpiradas.length} reserva(s)`);

    for (const inscricao of inscricoesExpiradas) {
      try {
        // C4 — Transação atômica: inscrição + vaga + kit + pagamento em bloco único
        await prisma.$transaction(async (tx) => {
          await tx.inscricao.update({
            where: { id: inscricao.id },
            data: { status: 'CANCELADA', canceladaEm: new Date() },
          });

          await reservationService.liberarVagaReservada(inscricao.categoriaId, tx);

          if (inscricao.kitId) {
            await tx.kit.update({
              where: { id: inscricao.kitId },
              data: { quantidadeUsada: { decrement: 1 } },
            });
          }

          await tx.pagamento.updateMany({
            where: { inscricaoId: inscricao.id, status: 'PENDENTE' },
            data: { status: 'EXPIRADO' },
          });
        });

        // Invalidar cache após commit (fora da tx — efeito colateral aceitável)
        await cacheService.del(`inscricoes:usuario:${inscricao.usuarioId}`).catch(() => {});

        console.log(`[Worker] Reserva expirada: ${inscricao.id} - ${inscricao.nomeAtleta}`);

        // Processar fila para esta categoria
        await processarFilaCategoria(inscricao.eventoId, inscricao.categoriaId);

      } catch (error) {
        console.error(`[Worker] Erro ao expirar reserva ${inscricao.id}:`, error);
      }
    }

    return inscricoesExpiradas.length;

  } catch (error) {
    console.error('[Worker] Erro ao expirar reservas:', error);
    return 0;
  }
}

/**
 * Expirar pagamentos PIX cujo QR Code ja venceu mas ainda estao PENDENTE.
 * Cobre o caso em que pixExpiresEm passou mas a reserva da inscricao ainda
 * nao expirou pelo timer principal (reservaExpiraEm).
 */
async function expirarPagamentosPix(): Promise<number> {
  try {
    const resultado = await prisma.pagamento.updateMany({
      where: {
        status: 'PENDENTE',
        metodoPagamento: 'PIX',
        pixExpiresEm: { lt: new Date() },
      },
      data: { status: 'EXPIRADO' },
    });

    if (resultado.count > 0) {
      console.log(`[Worker] ${resultado.count} pagamento(s) PIX expirado(s) por pixExpiresEm`);

      // Buscar inscrições a cancelar (inclui categoriaId para liberar vagas)
      const inscricoesPixExp = await prisma.inscricao.findMany({
        where: {
          status: { in: ['PENDENTE_PAGAMENTO', 'RESERVADA'] },
          pagamentos: { some: { status: 'EXPIRADO', metodoPagamento: 'PIX' } },
        },
        select: { id: true, usuarioId: true, categoriaId: true },
      });

      if (inscricoesPixExp.length > 0) {
        await prisma.inscricao.updateMany({
          where: { id: { in: inscricoesPixExp.map(i => i.id) } },
          data: { status: 'CANCELADA', canceladaEm: new Date() },
        });

        // A1 — Liberar vagas_reservadas_ativas para cada inscrição cancelada
        for (const insc of inscricoesPixExp) {
          await reservationService.liberarVagaReservada(insc.categoriaId)
            .catch(e => console.error(`[Worker] Erro ao liberar vaga PIX expirado ${insc.categoriaId}:`, e));
        }

        // Invalidar cache de cada usuário afetado
        const userIds = [...new Set(inscricoesPixExp.map(i => i.usuarioId))];
        await Promise.all(userIds.map(uid => cacheService.del(`inscricoes:usuario:${uid}`).catch(() => {})));
      }
    }

    return resultado.count;
  } catch (error) {
    console.error('[Worker] Erro ao expirar pagamentos PIX:', error);
    return 0;
  }
}

/**
 * Processar fila de espera para uma categoria especifica
 */
async function processarFilaCategoria(eventoId: string, categoriaId: string): Promise<void> {
  try {
    // Verificar se tem vagas disponiveis
    const disponibilidade = await reservationService.verificarDisponibilidade(categoriaId);

    if (!disponibilidade.disponivel) {
      return; // Sem vagas
    }

    // Buscar proximo da fila (FIFO - ordenado por criadoEm)
    const proximoFila = await prisma.fila.findFirst({
      where: {
        eventoId,
        categoriaId,
        status: 'AGUARDANDO',
      },
      orderBy: { criadoEm: 'asc' },
      include: {
        usuario: {
          select: {
            id: true,
            nome: true,
            email: true,
          }
        }
      }
    });

    if (!proximoFila) {
      return; // Fila vazia
    }

    // Oferecer vaga
    const tempoOfertaMin = env.TEMPO_OFERTA_FILA_MINUTOS;
    const ofertaExpira = new Date(Date.now() + tempoOfertaMin * 60 * 1000);

    await prisma.fila.update({
      where: { id: proximoFila.id },
      data: {
        status: 'OFERTADO',
        vagaOferecidaEm: new Date(),
        ofertaExpiraEm: ofertaExpira,
      }
    });

    console.log(`[Worker] Vaga oferecida para ${proximoFila.usuario.nome} (${proximoFila.usuario.email}) - Expira em ${tempoOfertaMin} min`);

    // TODO: Enviar notificacao por email/push
    // await notificationService.enviarOfertaVaga(proximoFila.usuario, ofertaExpira);

  } catch (error) {
    console.error('[Worker] Erro ao processar fila:', error);
  }
}

/**
 * Expirar ofertas de fila nao aceitas
 */
async function expirarOfertasFila(): Promise<number> {
  try {
    const ofertasExpiradas = await prisma.fila.findMany({
      where: {
        status: 'OFERTADO',
        ofertaExpiraEm: {
          lt: new Date()
        }
      },
      include: {
        usuario: {
          select: { nome: true, email: true }
        }
      }
    });

    if (ofertasExpiradas.length === 0) {
      return 0;
    }

    console.log(`[Worker] Expirando ${ofertasExpiradas.length} oferta(s) de fila`);

    for (const oferta of ofertasExpiradas) {
      try {
        // Marcar como expirado
        await prisma.fila.update({
          where: { id: oferta.id },
          data: { status: 'EXPIRADO' }
        });

        console.log(`[Worker] Oferta expirada para ${oferta.usuario.nome}`);

        // Oferecer para proximo da fila
        await processarFilaCategoria(oferta.eventoId, oferta.categoriaId);

      } catch (error) {
        console.error(`[Worker] Erro ao expirar oferta ${oferta.id}:`, error);
      }
    }

    return ofertasExpiradas.length;

  } catch (error) {
    console.error('[Worker] Erro ao expirar ofertas:', error);
    return 0;
  }
}

/**
 * Expirar Pedidos em RASCUNHO ou AGUARDANDO_PAGAMENTO com expiraEm < now().
 * Cancela todas as inscrições ativas do pedido e libera vagas.
 */
async function expirarPedidos(): Promise<number> {
  try {
    const pedidosExpirados = await prisma.pedido.findMany({
      where: {
        status: { in: ['RASCUNHO', 'AGUARDANDO_PAGAMENTO'] },
        expiraEm: { lt: new Date() },
      },
      include: {
        inscricoes: {
          where: { status: { in: ['RESERVADA', 'PENDENTE_PAGAMENTO'] } },
          select: { id: true, categoriaId: true, kitId: true },
        },
        pagamento: { select: { id: true, status: true } },
      },
    });

    if (pedidosExpirados.length === 0) return 0;

    console.log(`[Worker] Expirando ${pedidosExpirados.length} pedido(s)`);

    for (const pedido of pedidosExpirados) {
      try {
        await prisma.$transaction(async (tx) => {
          // Expirar inscrições ativas do pedido
          if (pedido.inscricoes.length > 0) {
            await tx.inscricao.updateMany({
              where: { pedidoId: pedido.id, status: { in: ['RESERVADA', 'PENDENTE_PAGAMENTO'] } },
              data: { status: 'EXPIRADA' },
            });

            // Liberar vagas e reverter kits
            for (const inscricao of pedido.inscricoes) {
              if (inscricao.kitId) {
                await tx.kit.update({
                  where: { id: inscricao.kitId },
                  data: {
                    vagasReservadasAtivas: { decrement: 1 },
                    quantidadeUsada: { decrement: 1 },
                  },
                });
              }
            }
          }

          // Expirar pagamento pendente (se houver)
          if (pedido.pagamento && ['PENDENTE', 'PROCESSANDO'].includes(pedido.pagamento.status)) {
            await tx.pagamento.update({
              where: { id: pedido.pagamento.id },
              data: { status: 'EXPIRADO' },
            });
          }

          // Marcar pedido como EXPIRADO
          await tx.pedido.update({ where: { id: pedido.id }, data: { status: 'EXPIRADO' } });
        });

        console.log(`[Worker] Pedido expirado: ${pedido.id} (${pedido.inscricoes.length} inscrições canceladas)`);
      } catch (error) {
        console.error(`[Worker] Erro ao expirar pedido ${pedido.id}:`, error);
      }
    }

    return pedidosExpirados.length;
  } catch (error) {
    console.error('[Worker] Erro ao expirar pedidos:', error);
    return 0;
  }
}

/**
 * Sincronizar pagamentos de inscricoes CONFIRMADAS.
 * Se a inscricao esta CONFIRMADA mas o pagamento nao esta APROVADO
 * (pode ter sido expirado pelo worker antes da confirmacao manual),
 * corrige o status do pagamento para APROVADO.
 */
async function sincronizarPagamentosConfirmados(): Promise<number> {
  try {
    // Apenas inscrições confirmadas nos últimos 7 dias (evita full scan)
    const seteDiasAtras = new Date(Date.now() - 7 * 86400_000);

    const inscricoesConfirmadas = await prisma.inscricao.findMany({
      where: {
        status: 'CONFIRMADA',
        confirmadaEm: { gte: seteDiasAtras },
      },
      select: { id: true },
    });

    if (inscricoesConfirmadas.length === 0) return 0;

    const ids = inscricoesConfirmadas.map((i) => i.id);

    // 2. Atualizar pagamentos dessas inscricoes que nao estao APROVADO
    const resultado = await prisma.pagamento.updateMany({
      where: {
        inscricaoId: { in: ids },
        status: { in: ['PENDENTE', 'PROCESSANDO', 'EXPIRADO', 'CANCELADO'] },
      },
      data: {
        status: 'APROVADO',
        pagamentoEm: new Date(),
      },
    });

    if (resultado.count > 0) {
      console.log(`[Worker] ${resultado.count} pagamento(s) sincronizado(s) para APROVADO (inscricao CONFIRMADA)`);
    }

    return resultado.count;
  } catch (error) {
    console.error('[Worker] Erro ao sincronizar pagamentos confirmados:', error);
    return 0;
  }
}

/**
 * Limpeza diária de logs antigos (retenção conforme plano)
 */
async function limparLogsAntigos(): Promise<number> {
  const hoje = new Date().toISOString().slice(0, 10); // "YYYY-MM-DD"
  if (lastCleanupDate === hoje) return 0; // já rodou hoje

  try {
    const agora = Date.now();
    const dias = (d: number) => new Date(agora - d * 86400_000);

    const [slowDel, errorDel, webhookDel, workerDel, securityDel] = await Promise.all([
      prisma.slowRequestLog.deleteMany({ where: { timestamp: { lt: dias(14) } } }),
      prisma.errorLog.deleteMany({ where: { timestamp: { lt: dias(30) } } }),
      prisma.webhookLog.deleteMany({ where: { timestamp: { lt: dias(30) } } }),
      prisma.workerLog.deleteMany({ where: { timestamp: { lt: dias(7) } } }),
      prisma.securityEvent.deleteMany({ where: { timestamp: { lt: dias(14) } } }),
    ]);

    const total = slowDel.count + errorDel.count + webhookDel.count + workerDel.count + securityDel.count;
    if (total > 0) {
      console.log(`[Worker] Cleanup diário: ${slowDel.count} slow, ${errorDel.count} errors, ${webhookDel.count} webhooks, ${workerDel.count} workers, ${securityDel.count} security — total ${total} registros removidos`);
    }

    lastCleanupDate = hoje;
    return total;
  } catch (error) {
    console.error('[Worker] Erro no cleanup diário:', error);
    return 0;
  }
}

/**
 * Encerrar inscrições de eventos cuja dataEncerramentoInscricoes já passou.
 * Transita status para INSCRICOES_ENCERRADAS e invalida cache público.
 */
async function encerrarInscricoesPorData(): Promise<number> {
  try {
    const agora = new Date();

    const eventos = await prisma.evento.findMany({
      where: {
        dataEncerramentoInscricoes: { not: null, lte: agora },
        status: { in: ['PRE_VENDA', 'INSCRICOES_ABERTAS', 'ULTIMAS_UNIDADES'] },
      },
      select: { id: true, slug: true },
    });

    if (eventos.length === 0) return 0;

    console.log(`[Worker] Encerrando inscrições de ${eventos.length} evento(s) por data`);

    let encerrados = 0;
    for (const evento of eventos) {
      try {
        await prisma.evento.update({
          where: { id: evento.id },
          data: { status: 'INSCRICOES_ENCERRADAS' },
        });
        if (evento.slug) await cacheService.del(`evento:slug:${evento.slug}`).catch(() => {});
        console.log(`[Worker] Evento ${evento.id} (${evento.slug}) → INSCRICOES_ENCERRADAS por data`);
        encerrados++;
      } catch (error) {
        console.error(`[Worker] Erro ao encerrar evento ${evento.id}:`, error);
      }
    }

    if (encerrados > 0) await cacheService.del('eventos:publicos').catch(() => {});

    return encerrados;
  } catch (error) {
    console.error('[Worker] Erro em encerrarInscricoesPorData:', error);
    return 0;
  }
}

/**
 * Executar ciclo do worker
 */
async function executarCiclo(): Promise<void> {
  if (isRunning) {
    console.log('[Worker] Ciclo anterior ainda em execucao, pulando...');
    return;
  }

  isRunning = true;
  const startedAt = new Date();
  const startMs = Date.now();

  try {
    const reservasExpiradas = await expirarReservas();
    const pixExpirados = await expirarPagamentosPix();
    const pagamentosSincronizados = await sincronizarPagamentosConfirmados();
    const ofertasExpiradas = await expirarOfertasFila();
    const pedidosExpirados = await expirarPedidos();
    const inscricoesEncerradas = await encerrarInscricoesPorData();
    const logsRemovidos = await limparLogsAntigos();

    if (reservasExpiradas > 0 || pixExpirados > 0 || pagamentosSincronizados > 0 || ofertasExpiradas > 0 || pedidosExpirados > 0 || inscricoesEncerradas > 0) {
      console.log(`[Worker] Ciclo concluido: ${reservasExpiradas} reservas, ${pixExpirados} PIX, ${pagamentosSincronizados} pagamentos, ${ofertasExpiradas} ofertas, ${pedidosExpirados} pedidos expirados, ${inscricoesEncerradas} inscricoes encerradas`);
    }

    const totalItems = reservasExpiradas + pixExpirados + pagamentosSincronizados + ofertasExpiradas + pedidosExpirados + inscricoesEncerradas + logsRemovidos;
    prisma.workerLog.create({
      data: {
        jobName: 'expiration_worker',
        startedAt,
        finishedAt: new Date(),
        durationMs: Date.now() - startMs,
        result: 'success',
        itemsProcessed: totalItems,
        service: 'worker',
      },
    }).catch(() => {});

  } catch (error: any) {
    console.error('[Worker] Erro no ciclo:', error);
    prisma.workerLog.create({
      data: {
        jobName: 'expiration_worker',
        startedAt,
        finishedAt: new Date(),
        durationMs: Date.now() - startMs,
        result: 'failure',
        itemsProcessed: 0,
        error: error.message,
        service: 'worker',
      },
    }).catch(() => {});
  } finally {
    isRunning = false;
  }
}

/**
 * Executar worker uma vez (para testes ou execucao manual)
 */
export async function executarWorkerUmaVez(): Promise<{
  reservasExpiradas: number;
  pixExpirados: number;
  pagamentosSincronizados: number;
  ofertasExpiradas: number;
  pedidosExpirados: number;
  inscricoesEncerradas: number;
}> {
  const reservasExpiradas = await expirarReservas();
  const pixExpirados = await expirarPagamentosPix();
  const pagamentosSincronizados = await sincronizarPagamentosConfirmados();
  const ofertasExpiradas = await expirarOfertasFila();
  const pedidosExpirados = await expirarPedidos();
  const inscricoesEncerradas = await encerrarInscricoesPorData();

  return {
    reservasExpiradas,
    pixExpirados,
    pagamentosSincronizados,
    ofertasExpiradas,
    pedidosExpirados,
    inscricoesEncerradas,
  };
}

// ============================================
// BullMQ scheduling
// ============================================
import { Worker } from 'bullmq';
import { getExpirationQueue } from '../queues/schedulers.queue.js';
import { createWorkerConnection } from '../config/bullmq.js';

let _worker: Worker | null = null;

export async function iniciarWorker(): Promise<void> {
  if (_worker) return;

  await getExpirationQueue().upsertJobScheduler(
    'expiracao-periodica',
    { every: 60_000 },
    { name: 'expiracao-periodica', opts: { removeOnComplete: 5, removeOnFail: 10 } },
  );

  _worker = new Worker('expiration', async () => {
    await executarCiclo();
  }, {
    connection: createWorkerConnection(),
    concurrency: 1,
  });

  _worker.on('failed', (job, err) => {
    console.error('[ExpirationWorker] Erro:', err.message);
  });

  console.log('⏱️ ExpirationWorker BullMQ: ativo (every 60s)');
}

export async function pararWorker(): Promise<void> {
  if (_worker) {
    await _worker.close();
    _worker = null;
  }
}

export function executarStandalone() {
  console.log('[Worker] Executando em modo standalone');
  iniciarWorker();
}
