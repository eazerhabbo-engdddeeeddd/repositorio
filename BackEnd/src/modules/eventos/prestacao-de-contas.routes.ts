import { FastifyInstance } from 'fastify';
import { prisma } from '../../config/database.js';
import { adminMiddleware } from '../../middlewares/auth.middleware.js';

function maskCpf(cpf: string): string {
  const digits = cpf.replace(/\D/g, '');
  if (digits.length !== 11) return cpf;
  return `***.***.***-${digits.slice(9)}`;
}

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

      const [inscricoes, itensKitRaw] = await Promise.all([
        prisma.inscricao.findMany({
          where: { eventoId: id, status: 'CONFIRMADA' },
          orderBy: [{ numero: 'asc' }],
          select: {
            id: true,
            numero: true,
            nomeAtleta: true,
            cpf: true,
            colaboradorPdvId: true,
            valorFinal: true,
            confirmadaEm: true,
            categoria: { select: { nome: true } },
            pagamentos: {
              where: { status: 'APROVADO' },
              select: { metodoPagamento: true },
            },
          },
        }),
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

      // Revenue summary
      const totalInscritos = inscricoes.length;
      const totalFaturadoBruto = inscricoes
        .filter((i) => i.valorFinal > 0 && i.pagamentos.length > 0)
        .reduce((sum, i) => sum + i.valorFinal, 0);

      // Inscritos list — CPF masked for LGPD compliance
      const inscritos = inscricoes.map((i) => ({
        numero: i.numero ?? null,
        nomeAtleta: i.nomeAtleta,
        cpf: maskCpf(i.cpf),
        categoriaNome: i.categoria.nome,
        valorFinal: i.valorFinal,
        metodoPagamento: i.pagamentos[0]?.metodoPagamento ?? null,
        confirmadaEm: i.confirmadaEm?.toISOString() ?? null,
        isPdv: i.colaboradorPdvId !== null,
      }));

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
        inscritos,
      });
    },
  );
}
