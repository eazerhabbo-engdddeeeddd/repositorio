import { prisma } from '../config/database.js';
import { cacheService } from './cache.service.js';

type TxClient = any; // eslint-disable-line @typescript-eslint/no-explicit-any

// ============================================
// RESERVATION SERVICE — Kit-level atomic slot tracking
// ============================================

export class ReservationService {

  async reservarVagaAtomica(kitId: string | null): Promise<boolean> {
    if (!kitId) return true; // sem kit = sem limite de vagas

    try {
      const resultado = await prisma.$executeRaw`
        UPDATE kits
        SET "vagas_reservadas_ativas" = "vagas_reservadas_ativas" + 1
        WHERE
          id = ${kitId}
          AND ativo = true
          AND (
            quantidade IS NULL
            OR ("vagas_confirmadas" + "vagas_reservadas_ativas") < quantidade
          )
      `;

      const sucesso = resultado > 0;
      if (sucesso) {
        console.log(`[Reserva Atomica] Vaga reservada no kit ${kitId}`);
      } else {
        console.log(`[Reserva Atomica] SEM VAGAS no kit ${kitId}`);
      }
      return sucesso;

    } catch (error) {
      console.error('[Reserva Atomica] Erro:', error);
      throw new Error('Erro ao reservar vaga');
    }
  }

  async liberarVagaReservada(kitId: string | null, tx?: TxClient): Promise<void> {
    if (!kitId) return;

    try {
      const client = tx ?? prisma;
      await client.$executeRaw`
        UPDATE kits
        SET "vagas_reservadas_ativas" = GREATEST("vagas_reservadas_ativas" - 1, 0)
        WHERE id = ${kitId}
      `;
      console.log(`[Liberar Vaga] Vaga reservada liberada no kit ${kitId}`);
    } catch (error) {
      console.error('[Liberar Vaga] Erro:', error);
      throw error;
    }
  }

  async confirmarInscricao(kitId: string | null, tx?: TxClient): Promise<void> {
    if (!kitId) return;

    try {
      const client = tx ?? prisma;
      await client.$executeRaw`
        UPDATE kits
        SET
          "vagas_reservadas_ativas" = GREATEST("vagas_reservadas_ativas" - 1, 0),
          "vagas_confirmadas" = "vagas_confirmadas" + 1,
          "vagas_ocupadas" = "vagas_ocupadas" + 1
        WHERE id = ${kitId}
      `;
      console.log(`[Confirmar] Inscricao confirmada no kit ${kitId}`);
    } catch (error) {
      console.error('[Confirmar] Erro:', error);
      throw error;
    }
  }

  async cancelarInscricaoConfirmada(kitId: string | null, tx?: TxClient): Promise<void> {
    if (!kitId) return;

    try {
      const client = tx ?? prisma;
      await client.$executeRaw`
        UPDATE kits
        SET
          "vagas_confirmadas" = GREATEST("vagas_confirmadas" - 1, 0),
          "vagas_ocupadas" = GREATEST("vagas_ocupadas" - 1, 0)
        WHERE id = ${kitId}
      `;
      console.log(`[Cancelar] Inscricao cancelada no kit ${kitId}`);
    } catch (error) {
      console.error('[Cancelar] Erro:', error);
      throw error;
    }
  }

  /**
   * Fecha o kit quando esgotado e, se necessário, fecha a categoria e o evento.
   * Chamado após confirmarInscricao.
   */
  async verificarEFecharKit(kitId: string | null, categoriaId: string, eventoId: string): Promise<void> {
    if (!kitId) return;

    try {
      const kit = await prisma.kit.findUnique({
        where: { id: kitId },
        select: { quantidade: true, vagasConfirmadas: true, ativo: true },
      });

      if (!kit || !kit.ativo || kit.quantidade == null) return;
      if (kit.vagasConfirmadas < kit.quantidade) return;

      await prisma.kit.update({ where: { id: kitId }, data: { ativo: false } });
      console.log(`[Capacidade] Kit ${kitId} esgotado — fechado automaticamente`);

      // Verificar se a categoria ainda tem kits ativos com vagas
      const kitsAtivos = await prisma.kitCategoria.count({
        where: { categoriaId, kit: { ativo: true } },
      });

      if (kitsAtivos === 0) {
        await prisma.categoria.update({ where: { id: categoriaId }, data: { ativo: false } });
        console.log(`[Capacidade] Categoria ${categoriaId} sem kits disponíveis — fechada`);
      }

      const abertasCount = await prisma.categoria.count({ where: { eventoId, ativo: true } });
      if (abertasCount === 0) {
        const evento = await prisma.evento.findUnique({
          where: { id: eventoId },
          select: { status: true, slug: true },
        });
        const statusQueAceitam = ['INSCRICOES_ABERTAS', 'PRE_VENDA', 'ULTIMAS_UNIDADES'];
        if (evento && statusQueAceitam.includes(evento.status)) {
          await prisma.evento.update({
            where: { id: eventoId },
            data: { status: 'INSCRICOES_ENCERRADAS' },
          });
          await cacheService.del('eventos:publicos').catch(() => {});
          if (evento.slug) await cacheService.del(`evento:slug:${evento.slug}`).catch(() => {});
          console.log(`[Capacidade] Evento ${eventoId} — todas categorias esgotadas → INSCRICOES_ENCERRADAS`);
        }
      }
    } catch (error) {
      console.error('[Capacidade] Erro em verificarEFecharKit:', error);
    }
  }

  /**
   * Reabre o kit após cancelamento se houver vagas disponíveis.
   * Chamado após cancelarInscricaoConfirmada.
   */
  async verificarEReaverturaKit(kitId: string | null, categoriaId: string): Promise<void> {
    if (!kitId) return;

    try {
      const kit = await prisma.kit.findUnique({
        where: { id: kitId },
        select: { quantidade: true, vagasConfirmadas: true, ativo: true },
      });

      if (!kit) return;
      const temVaga = kit.quantidade == null || kit.vagasConfirmadas < kit.quantidade;
      if (kit.ativo || !temVaga) return;

      await prisma.kit.update({ where: { id: kitId }, data: { ativo: true } });
      console.log(`[Capacidade] Kit ${kitId} reaberto automaticamente`);

      // Reabrir a categoria se estava fechada
      await prisma.categoria.update({ where: { id: categoriaId }, data: { ativo: true } });
    } catch (error) {
      console.error('[Capacidade] Erro em verificarEReaverturaKit:', error);
    }
  }

  async verificarDisponibilidade(kitId: string | null): Promise<{
    disponivel: boolean;
    vagasTotal: number;
    vagasConfirmadas: number;
    vagasReservadasAtivas: number;
    vagasDisponiveis: number;
  }> {
    if (!kitId) {
      return { disponivel: true, vagasTotal: 0, vagasConfirmadas: 0, vagasReservadasAtivas: 0, vagasDisponiveis: 999999 };
    }

    const db = typeof (prisma as any).$primary === 'function' ? (prisma as any).$primary() : prisma;
    const kit = await db.kit.findUnique({
      where: { id: kitId },
      select: { quantidade: true, vagasConfirmadas: true, vagasReservadasAtivas: true },
    });

    if (!kit || !kit.quantidade) {
      return { disponivel: true, vagasTotal: 0, vagasConfirmadas: 0, vagasReservadasAtivas: 0, vagasDisponiveis: 999999 };
    }

    const ocupadas = kit.vagasConfirmadas + kit.vagasReservadasAtivas;
    const disponiveis = Math.max(0, kit.quantidade - ocupadas);

    return {
      disponivel: disponiveis > 0,
      vagasTotal: kit.quantidade,
      vagasConfirmadas: kit.vagasConfirmadas,
      vagasReservadasAtivas: kit.vagasReservadasAtivas,
      vagasDisponiveis: disponiveis,
    };
  }
}

export const reservationService = new ReservationService();
