import { FastifyInstance } from 'fastify';
import { prisma } from '../../config/database.js';

export async function usuariosRoutes(app: FastifyInstance) {
  // GET /api/usuarios - Listar usuarios (admin)
  app.get('/', async (request, reply) => {
    const usuarios = await prisma.usuario.findMany({
      select: {
        id: true,
        nome: true,
        email: true,
        cpf: true,
        telefone: true,
        tipo: true,
        status: true,
        cidade: true,
        estado: true,
        criadoEm: true,
      },
      orderBy: {
        criadoEm: 'desc',
      },
    });

    return { usuarios };
  });

  // GET /api/usuarios/me - Dados do usuario logado
  app.get('/me', async (request, reply) => {
    // TODO: Implementar com autenticacao
    return reply.status(501).send({
      message: 'Perfil - Em desenvolvimento',
    });
  });

  // PUT /api/usuarios/me - Atualizar perfil
  app.put('/me', async (request, reply) => {
    // TODO: Implementar com autenticacao
    return reply.status(501).send({
      message: 'Atualizar perfil - Em desenvolvimento',
    });
  });

  // GET /api/usuarios/:id - Buscar usuario por ID (admin)
  app.get<{ Params: { id: string } }>('/:id', async (request, reply) => {
    const { id } = request.params;

    const usuario = await prisma.usuario.findUnique({
      where: { id },
      select: {
        id: true,
        nome: true,
        email: true,
        cpf: true,
        telefone: true,
        tipo: true,
        status: true,
        dataNascimento: true,
        sexo: true,
        cidade: true,
        estado: true,
        equipe: true,
        pcd: true,
        tipoPcd: true,
        criadoEm: true,
        ultimoAcesso: true,
        _count: {
          select: {
            inscricoes: true,
          },
        },
      },
    });

    if (!usuario) {
      return reply.status(404).send({
        error: 'Usuario nao encontrado',
      });
    }

    return { usuario };
  });
}
