import { hashToken } from './crypto.js';

export function normalizeCpf(cpf: string): string {
  return cpf.replace(/\D/g, '');
}

/** SHA-256 do CPF normalizado — jamais armazenar CPF em texto puro */
export function hashCpf(cpf: string): string {
  return hashToken(normalizeCpf(cpf));
}
