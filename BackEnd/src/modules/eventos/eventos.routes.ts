import { FastifyInstance } from 'fastify';
import { prisma } from '../../config/database.js';

export async function eventosRoutes(app: FastifyInstance) {
  // GET /api/eventos - Listar eventos publicos
  app.get('/', async (request, reply) => {
    const eventos = await prisma.evento.findMany({
      where: {
        status: {
          in: ['PUBLICADO', 'INSCRICOES_ABERTAS'],
        },
      },
      select: {
        id: true,
        titulo: true,
        slug: true,
        descricao: true,
        dataEvento: true,
        horarioLargada: true,
        localNome: true,
        cidade: true,
        estado: true,
        imagemCapa: true,
        status: true,
        destaque: true,
        categorias: {
          select: {
            id: true,
            nome: true,
            distancia: true,
            vagasTotal: true,
            vagasOcupadas: true,
          },
          where: {
            ativo: true,
          },
        },
        lotes: {
          select: {
            id: true,
            nome: true,
            valor: true,
            dataInicio: true,
            dataFim: true,
            status: true,
          },
          where: {
            status: 'ATIVO',
          },
          orderBy: {
            ordem: 'asc',
          },
          take: 1,
        },
      },
      orderBy: [
        { destaque: 'desc' },
        { dataEvento: 'asc' },
      ],
    });

    return { eventos };
  });

  // GET /api/eventos/:slug - Detalhes do evento
  app.get<{ Params: { slug: string } }>('/:slug', async (request, reply) => {
    const { slug } = request.params;

    const evento = await prisma.evento.findUnique({
      where: { slug },
      include: {
        categorias: {
          where: { ativo: true },
          orderBy: { ordem: 'asc' },
        },
        lotes: {
          orderBy: { ordem: 'asc' },
        },
      },
    });

    if (!evento) {
      return reply.status(404).send({
        error: 'Evento nao encontrado',
      });
    }

    return { evento };
  });

  // POST /api/eventos - Criar evento (admin)
  app.post('/', async (request, reply) => {
    // TODO: Implementar criacao de evento
    return reply.status(501).send({
      message: 'Criar evento - Em desenvolvimento',
    });
  });

  // PUT /api/eventos/:id - Atualizar evento (admin)
  app.put<{ Params: { id: string } }>('/:id', async (request, reply) => {
    // TODO: Implementar atualizacao de evento
    return reply.status(501).send({
      message: 'Atualizar evento - Em desenvolvimento',
    });
  });

  // DELETE /api/eventos/:id - Deletar evento (admin)
  app.delete<{ Params: { id: string } }>('/:id', async (request, reply) => {
    // TODO: Implementar delecao de evento
    return reply.status(501).send({
      message: 'Deletar evento - Em desenvolvimento',
    });
  });
}
