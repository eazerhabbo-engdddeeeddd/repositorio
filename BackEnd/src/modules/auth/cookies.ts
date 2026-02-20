import { env } from '../../config/env.js';

type SameSite = 'lax' | 'strict' | 'none';

/**
 * Opções base para cookies HttpOnly.
 * IMPORTANTE: clearCookie deve usar as mesmas options (sem maxAge),
 * caso contrário o browser ignora a remoção.
 */
function baseOptions() {
  return {
    httpOnly: true,
    path: '/',
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAMESITE as SameSite,
    domain: env.COOKIE_DOMAIN || undefined,
  };
}

/** Opções para setCookie — inclui maxAge em segundos */
export function getCookieOptions(maxAgeSeconds: number) {
  return {
    ...baseOptions(),
    maxAge: maxAgeSeconds,
  };
}

/** Opções para clearCookie — mesmas options, sem maxAge */
export function getClearCookieOptions() {
  return baseOptions();
}
