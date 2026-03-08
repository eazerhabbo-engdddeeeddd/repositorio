import { FastifyRequest, FastifyReply } from 'fastify';
import { verifyAccessToken } from '../utils/jwt.js';
import { prisma } from '../config/database.js';
import { env } from '../config/env.js';
import { logSecurityEvent } from '../services/security.service.js';

declare module 'fastify' {
  interface FastifyRequest {
    usuario?: {
      id: string;
      email: string;
      nome: string;
      tipo: string;
      status: string;
    };
    colaboradorPdv?: {
      id: string;
      usuarioId: string;
    };
  }
}

export async function authMiddleware(
  request: FastifyRequest,
  reply: FastifyReply
) {
  // 1. Cookie HttpOnly (browser) — tem prioridade
  // 2. Authorization: Bearer <token> (Postman / testes)
  const cookies = (request as any).cookies;
  const accessToken =
    cookies?.[env.COOKIE_NAME_ACCESS] ??
    request.headers.authorization?.split(' ')[1];

  if (!accessToken) {
    return reply.status(401).send({ error: 'Não autenticado', statusCode: 401 });
  }

  try {
    const payload = verifyAccessToken(accessToken);

    const usuario = await prisma.usuario.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, nome: true, tipo: true, status: true },
    });

    if (!usuario) {
      return reply.status(401).send({ error: 'Usuário não encontrado', statusCode: 401 });
    }

    if (usuario.status !== 'ATIVO') {
      return reply.status(401).send({ error: 'Usuário inativo ou bloqueado', statusCode: 401 });
    }

    request.usuario = usuario;
  } catch {
    return reply.status(401).send({ error: 'Token inválido ou expirado', statusCode: 401 });
  }
}

export async function adminMiddleware(
  request: FastifyRequest,
  reply: FastifyReply
) {
  await authMiddleware(request, reply);

  if (reply.sent) return;

  if (request.usuario?.tipo !== 'ADMIN') {
    logSecurityEvent({ event: 'FORBIDDEN_ACCESS', ip: request.ip, userId: request.usuario?.id, userTipo: request.usuario?.tipo, route: request.url });
    return reply.status(403).send({
      error: 'Acesso negado. Apenas administradores.',
      statusCode: 403,
    });
  }
}

export async function colaboradorPdvMiddleware(
  request: FastifyRequest,
  reply: FastifyReply
) {
  await authMiddleware(request, reply);

  if (reply.sent) return;

  const colab = await prisma.colaboradorPdv.findUnique({
    where: { usuarioId: request.usuario!.id },
    select: { id: true, usuarioId: true },
  });

  if (!colab) {
    return reply.status(403).send({
      error: 'Acesso não autorizado. Você não é um colaborador PDV.',
      statusCode: 403,
    });
  }

  request.colaboradorPdv = colab;
}

export async function optionalAuthMiddleware(
  request: FastifyRequest,
  _reply: FastifyReply
) {
  const cookies = (request as any).cookies;
  const accessToken =
    cookies?.[env.COOKIE_NAME_ACCESS] ??
    request.headers.authorization?.split(' ')[1];

  if (!accessToken) return;

  try {
    const payload = verifyAccessToken(accessToken);
    const usuario = await prisma.usuario.findUnique({
      where: { id: payload.sub },
      select: { id: true, email: true, nome: true, tipo: true, status: true },
    });
    if (usuario?.status === 'ATIVO') request.usuario = usuario;
  } catch { /* token inválido ou expirado → ignora, continua como guest */ }
}

export async function devMiddleware(request: FastifyRequest, reply: FastifyReply) {
  await authMiddleware(request, reply);
  if (reply.sent) return;
  if (request.usuario?.tipo !== 'DEV') {
    logSecurityEvent({ event: 'FORBIDDEN_ACCESS', ip: request.ip, userId: request.usuario?.id, userTipo: request.usuario?.tipo, route: request.url });
    return reply.status(403).send({ error: 'Acesso restrito à área DEV.', statusCode: 403 });
  }
  // DEV_ACCESS não é registrado — ação interna
}
