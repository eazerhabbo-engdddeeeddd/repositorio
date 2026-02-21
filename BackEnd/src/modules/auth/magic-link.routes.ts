import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { gerarMagicLink, consumirMagicLink } from './magic-link.service.js';
import { rateLimitCritico } from '../../middlewares/rate-limit.middleware.js';

const requestSchema = z.object({
  email: z.string().email('Email inválido'),
  redirect: z.string().optional(),
});

const consumeSchema = z.object({
  token: z.string().min(1, 'Token obrigatório'),
});

export async function magicLinkRoutes(app: FastifyInstance) {

  // ── POST /api/auth/magic-link/request ─────────────────────────────────────
  // Gera e envia magic link para o email informado.
  // Resposta sempre genérica — nunca revela se o email existe.
  app.post(
    '/magic-link/request',
    { config: rateLimitCritico.config },
    async (request, reply) => {
      try {
        const body = requestSchema.parse(request.body);

        const usuario = await prisma.usuario.findUnique({
          where: { email: body.email },
          select: { id: true, email: true, status: true },
        });

        if (usuario && usuario.status === 'ATIVO') {
          await gerarMagicLink(
            usuario.id,
            usuario.email,
            body.redirect,
            request.ip,
            request.headers['user-agent'] || 'unknown'
          );
        }
        // Se usuário não existe ou inativo: retornar mesmo 200 genérico

        return reply.send({
          message: 'Se o email estiver cadastrado, você receberá um link de acesso em breve.',
        });
      } catch (error) {
        if (error instanceof z.ZodError) {
          return reply.status(400).send({ error: 'Dados inválidos', details: error.errors });
        }
        console.error('[MagicLink] Erro no request:', error);
        return reply.status(500).send({ error: 'Erro interno do servidor' });
      }
    }
  );

  // ── POST /api/auth/magic-link/consume ─────────────────────────────────────
  // Consome o token, seta cookies de sessão e retorna { redirect, usuario }.
  // O frontend lê o token da querystring mas o envia via POST body —
  // evitando que o token apareça em logs de proxy/CDN.
  app.post(
    '/magic-link/consume',
    { config: rateLimitCritico.config },
    async (request, reply) => {
      try {
        const body = consumeSchema.parse(request.body);

        const resultado = await consumirMagicLink(
          body.token,
          reply,
          request.ip,
          request.headers['user-agent'] || 'unknown'
        );

        return reply.send({
          success: true,
          redirect: resultado.redirect,
          usuario: resultado.usuario,
        });
      } catch (error: any) {
        if (error instanceof z.ZodError) {
          return reply.status(400).send({ error: 'Dados inválidos', details: error.errors });
        }
        if (error.message === 'TOKEN_INVALIDO') {
          return reply.status(401).send({ error: 'Link inválido ou expirado', code: 'TOKEN_INVALIDO' });
        }
        console.error('[MagicLink] Erro no consume:', error);
        return reply.status(500).send({ error: 'Erro interno do servidor' });
      }
    }
  );
}
