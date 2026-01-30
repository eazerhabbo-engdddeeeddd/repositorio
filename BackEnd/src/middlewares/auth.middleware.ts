import { FastifyRequest, FastifyReply } from 'fastify';
import { verifyToken } from '../utils/jwt.js';
import { prisma } from '../config/database.js';

declare module 'fastify' {
  interface FastifyRequest {
    usuario?: {
      id: string;
      email: string;
      nome: string;
      tipo: string;
    };
  }
}

export async function authMiddleware(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const authHeader = request.headers.authorization;

  if (!authHeader) {
    return reply.status(401).send({
      error: 'Token nao fornecido',
      statusCode: 401,
    });
  }

  const [, token] = authHeader.split(' ');

  if (!token) {
    return reply.status(401).send({
      error: 'Token mal formatado',
      statusCode: 401,
    });
  }

  try {
    const payload = verifyToken(token);

    const usuario = await prisma.usuario.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        nome: true,
        tipo: true,
        status: true,
      },
    });

    if (!usuario) {
      return reply.status(401).send({
        error: 'Usuario nao encontrado',
        statusCode: 401,
      });
    }

    if (usuario.status !== 'ATIVO') {
      return reply.status(401).send({
        error: 'Usuario inativo ou bloqueado',
        statusCode: 401,
      });
    }

    request.usuario = usuario;
  } catch (error) {
    return reply.status(401).send({
      error: 'Token invalido ou expirado',
      statusCode: 401,
    });
  }
}

export async function adminMiddleware(
  request: FastifyRequest,
  reply: FastifyReply
) {
  // Primeiro verifica autenticacao
  await authMiddleware(request, reply);

  // Depois verifica se e admin
  if (request.usuario?.tipo !== 'ADMIN') {
    return reply.status(403).send({
      error: 'Acesso negado. Apenas administradores.',
      statusCode: 403,
    });
  }
}
