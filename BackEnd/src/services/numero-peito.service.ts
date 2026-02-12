import { prisma } from '../config/database.js';

/**
 * Serviço para geração de número de peito com lock pessimista.
 *
 * Garante que não haverá números duplicados mesmo com múltiplas
 * confirmações simultâneas (webhook, polling, admin, cartão).
 */
export class NumeroPeitoService {

  /**
   * Gera o próximo número de peito para uma inscrição.
   *
   * Usa transação com FOR UPDATE para garantir que apenas um
   * processo por vez gere número para o mesmo evento.
   *
   * @param inscricaoId - ID da inscrição que receberá o número
   * @param eventoId - ID do evento
   * @returns O número gerado
   */
  async gerarNumero(inscricaoId: string, eventoId: string): Promise<number> {
    return await prisma.$transaction(async (tx) => {
      // 1. Buscar último número COM LOCK para evitar race condition
      // O FOR UPDATE trava as linhas até o fim da transação
      const resultado = await tx.$queryRaw<{ numero: number | null }[]>`
        SELECT numero
        FROM inscricoes
        WHERE evento_id = ${eventoId}
          AND numero IS NOT NULL
        ORDER BY numero DESC
        LIMIT 1
        FOR UPDATE
      `;

      const ultimoNumero = resultado[0]?.numero || 0;
      const proximoNumero = ultimoNumero + 1;

      // 2. Atualizar inscrição com o novo número
      await tx.inscricao.update({
        where: { id: inscricaoId },
        data: { numero: proximoNumero }
      });

      console.log(`[NumeroPeito] Inscricao ${inscricaoId} -> Numero #${proximoNumero}`);

      return proximoNumero;
    }, {
      // Isolamento Serializable garante consistência máxima
      isolationLevel: 'Serializable',
      // Timeout de 10 segundos para evitar deadlocks eternos
      timeout: 10000,
    });
  }

  /**
   * Verifica se uma inscrição já tem número de peito.
   */
  async temNumero(inscricaoId: string): Promise<boolean> {
    const inscricao = await prisma.inscricao.findUnique({
      where: { id: inscricaoId },
      select: { numero: true }
    });

    return inscricao?.numero !== null;
  }
}

export const numeroPeitoService = new NumeroPeitoService();
