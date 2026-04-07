import { FastifyInstance } from 'fastify';
import { prisma } from '../../config/database.js';
import { adminMiddleware } from '../../middlewares/auth.middleware.js';

export async function prestacaoDeContasRoutes(app: FastifyInstance) {
  app.get(
    '/:id/prestacao-de-contas',
    { preHandler: adminMiddleware },
    async (request, reply) => {
      const { id } = request.params as { id: string };

      const evento = await prisma.evento.findUnique({
        where: { id },
        select: {
          id: true,
          titulo: true,
          dataEvento: true,
          cidade: true,
          estado: true,
        },
      });

      if (!evento) {
        return reply.status(404).send({ error: 'Evento não encontrado', statusCode: 404 });
      }

      const [totalInscritos, aggrPagamentos, itensKitRaw] = await Promise.all([
        // Contagem de inscrições confirmadas
        prisma.inscricao.count({
          where: { eventoId: id, status: 'CONFIRMADA' },
        }),

        // Soma direta dos pagamentos aprovados do evento
        prisma.pagamento.aggregate({
          where: {
            status: 'APROVADO',
            OR: [
              { inscricao: { eventoId: id } },
              { pedido:    { eventoId: id } },
            ],
          },
          _sum: { valor: true },
        }),

        // Itens do kit
        prisma.itemKit.findMany({
          where: { kit: { eventoId: id } },
          select: {
            id: true,
            nome: true,
            isOpcional: true,
            preco: true,
            ordem: true,
            inscricoes: {
              where: { inscricao: { eventoId: id, status: 'CONFIRMADA' } },
              select: {
                id: true,
                inscricao: {
                  select: {
                    colaboradorPdvId: true,
                    pagamentos: {
                      where: { status: 'APROVADO' },
                      select: { id: true },
                    },
                  },
                },
              },
            },
          },
          orderBy: [{ isOpcional: 'asc' }, { ordem: 'asc' }],
        }),
      ]);

      const totalFaturadoBruto = aggrPagamentos._sum.valor ?? 0;

      // Kit items — only those with at least one confirmed selection
      // receitaTotal counts only inscriptions paid via gateway (not manual/PDV)
      const itensKit = itensKitRaw
        .filter((item) => item.inscricoes.length > 0)
        .map((item) => {
          const quantidadePaga = item.inscricoes.filter(
            (sel) =>
              sel.inscricao.colaboradorPdvId === null &&
              sel.inscricao.pagamentos.length > 0,
          ).length;
          return {
            nome: item.nome,
            isOpcional: item.isOpcional,
            preco: item.preco ?? null,
            quantidade: item.inscricoes.length,
            receitaTotal: item.preco ? item.preco * quantidadePaga : 0,
          };
        });

      return reply.send({
        evento: {
          id: evento.id,
          titulo: evento.titulo,
          dataEvento: evento.dataEvento?.toISOString() ?? null,
          cidade: evento.cidade,
          estado: evento.estado,
        },
        geradoEm: new Date().toISOString(),
        resumo: {
          totalInscritos,
          totalFaturadoBruto,
        },
        itensKit,
      });
    },
  );
}
