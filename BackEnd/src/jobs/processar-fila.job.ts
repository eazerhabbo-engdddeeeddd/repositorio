import { prisma } from '../config/database.js';

// ============================================
// JOB: PROCESSAR FILA (Expirar ofertas nao aceitas)
// ============================================

/**
 * Expira ofertas de vaga que nao foram aceitas no prazo.
 * Roda a cada 5 minutos.
 */
export async function processarFilaJob() {
  try {
    const agora = new Date();

    console.log('[Job Fila] Buscando ofertas expiradas...');

    const ofertasExpiradas = await prisma.fila.findMany({
      where: {
        status: 'OFERTADO',
        ofertaExpiraEm: {
          lt: agora
        }
      },
      include: {
        categoria: {
          select: { id: true, nome: true }
        }
      }
    });

    if (ofertasExpiradas.length === 0) {
      return { processadas: 0 };
    }

    console.log(`[Job Fila] Expirando ${ofertasExpiradas.length} ofertas`);

    // Marcar como expiradas
    await prisma.fila.updateMany({
      where: {
        id: {
          in: ofertasExpiradas.map(o => o.id)
        }
      },
      data: {
        status: 'EXPIRADO'
      }
    });

    // Para cada categoria com oferta expirada, oferecer para proximo da fila
    const categoriasAfetadas = [...new Set(ofertasExpiradas.map(o => o.categoriaId))];

    for (const categoriaId of categoriasAfetadas) {
      try {
        // Buscar proximo da fila
        const proximoNaFila = await prisma.fila.findFirst({
          where: {
            categoriaId,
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

          await prisma.fila.update({
            where: { id: proximoNaFila.id },
            data: {
              status: 'OFERTADO',
              vagaOferecidaEm: new Date(),
              ofertaExpiraEm: ofertaExpira,
              notificadoEm: new Date(),
            }
          });

          console.log(`[Job Fila] Vaga oferecida para: ${proximoNaFila.usuario.email} (categoria: ${categoriaId})`);

          // TODO: Enviar email/notificacao
        }
      } catch (error) {
        console.error(`[Job Fila] Erro ao processar categoria ${categoriaId}:`, error);
      }
    }

    console.log('[Job Fila] Ofertas expiradas processadas');
    return { processadas: ofertasExpiradas.length };

  } catch (error) {
    console.error('[Job Fila] Erro:', error);
    return { processadas: 0, erro: error };
  }
}
