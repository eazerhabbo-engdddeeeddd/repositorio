import { FastifyInstance } from 'fastify';
import { OAuth2Client } from 'google-auth-library';
import { prisma } from '../../config/database.js';
import { emitirSessao } from './session.service.js';
import { env } from '../../config/env.js';
import crypto from 'node:crypto';

// ─── STATE helpers (anti-CSRF via HMAC) ──────────────────────────────────────

function criarState(mode: string, redirect: string): string {
  const payload = {
    mode,
    redirect,
    nonce: crypto.randomBytes(8).toString('hex'),
    exp: Date.now() + 10 * 60 * 1000,
  };
  const json = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', env.JWT_ACCESS_SECRET)
    .update(json)
    .digest('base64url');
  return `${json}.${sig}`;
}

function validarState(state: string): { mode: string; redirect: string } | null {
  try {
    const dotIndex = state.lastIndexOf('.');
    if (dotIndex < 0) return null;
    const json = state.slice(0, dotIndex);
    const sig = state.slice(dotIndex + 1);
    const expected = crypto
      .createHmac('sha256', env.JWT_ACCESS_SECRET)
      .update(json)
      .digest('base64url');
    if (sig !== expected) return null;
    const payload = JSON.parse(Buffer.from(json, 'base64url').toString());
    if (Date.now() > payload.exp) return null;
    return { mode: payload.mode, redirect: payload.redirect };
  } catch {
    return null;
  }
}

// ─── Routes ──────────────────────────────────────────────────────────────────

export async function googleRoutes(app: FastifyInstance) {
  const client = new OAuth2Client(
    env.GOOGLE_CLIENT_ID,
    env.GOOGLE_CLIENT_SECRET,
    env.GOOGLE_CALLBACK_URL,
  );

  // GET /api/auth/google?mode=login|cadastro&redirect=/path
  app.get('/google', async (request, reply) => {
    const { mode = 'login', redirect = '' } = request.query as {
      mode?: string;
      redirect?: string;
    };
    const state = criarState(mode, redirect);
    const url = client.generateAuthUrl({
      access_type: 'offline',
      scope: ['openid', 'email', 'profile'],
      state,
      prompt: 'select_account',
    });
    return reply.redirect(url);
  });

  // GET /api/auth/google/callback
  app.get('/google/callback', async (request, reply) => {
    const { code, state, error } = request.query as {
      code?: string;
      state?: string;
      error?: string;
    };
    const frontendUrl = env.FRONTEND_URL ?? 'http://localhost:3000';

    if (error || !code || !state) {
      return reply.redirect(`${frontendUrl}/login?erro=google_cancelado`);
    }

    const stateData = validarState(state);
    if (!stateData) {
      return reply.redirect(`${frontendUrl}/login?erro=state_invalido`);
    }

    let googleUser: {
      sub: string;
      email: string;
      name: string;
      picture?: string;
      email_verified: boolean;
    };

    try {
      const { tokens } = await client.getToken(code);
      client.setCredentials(tokens);
      const ticket = await client.verifyIdToken({
        idToken: tokens.id_token!,
        audience: env.GOOGLE_CLIENT_ID,
      });
      const payload = ticket.getPayload()!;
      googleUser = {
        sub: payload.sub,
        email: payload.email!,
        name: payload.name ?? payload.email!,
        picture: payload.picture,
        email_verified: payload.email_verified ?? false,
      };
    } catch {
      return reply.redirect(`${frontendUrl}/login?erro=google_falhou`);
    }

    if (!googleUser.email_verified) {
      return reply.redirect(`${frontendUrl}/login?erro=email_nao_verificado`);
    }

    try {
      // Buscar usuário existente por googleId ou email
      let usuario = await prisma.usuario.findFirst({
        where: {
          OR: [
            { googleId: googleUser.sub },
            { email: googleUser.email },
          ],
        },
        select: { id: true, tipo: true, status: true, googleId: true, nome: true },
      });

      if (!usuario) {
        // Novo usuário — criar sem CPF e sem senha
        usuario = await prisma.usuario.create({
          data: {
            nome: googleUser.name,
            email: googleUser.email,
            googleId: googleUser.sub,
            emailVerificado: true,
            avatar: googleUser.picture ?? null,
            cpf: null,
            senha: null,
          },
          select: { id: true, tipo: true, status: true, googleId: true, nome: true },
        });
      } else if (!usuario.googleId) {
        // Conta existente pelo email — vincular googleId
        await prisma.usuario.update({
          where: { id: usuario.id },
          data: {
            googleId: googleUser.sub,
            emailVerificado: true,
            ...(googleUser.picture ? { avatar: googleUser.picture } : {}),
          },
        });
      }

      if (usuario.status !== 'ATIVO') {
        return reply.redirect(`${frontendUrl}/login?erro=conta_bloqueada`);
      }

      const ip = request.ip;
      const userAgent = request.headers['user-agent'] ?? 'unknown';

      // emitirSessao(reply, usuario, manterConectado, ip, userAgent)
      await emitirSessao(reply, { id: usuario.id, tipo: usuario.tipo }, true, ip, userAgent);

      const redirectPath =
        stateData.redirect ||
        (usuario.tipo === 'ADMIN'
          ? '/admin'
          : usuario.tipo === 'DEV'
          ? '/dev/overview'
          : '/atleta');

      return reply.redirect(`${frontendUrl}${redirectPath}`);
    } catch (err) {
      console.error('[Google OAuth] Error:', err);
      return reply.redirect(`${frontendUrl}/login?erro=interno`);
    }
  });
}
