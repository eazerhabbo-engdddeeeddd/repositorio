import { prisma } from '../config/database.js';
import { cacheService } from './cache.service.js';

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
   * Liberar vaga reservada (quando reserva expira ou e cancelada).
   * Aceita um cliente de transação opcional para ser executado dentro de uma tx maior.
   */
  async liberarVagaReservada(categoriaId: string, tx?: TxClient): Promise<void> {
    try {
      const client = tx ?? prisma;
      await client.$executeRaw`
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
   * Cancelar inscricao confirmada (libera vaga confirmada).
   * Aceita um cliente de transação opcional para ser executado dentro de uma tx maior.
   */
  async cancelarInscricaoConfirmada(categoriaId: string, tx?: TxClient): Promise<void> {
    try {
      const client = tx ?? prisma;
      await client.$executeRaw`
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
   * Verifica se a categoria esgotou e, se sim, fecha-a (ativo: false).
   * Se todas as categorias do evento estiverem fechadas, marca evento como INSCRICOES_ESGOTADAS.
   * Deve ser chamado após confirmarInscricao.
   */
  async verificarEFecharCategoria(categoriaId: string, eventoId: string): Promise<void> {
    try {
      const cat = await prisma.categoria.findUnique({
        where: { id: categoriaId },
        select: { vagasTotal: true, vagasConfirmadas: true, ativo: true },
      });

      // Sem limite ou já fechada: nada a fazer
      if (!cat || !cat.ativo || cat.vagasTotal == null) return;
      if (cat.vagasConfirmadas < cat.vagasTotal) return;

      // Fechar categoria
      await prisma.categoria.update({
        where: { id: categoriaId },
        data: { ativo: false },
      });
      console.log(`[Capacidade] Categoria ${categoriaId} esgotada — fechada automaticamente`);

      // Verificar se todas as categorias do evento estão fechadas
      const abertasCount = await prisma.categoria.count({
        where: { eventoId, ativo: true },
      });

      if (abertasCount === 0) {
        const evento = await prisma.evento.findUnique({
          where: { id: eventoId },
          select: { status: true, slug: true },
        });
        const statusQueAceitam = ['INSCRICOES_ABERTAS', 'PRE_VENDA', 'ULTIMAS_UNIDADES'];
        if (evento && statusQueAceitam.includes(evento.status)) {
          await prisma.evento.update({
            where: { id: eventoId },
            data: { status: 'INSCRICOES_ESGOTADAS' },
          });
          await cacheService.del('eventos:publicos').catch(() => {});
          if (evento.slug) await cacheService.del(`evento:slug:${evento.slug}`).catch(() => {});
          console.log(`[Capacidade] Evento ${eventoId} — todas categorias esgotadas → INSCRICOES_ESGOTADAS`);
        }
      }
    } catch (error) {
      console.error('[Capacidade] Erro em verificarEFecharCategoria:', error);
    }
  }

  /**
   * Verifica se a categoria pode ser reaberta após cancelamento de inscrição confirmada.
   * Se o evento estava INSCRICOES_ESGOTADAS e ao menos uma categoria foi reaberta, volta para INSCRICOES_ABERTAS.
   * Deve ser chamado após cancelarInscricaoConfirmada.
   */
  async verificarEReaverturaCategoria(categoriaId: string, eventoId: string): Promise<void> {
    try {
      const cat = await prisma.categoria.findUnique({
        where: { id: categoriaId },
        select: { vagasTotal: true, vagasConfirmadas: true, ativo: true },
      });

      if (!cat) return;

      // Só reabre se estava fechada E agora tem vaga
      const temVaga = cat.vagasTotal == null || cat.vagasConfirmadas < cat.vagasTotal;
      if (cat.ativo || !temVaga) return;

      // Reabrir categoria
      await prisma.categoria.update({
        where: { id: categoriaId },
        data: { ativo: true },
      });
      console.log(`[Capacidade] Categoria ${categoriaId} reaberta automaticamente`);

      // Se o evento estava esgotado, reabrir
      const evento = await prisma.evento.findUnique({
        where: { id: eventoId },
        select: { status: true, slug: true },
      });
      if (evento && evento.status === 'INSCRICOES_ESGOTADAS') {
        await prisma.evento.update({
          where: { id: eventoId },
          data: { status: 'INSCRICOES_ABERTAS' },
        });
        await cacheService.del('eventos:publicos').catch(() => {});
        if (evento.slug) await cacheService.del(`evento:slug:${evento.slug}`).catch(() => {});
        console.log(`[Capacidade] Evento ${eventoId} reaberto → INSCRICOES_ABERTAS`);
      }
    } catch (error) {
      console.error('[Capacidade] Erro em verificarEReaverturaCategoria:', error);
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
    // Lê do primário quando disponível, senão usa o cliente padrão.
    // A reserva atômica (reservarVagaAtomica) é a verdadeira guarda — este check é apenas para UX.
    const db = typeof (prisma as any).$primary === 'function'
      ? (prisma as any).$primary()
      : prisma;
    const categoria = await db.categoria.findUnique({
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
