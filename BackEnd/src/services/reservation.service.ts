import { prisma } from '../config/database.js';

// Tipo compatível com o cliente de transação do Prisma ($transaction callback)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TxClient = any;

// ============================================
// RESERVATION SERVICE (ATOMIC UPDATES)
// Resolve o problema de overselling com UPDATE condicional
// ============================================

export class ReservationService {

  /**
   * RESERVA ATOMICA DE VAGA (O(1) - SEM RACE CONDITION)
   *
   * Esta funcao usa UPDATE condicional atomico do PostgreSQL.
   * E impossivel ter overselling porque:
   * 1. Uma unica query decide se tem vaga
   * 2. O banco garante atomicidade (ACID)
   * 3. Nao fazemos contagem lenta de inscricoes
   */
  async reservarVagaAtomica(categoriaId: string): Promise<boolean> {
    try {
      // UPDATE ATOMICO COM CONDICAO
      // So incrementa se ainda tem vaga disponivel
      const resultado = await prisma.$executeRaw`
        UPDATE categorias
        SET
          "vagas_reservadas_ativas" = "vagas_reservadas_ativas" + 1
        WHERE
          id = ${categoriaId}
          AND (
            "vagas_total" IS NULL
            OR ("vagas_confirmadas" + "vagas_reservadas_ativas") < "vagas_total"
          )
      `;

      // resultado = 1 (sucesso) ou 0 (sem vaga)
      const sucesso = resultado > 0;

      if (sucesso) {
        console.log(`[Reserva Atomica] Vaga reservada na categoria ${categoriaId}`);
      } else {
        console.log(`[Reserva Atomica] SEM VAGAS na categoria ${categoriaId}`);
      }

      return sucesso;

    } catch (error) {
      console.error('[Reserva Atomica] Erro:', error);
      throw new Error('Erro ao reservar vaga');
    }
  }

  /**
   * Liberar vaga reservada (quando reserva expira ou e cancelada)
   */
  async liberarVagaReservada(categoriaId: string): Promise<void> {
    try {
      await prisma.$executeRaw`
        UPDATE categorias
        SET
          "vagas_reservadas_ativas" = GREATEST("vagas_reservadas_ativas" - 1, 0)
        WHERE id = ${categoriaId}
      `;

      console.log(`[Liberar Vaga] Vaga reservada liberada na categoria ${categoriaId}`);

    } catch (error) {
      console.error('[Liberar Vaga] Erro:', error);
      throw error;
    }
  }

  /**
   * Confirmar inscricao (move de reservada para confirmada).
   * Aceita um cliente de transação opcional para ser executado dentro de uma tx maior.
   */
  async confirmarInscricao(categoriaId: string, tx?: TxClient): Promise<void> {
    try {
      const client = tx ?? prisma;
      await client.$executeRaw`
        UPDATE categorias
        SET
          "vagas_reservadas_ativas" = GREATEST("vagas_reservadas_ativas" - 1, 0),
          "vagas_confirmadas" = "vagas_confirmadas" + 1,
          "vagas_ocupadas" = "vagas_ocupadas" + 1
        WHERE id = ${categoriaId}
      `;

      console.log(`[Confirmar] Inscricao confirmada na categoria ${categoriaId}`);

    } catch (error) {
      console.error('[Confirmar] Erro:', error);
      throw error;
    }
  }

  /**
   * Cancelar inscricao confirmada (libera vaga confirmada)
   */
  async cancelarInscricaoConfirmada(categoriaId: string): Promise<void> {
    try {
      await prisma.$executeRaw`
        UPDATE categorias
        SET
          "vagas_confirmadas" = GREATEST("vagas_confirmadas" - 1, 0),
          "vagas_ocupadas" = GREATEST("vagas_ocupadas" - 1, 0)
        WHERE id = ${categoriaId}
      `;

      console.log(`[Cancelar] Inscricao cancelada na categoria ${categoriaId}`);

    } catch (error) {
      console.error('[Cancelar] Erro:', error);
      throw error;
    }
  }

  /**
   * Verificar disponibilidade de vagas
   */
  async verificarDisponibilidade(categoriaId: string): Promise<{
    disponivel: boolean;
    vagasTotal: number;
    vagasConfirmadas: number;
    vagasReservadasAtivas: number;
    vagasDisponiveis: number;
  }> {
    const categoria = await (prisma as any).$primary().categoria.findUnique({
      where: { id: categoriaId },
      select: {
        vagasTotal: true,
        vagasConfirmadas: true,
        vagasReservadasAtivas: true,
      }
    });

    if (!categoria || !categoria.vagasTotal) {
      return {
        disponivel: true,  // Sem limite de vagas
        vagasTotal: 0,
        vagasConfirmadas: 0,
        vagasReservadasAtivas: 0,
        vagasDisponiveis: 999999,
      };
    }

    const ocupadas = categoria.vagasConfirmadas + categoria.vagasReservadasAtivas;
    const disponiveis = Math.max(0, categoria.vagasTotal - ocupadas);

    return {
      disponivel: disponiveis > 0,
      vagasTotal: categoria.vagasTotal,
      vagasConfirmadas: categoria.vagasConfirmadas,
      vagasReservadasAtivas: categoria.vagasReservadasAtivas,
      vagasDisponiveis: disponiveis,
    };
  }
}

export const reservationService = new ReservationService();
