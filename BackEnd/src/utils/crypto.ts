import { createHash, randomBytes } from 'crypto';

/** SHA-256 hash de um token (para armazenar no banco sem expor o valor real) */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Gera um ID único para o JTI (JWT ID) do refresh token */
export function generateJti(): string {
  return randomBytes(16).toString('hex');
}

/** Gera um token opaco de 32 bytes para recuperação de senha */
export function generateOpaqueToken(): string {
  return randomBytes(32).toString('hex');
}
