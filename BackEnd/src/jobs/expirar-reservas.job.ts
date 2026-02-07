import { prisma } from '../config/database.js';

// ============================================
// JOB: EXPIRAR RESERVAS (FOR UPDATE SKIP LOCKED)
// ============================================

/**
 * EXPIRAR RESERVAS QUE NAO FORAM PAGAS
 *
 * Usa FOR UPDATE SKIP LOCKED para permitir multiplos workers
 * sem conflito (cada worker pega um lote diferente).
 */
export async function expirarReservasJob() {
  try {
    const agora = new Date();
    const BATCH_SIZE = 200;

    console.log('[Job Expirar] Buscando reservas expiradas...');

    // BUSCAR EM LOTE COM LOCK (para multiplos workers)
    const inscricoesExpiradas = await prisma.$queryRaw<Array<{ id: string; categoriaId: string }>>`
      SELECT id, "categoria_id" as "categoriaId"
      FROM inscricoes
      WHERE status = 'RESERVADA'
        AND "reserva_expira_em" < ${agora}
      ORDER BY "reserva_expira_em" ASC
      LIMIT ${BATCH_SIZE}
      FOR UPDATE SKIP LOCKED
    `;

    if (inscricoesExpiradas.length === 0) {
      return { processadas: 0 };
    }

    console.log(`[Job Expirar] Processando ${inscricoesExpiradas.length} reservas expiradas`);

    let processadas = 0;

    // PROCESSAR CADA INSCRICAO
    for (const inscricao of inscricoesExpiradas) {
      try {
        await prisma.$transaction(async (tx) => {
          // 1. Marcar como EXPIRADA
          await tx.inscricao.update({
            where: { id: inscricao.id },
            data: {
              status: 'EXPIRADA',
              canceladaEm: new Date(),
            }
          });

          // 2. DECREMENTAR CONTADOR (com protecao)
          await tx.$executeRaw`
            UPDATE categorias
            SET
              "vagas_reservadas_ativas" = GREATEST("vagas_reservadas_ativas" - 1, 0),
              "atualizado_em" = CURRENT_TIMESTAMP
            WHERE id = ${inscricao.categoriaId}
          `;

          console.log(`[Job Expirar] Expirada: ${inscricao.id}`);

          // 3. Verificar se ha alguem na fila para esta categoria
          const proximoNaFila = await tx.fila.findFirst({
            where: {
              categoriaId: inscricao.categoriaId,
              status: 'AGUARDANDO',
            },
            orderBy: { criadoEm: 'asc' }, // FIFO
            include: {
              usuario: {
                select: {
                  email: true,
                  nome: true,
                }
              }
            }
          });

          if (proximoNaFila) {
            const tempoOfertaMin = parseInt(process.env.TEMPO_OFERTA_FILA_MINUTOS || '30');
            const ofertaExpira = new Date(Date.now() + tempoOfertaMin * 60 * 1000);

            await tx.fila.update({
              where: { id: proximoNaFila.id },
              data: {
                status: 'OFERTADO',
                vagaOferecidaEm: new Date(),
                ofertaExpiraEm: ofertaExpira,
                notificadoEm: new Date(),
              }
            });

            console.log(`[Job Expirar] Vaga oferecida para: ${proximoNaFila.usuario.email}`);

            // TODO: Enviar email/notificacao
          }
        });

        processadas++;
      } catch (error) {
        console.error(`[Job Expirar] Erro ao processar ${inscricao.id}:`, error);
        // Continua para proxima
      }
    }

    console.log(`[Job Expirar] ${processadas} reservas processadas`);
    return { processadas };

  } catch (error) {
    console.error('[Job Expirar] Erro geral:', error);
    return { processadas: 0, erro: error };
  }
}
