import { prisma } from '../../config/database.js';
import { generateAccessToken, generateRefreshToken } from '../../utils/jwt.js';
import { hashToken, generateJti } from '../../utils/crypto.js';
import { getCookieOptions } from './cookies.js';
import { env } from '../../config/env.js';

/**
 * Emite um par de tokens (access + refresh) e seta os cookies HttpOnly.
 * Reutilizado por: login, magic link consume.
 */
export async function emitirSessao(
  reply: any,
  usuario: { id: string; tipo: string },
  manterConectado: boolean,
  ip: string,
  userAgent: string
) {
  const ttlDays = manterConectado
    ? env.REFRESH_TOKEN_TTL_DAYS_PERSIST
    : env.REFRESH_TOKEN_TTL_DAYS_TEMP;

  const jti = generateJti();
  const accessToken = generateAccessToken({ sub: usuario.id, tipo: usuario.tipo });
  const refreshToken = generateRefreshToken({ sub: usuario.id, tipo: usuario.tipo, jti }, ttlDays);

  await prisma.sessao.create({
    data: {
      usuarioId: usuario.id,
      tokenHash: hashToken(refreshToken),
      jti,
      ipAddress: ip,
      userAgent,
      expiresEm: new Date(Date.now() + ttlDays * 24 * 60 * 60 * 1000),
    },
  });

  reply.setCookie(
    env.COOKIE_NAME_ACCESS,
    accessToken,
    getCookieOptions(env.ACCESS_TOKEN_TTL_MIN * 60)
  );
  reply.setCookie(
    env.COOKIE_NAME_REFRESH,
    refreshToken,
    getCookieOptions(ttlDays * 24 * 60 * 60)
  );
}
