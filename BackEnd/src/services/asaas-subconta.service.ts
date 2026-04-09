/**
 * asaas-subconta.service.ts
 *
 * Gerencia subcontas Asaas vinculadas a eventos.
 * Cada evento pode ter uma subconta com walletId próprio,
 * permitindo segregação financeira via split de pagamentos.
 *
 * Funcionalidades:
 *   - Criar subconta Asaas para um evento
 *   - Obter walletId (com cache Redis 24h)
 *   - Consultar saldo da subconta
 *   - Encriptar/decriptar apiKey (AES-256-GCM)
 */

import crypto from 'crypto';
import { prisma } from '../config/database.js';
import { env } from '../config/env.js';
import { redisClient } from '../config/redis.js';

// ─── Encriptação AES-256-GCM para apiKey ──────────────────────────────────────

const ENCRYPTION_KEY = env.JWT_SECRET.substring(0, 32).padEnd(32, '0');
const ALGORITHM = 'aes-256-gcm';

function encrypt(text: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, ENCRYPTION_KEY, iv);
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  // Formato: iv:authTag:encrypted (tudo em hex)
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decrypt(encryptedText: string): string {
  const [ivHex, authTagHex, encryptedHex] = encryptedText.split(':');
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const encrypted = Buffer.from(encryptedHex, 'hex');
  const decipher = crypto.createDecipheriv(ALGORITHM, ENCRYPTION_KEY, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
}

// ─── Asaas API helpers ────────────────────────────────────────────────────────

function getBaseUrl(): string {
  return env.ASAAS_ENVIRONMENT === 'production'
    ? 'https://www.asaas.com/api/v3'
    : 'https://sandbox.asaas.com/api/v3';
}

/** Chamada autenticada à API principal (conta pai) */
async function asaasFetchMain<T>(path: string, options: RequestInit = {}): Promise<T> {
  const apiKey = env.ASAAS_API_KEY;
  if (!apiKey) throw new Error('ASAAS_API_KEY não configurada');

  const url = `${getBaseUrl()}${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'access_token': apiKey,
      ...options.headers,
    },
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Asaas ${res.status}: ${body || res.statusText}`);
  }

  return res.json() as Promise<T>;
}

/** Chamada autenticada com a apiKey de uma subconta */
async function asaasFetchSubconta<T>(apiKey: string, path: string, options: RequestInit = {}): Promise<T> {
  const url = `${getBaseUrl()}${path}`;
  const res = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'access_token': apiKey,
      ...options.headers,
    },
  });

  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Asaas Subconta ${res.status}: ${body || res.statusText}`);
  }

  return res.json() as Promise<T>;
}

// ─── Cache Redis ──────────────────────────────────────────────────────────────

const CACHE_TTL_SECONDS = 86400; // 24h
const CACHE_PREFIX = 'asaas:subconta:wallet:';

async function cacheWalletId(eventoId: string, walletId: string): Promise<void> {
  if (!redisClient) return;
  try {
    await redisClient.set(`${CACHE_PREFIX}${eventoId}`, walletId, 'EX', CACHE_TTL_SECONDS);
  } catch { /* cache miss é ok */ }
}

async function getCachedWalletId(eventoId: string): Promise<string | null> {
  if (!redisClient) return null;
  try {
    return await redisClient.get(`${CACHE_PREFIX}${eventoId}`);
  } catch { return null; }
}

// ─── Tipos ────────────────────────────────────────────────────────────────────

interface CriarSubcontaResult {
  id: string;       // Asaas retorna "id", não "asaasAccountId"
  walletId: string;
  apiKey: string;
}

/** Limpa valor de env: remove espaços e converte underscores em espaços */
function limparEnv(valor: string | undefined): string {
  return (valor ?? '').trim().replace(/_/g, ' ');
}

/**
 * Converte data de DD-MM-YYYY para YYYY-MM-DD (formato exigido pelo Asaas).
 * Aceita também YYYY-MM-DD diretamente.
 */
function normalizarData(data: string): string {
  const partes = data.trim().split('-');
  if (partes.length !== 3) return data;
  // Se o primeiro segmento tem 4 dígitos já está no formato certo
  if (partes[0].length === 4) return data;
  // DD-MM-YYYY → YYYY-MM-DD
  const [dia, mes, ano] = partes;
  return `${ano}-${mes}-${dia}`;
}

export interface SaldoSubconta {
  disponivelCentavos: number;
  totalCentavos: number;
}

// ─── Serviço ──────────────────────────────────────────────────────────────────

export const subcontaService = {

  /**
   * Cria uma subconta Asaas para o evento.
   * Se já existir, retorna a existente.
   * A apiKey é encriptada antes de salvar no banco.
   */
  async criarSubconta(eventoId: string): Promise<{ walletId: string; isNew: boolean }> {
    // 1. Verificar se já existe
    const existente = await prisma.asaasSubconta.findUnique({
      where: { eventoId },
      select: { walletId: true },
    });

    if (existente) {
      await cacheWalletId(eventoId, existente.walletId);
      return { walletId: existente.walletId, isNew: false };
    }

    // 2. Buscar evento
    const evento = await prisma.evento.findUnique({
      where: { id: eventoId },
      select: { titulo: true, criadoEm: true },
    });
    if (!evento) throw new Error(`Evento ${eventoId} não encontrado`);

    // 3. Gerar email único para a subconta
    const ano = evento.criadoEm.getFullYear();
    const slug = evento.titulo
      .toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '')
      .substring(0, 30);
    const email = `${slug}+${ano}@gmail.com`;

    const cpfCnpj = env.ASAAS_SUBCONTA_CPFCNPJ;
    if (!cpfCnpj) throw new Error('ASAAS_SUBCONTA_CPFCNPJ não configurada');

    const cpfCnpjLimpo = cpfCnpj.replace(/\D/g, '');
    const isCnpj = cpfCnpjLimpo.length > 11;

    // Campos de endereço — limpar espaços/underscores dos valores do .env
    const postalCode  = (env.ASAAS_SUBCONTA_CEP ?? '').trim().replace(/\D/g, '');
    const address     = limparEnv(env.ASAAS_SUBCONTA_ENDERECO);
    const addressNumber = limparEnv(env.ASAAS_SUBCONTA_NUMERO);
    const province    = limparEnv(env.ASAAS_SUBCONTA_BAIRRO);
    const mobilePhone = (env.ASAAS_SUBCONTA_PHONE ?? '').trim().replace(/\D/g, '');
    const birthDate   = env.ASAAS_SUBCONTA_NASCIMENTO
      ? normalizarData(env.ASAAS_SUBCONTA_NASCIMENTO)
      : undefined;

    if (!postalCode) throw new Error('ASAAS_SUBCONTA_CEP não configurada');

    const nome = `ContaPassos - ${evento.titulo}`.substring(0, 100);

    // 4. Criar subconta no Asaas
    console.log(`[Subconta] Criando subconta para evento "${evento.titulo}" (${eventoId})`);

    const result = await asaasFetchMain<CriarSubcontaResult>('/accounts', {
      method: 'POST',
      body: JSON.stringify({
        name:          nome,
        email,
        cpfCnpj:       cpfCnpjLimpo,
        postalCode,
        address,
        addressNumber,
        province,
        incomeValue:   parseFloat(env.ASAAS_SUBCONTA_INCOME ?? '5000'),
        ...(mobilePhone ? { mobilePhone } : {}),
        ...(birthDate && !isCnpj ? { birthDate } : {}),
        ...(isCnpj ? { companyType: 'MEI' } : {}),
      }),
    });

    if (!result.walletId || !result.apiKey) {
      throw new Error(`Asaas não retornou walletId/apiKey ao criar subconta: ${JSON.stringify(result)}`);
    }

    // 5. Salvar no banco (apiKey encriptada)
    await prisma.asaasSubconta.create({
      data: {
        eventoId,
        asaasAccountId: result.id,   // Asaas retorna "id", não "asaasAccountId"
        walletId:       result.walletId,
        apiKey:         encrypt(result.apiKey),
        nome,
        email,
        cpfCnpj:        cpfCnpjLimpo,
      },
    });

    await cacheWalletId(eventoId, result.walletId);

    console.log(`[Subconta] ✅ Criada: walletId=${result.walletId} para "${evento.titulo}"`);

    return { walletId: result.walletId, isNew: true };
  },

  /**
   * Retorna o walletId de um evento (para usar no split de cobranças).
   * Usa cache Redis (24h) para evitar queries desnecessárias.
   * Retorna null se o evento não tem subconta.
   */
  async obterWalletId(eventoId: string): Promise<string | null> {
    // Cache hit
    const cached = await getCachedWalletId(eventoId);
    if (cached) return cached;

    // DB lookup
    const subconta = await prisma.asaasSubconta.findUnique({
      where: { eventoId },
      select: { walletId: true, ativo: true },
    });

    if (!subconta || !subconta.ativo) return null;

    await cacheWalletId(eventoId, subconta.walletId);
    return subconta.walletId;
  },

  /**
   * Retorna a apiKey decriptada da subconta (para transferências de despesas).
   */
  async obterApiKey(eventoId: string): Promise<string | null> {
    const subconta = await prisma.asaasSubconta.findUnique({
      where: { eventoId },
      select: { apiKey: true, ativo: true },
    });

    if (!subconta || !subconta.ativo) return null;

    try {
      return decrypt(subconta.apiKey);
    } catch (err) {
      console.error(`[Subconta] Erro ao decriptar apiKey do evento ${eventoId}:`, err);
      return null;
    }
  },

  /**
   * Consulta o saldo disponível da subconta de um evento.
   * Usa a apiKey da subconta para autenticar a chamada.
   */
  async consultarSaldo(eventoId: string): Promise<SaldoSubconta | null> {
    const apiKey = await this.obterApiKey(eventoId);
    if (!apiKey) return null;

    try {
      const result = await asaasFetchSubconta<{
        balance: number;
        statistics: { income: number; expense: number };
      }>(apiKey, '/finance/balance');

      return {
        disponivelCentavos: Math.round(result.balance * 100),
        totalCentavos: Math.round((result.statistics?.income ?? result.balance) * 100),
      };
    } catch (err) {
      console.error(`[Subconta] Erro ao consultar saldo do evento ${eventoId}:`, err);
      return null;
    }
  },

  /**
   * Retorna informações resumidas da subconta de um evento.
   */
  async obterInfo(eventoId: string) {
    return prisma.asaasSubconta.findUnique({
      where: { eventoId },
      select: {
        id: true,
        walletId: true,
        asaasAccountId: true,
        nome: true,
        email: true,
        ativo: true,
        criadoEm: true,
      },
    });
  },
};
