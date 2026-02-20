import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

interface TokenPayload {
  sub: string;
  tipo: string;
}

interface RefreshTokenPayload {
  sub: string;
  tipo: string;
  jti: string;
}

// ─── Funções legadas (mantidas para compatibilidade) ─────────────────────────

export function generateToken(payload: TokenPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN,
  } as jwt.SignOptions);
}

export function verifyToken(token: string): TokenPayload {
  return jwt.verify(token, env.JWT_SECRET) as TokenPayload;
}

export function decodeToken(token: string): TokenPayload | null {
  try {
    return jwt.decode(token) as TokenPayload;
  } catch {
    return null;
  }
}

// ─── Access Token (15min, JWT_ACCESS_SECRET) ─────────────────────────────────

export function generateAccessToken(payload: TokenPayload): string {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: `${env.ACCESS_TOKEN_TTL_MIN}m`,
  } as jwt.SignOptions);
}

export function verifyAccessToken(token: string): TokenPayload {
  return jwt.verify(token, env.JWT_ACCESS_SECRET) as TokenPayload;
}

// ─── Refresh Token (1d ou 30d, JWT_REFRESH_SECRET) ───────────────────────────

export function generateRefreshToken(
  payload: RefreshTokenPayload,
  ttlDays: number
): string {
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    expiresIn: `${ttlDays}d`,
  } as jwt.SignOptions);
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  return jwt.verify(token, env.JWT_REFRESH_SECRET) as RefreshTokenPayload;
}
