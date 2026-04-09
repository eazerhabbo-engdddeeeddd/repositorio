/**
 * asaas.gateway.ts
 *
 * Implementação do PaymentGateway para o Asaas.
 * Usa fetch nativo (Node 18+) — sem SDK externo.
 *
 * Cash-in:  PIX, Cartão de Crédito, Boleto
 * Cash-out: Transferência PIX via /transfers
 *
 * Customer management: cache Redis (7 dias) por CPF.
 * Se Redis indisponível: busca por cpfCnpj a cada chamada (fallback gracioso).
 */

import { addMinutes, format } from 'date-fns';
import type { StatusPagamento } from '@prisma/client';
import { env } from '../../config/env.js';
import { redisClient } from '../../config/redis.js';
import { asaasCircuitBreaker } from '../circuit-breaker.service.js';
import type {
  PaymentGateway,
  CriarPagamentoPixParams,
  CriarPagamentoCartaoParams,
  TokenizarCartaoParams,
  TransferenciaPixParams,
  ResultadoPix,
  ResultadoCartao,
  ResultadoTokenizacao,
  ConsultaResult,
  EstornoResult,
  TransferenciaResult,
  StatusTransferenciaInterna,
  SaldoResult,
} from './gateway.port.js';

// ─── Base URL ─────────────────────────────────────────────────────────────────

function getBaseUrl(): string {
  return env.ASAAS_ENVIRONMENT === 'production'
    ? 'https://www.asaas.com/api/v3'
    : 'https://sandbox.asaas.com/api/v3';
}

// ─── HTTP client ──────────────────────────────────────────────────────────────

async function asaasFetch<T>(
  path: string,
  options: RequestInit & { idempotencyKey?: string } = {},
): Promise<T> {
  const apiKey = env.ASAAS_API_KEY;
  if (!apiKey) throw new Error('ASAAS_API_KEY não configurada');


  const { idempotencyKey, ...fetchOptions } = options;

  const url = `${getBaseUrl()}${path}`;
  const res = await fetch(url, {
    ...fetchOptions,
    headers: {
      'access_token': apiKey,
      'Content-Type': 'application/json',
      'User-Agent': 'ContaPassos/1.0',
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
      ...(fetchOptions.headers ?? {}),
    },
  });

  if (!res.ok) {
    const rawText = await res.text().catch(() => '');
    let body: any = {};
    try { body = JSON.parse(rawText); } catch { /* não era JSON */ }
    const msg: string =
      body?.errors?.[0]?.description ??
      body?.errors?.[0]?.code ??
      body?.message ??
      (rawText || `Asaas HTTP ${res.status}`);
    console.error(`[Asaas] ❌ ${res.status} ${path}\n  body: ${rawText}\n  headers: ${JSON.stringify(Object.fromEntries(res.headers.entries()))}`);
    const err = Object.assign(new Error(msg), { status: res.status, body });
    throw err;
  }

  return res.json() as Promise<T>;
}

/** Wrapper que passa todas as chamadas pelo circuit breaker do Asaas */
async function asaasFetchProtected<T>(
  path: string,
  options: RequestInit & { idempotencyKey?: string } = {},
): Promise<T> {
  return asaasCircuitBreaker.execute(() => asaasFetch<T>(path, options));
}

// ─── Customer management ──────────────────────────────────────────────────────

const CUSTOMER_CACHE_TTL = 7 * 24 * 3600; // 7 dias

async function obterOuCriarCustomer(params: {
  cpf: string;
  nome: string;
  email: string;
}): Promise<string> {
  const cpfLimpo = params.cpf.replace(/\D/g, '');
  const cacheKey = `asaas:cust:${cpfLimpo}`;

  // 1. Cache Redis
  if (redisClient) {
    const cached = await redisClient.get(cacheKey).catch(() => null);
    if (cached) return cached;
  }

  // 2. Tenta criar cliente
  try {
    const customer = await asaasFetchProtected<{ id: string }>('/customers', {
      method: 'POST',
      idempotencyKey: `cust-${cpfLimpo}`,
      body: JSON.stringify({
        name: params.nome,
        cpfCnpj: cpfLimpo,
        email: params.email,
        externalReference: `cpf:${cpfLimpo}`,
      }),
    });

    if (redisClient) {
      await redisClient.set(cacheKey, customer.id, 'EX', CUSTOMER_CACHE_TTL).catch(() => {});
    }
    console.log(`[Asaas] Customer criado: ${customer.id}`);
    return customer.id;

  } catch (err: any) {
    // CPF já cadastrado → buscar pelo cpfCnpj
    const lista = await asaasFetchProtected<{ data: Array<{ id: string }> }>(
      `/customers?cpfCnpj=${cpfLimpo}`
    );
    const customerId = lista.data[0]?.id;
    if (!customerId) {
      throw new Error('Não foi possível criar ou localizar customer Asaas para este CPF');
    }

    if (redisClient) {
      await redisClient.set(cacheKey, customerId, 'EX', CUSTOMER_CACHE_TTL).catch(() => {});
    }
    console.log(`[Asaas] Customer recuperado por CPF: ${customerId}`);
    return customerId;
  }
}

// ─── Status mapping ───────────────────────────────────────────────────────────

/**
 * Mapeia status raw do Asaas → StatusPagamento interno do sistema.
 *
 * Para jobs de webhook, o worker usa status CANÔNICO ("approved", "cancelled", etc.)
 * igual ao MercadoPago, então o webhook Asaas normaliza antes de enfileirar.
 */
function mapearStatusAsaas(asaasStatus: string): StatusPagamento {
  const map: Record<string, StatusPagamento> = {
    PENDING:                'PENDENTE',
    AWAITING_RISK_ANALYSIS: 'PROCESSANDO',
    AUTHORIZED:             'PROCESSANDO',
    CONFIRMED:              'APROVADO',
    RECEIVED:               'APROVADO',
    RECEIVED_IN_CASH:       'APROVADO',
    REFUNDED:               'REEMBOLSADO',
    REFUND_IN_PROGRESS:     'REEMBOLSADO',
    PARTIALLY_REFUNDED:     'REEMBOLSADO',
    CHARGEBACK_REQUESTED:   'ESTORNADO',
    CHARGEBACK_DISPUTE:     'ESTORNADO',
    AWAITING_CHARGEBACK_REVERSAL: 'ESTORNADO',
    DUNNING_REQUESTED:      'CANCELADO',
    OVERDUE:                'CANCELADO',
    CANCELLED:              'CANCELADO',
  };
  return map[asaasStatus] ?? 'PENDENTE';
}

/**
 * Mapeia evento de webhook Asaas → status canônico (igual ao MP).
 * Usado pelo webhook handler para preencher `mpStatus` no WebhookJob.
 */
export function mapearEventoAsaasParaCanonico(event: string): string {
  const map: Record<string, string> = {
    PAYMENT_RECEIVED:   'approved',
    PAYMENT_CONFIRMED:  'approved',
    PAYMENT_REFUNDED:   'refunded',
    PAYMENT_PARTIALLY_REFUNDED: 'refunded',
    PAYMENT_CHARGEBACK_REQUESTED: 'charged_back',
    PAYMENT_CHARGEBACK_DISPUTE:   'charged_back',
    PAYMENT_OVERDUE:    'cancelled',
    PAYMENT_DELETED:    'cancelled',
    PAYMENT_REPROVED_BY_RISK_ANALYSIS: 'rejected',
    PAYMENT_CREDIT_CARD_CAPTURE_REFUSED: 'rejected',
  };
  return map[event] ?? 'pending';
}

function mapearStatusTransferenciaAsaas(asaasStatus: string): StatusTransferenciaInterna {
  const map: Record<string, StatusTransferenciaInterna> = {
    PENDING:              'PENDENTE',
    BANK_PROCESSING:      'PROCESSANDO',
    IN_BANK_PROCESSING:   'PROCESSANDO',
    DONE:                 'APROVADA',
    CANCELLED:            'CANCELADA',
    FAILED:               'FALHA',
    BLOCKED:              'BLOQUEADA',
  };
  return map[asaasStatus] ?? 'PENDENTE';
}

/**
 * Mapeia evento de webhook de transferência Asaas → StatusTransferenciaInterna.
 */
export function mapearEventoTransferenciaAsaas(event: string): StatusTransferenciaInterna {
  const map: Record<string, StatusTransferenciaInterna> = {
    TRANSFER_PENDING:              'PENDENTE',
    TRANSFER_IN_BANK_PROCESSING:   'PROCESSANDO',
    TRANSFER_DONE:                 'APROVADA',
    TRANSFER_FAILED:               'FALHA',
    TRANSFER_CANCELLED:            'CANCELADA',
    TRANSFER_BLOCKED:              'BLOQUEADA',
  };
  return map[event] ?? 'PENDENTE';
}

function mapearTipoChavePix(tipo: TransferenciaPixParams['pixTipoChave']): string {
  const map: Record<string, string> = {
    CPF:             'CPF',
    CNPJ:            'CNPJ',
    EMAIL:           'EMAIL',
    TELEFONE:        'PHONE',
    CHAVE_ALEATORIA: 'EVP',
  };
  return map[tipo];
}

// ─── AsaasGateway ─────────────────────────────────────────────────────────────

class AsaasGateway implements PaymentGateway {

  async criarPagamentoPix(params: CriarPagamentoPixParams): Promise<ResultadoPix> {
    const customerId = await obterOuCriarCustomer({
      cpf: params.cpf,
      nome: params.nomeCompleto,
      email: params.email,
    });

    const vencMinutos = params.vencimentoMinutos ?? 30;
    const dueDate = format(addMinutes(new Date(), vencMinutos), 'yyyy-MM-dd');

    console.log(`[Asaas PIX] Criando cobrança — inscricao: ${params.inscricaoId}`);

    // Passo 1: criar cobrança PIX
    const cobranca = await asaasFetchProtected<{ id: string; status: string }>('/payments', {
      method: 'POST',
      idempotencyKey: `pix-${params.inscricaoId}`,
      body: JSON.stringify({
        customer: customerId,
        billingType: 'PIX',
        value: params.valorCentavos / 100,
        dueDate,
        description: params.descricao ?? 'Inscrição ContaPassos',
        externalReference: params.inscricaoId,
        ...(params.split?.length ? { split: params.split } : {}),
      }),
    });

    // Passo 2: buscar QR code
    const qr = await asaasFetchProtected<{
      encodedImage: string;
      payload: string;
      expirationDate: string;
    }>(`/payments/${cobranca.id}/pixQrCode`);

    console.log(`[Asaas PIX] Criado: ${cobranca.id} | Status: ${cobranca.status}`);

    return {
      gatewayId:  cobranca.id,
      status:     cobranca.status,
      qrCode:     qr.encodedImage,   // base64 da imagem
      copiaECola: qr.payload,        // string "copia e cola"
      vencimento: new Date(qr.expirationDate),
    };
  }

  async tokenizarCartao(params: TokenizarCartaoParams): Promise<ResultadoTokenizacao> {
    const customerId = await obterOuCriarCustomer({
      cpf: params.cpf,
      nome: params.nomeCompleto,
      email: params.email,
    });

    const result = await asaasFetchProtected<{
      creditCardToken: string;
      creditCardBrand: string;
      creditCardNumber: string; // "•••• •••• •••• 1234"
    }>('/creditCard/tokenize', {
      method: 'POST',
      idempotencyKey: `tok-${params.inscricaoId}`,
      body: JSON.stringify({
        customer: customerId,
        creditCard: {
          holderName:  params.holderName,
          number:      params.number,
          expiryMonth: params.expiryMonth,
          expiryYear:  params.expiryYear,
          ccv:         params.ccv,
        },
        creditCardHolderInfo: {
          name:          params.nomeCompleto,
          email:         params.email,
          cpfCnpj:       params.cpf.replace(/\D/g, ''),
          postalCode:    (params.cep ?? '00000000').replace(/\D/g, ''),
          addressNumber: params.enderecoNumero ?? 'S/N',
          phone:         (params.telefone ?? '').replace(/\D/g, ''),
        },
      }),
    });

    const lastFour = result.creditCardNumber.replace(/\D/g, '').slice(-4) || null;

    return {
      creditCardToken: result.creditCardToken,
      brand:    result.creditCardBrand ?? null,
      lastFour: lastFour,
    };
  }

  async criarPagamentoCartao(params: CriarPagamentoCartaoParams): Promise<ResultadoCartao> {
    const customerId = await obterOuCriarCustomer({
      cpf: params.cpf,
      nome: params.nomeCompleto,
      email: params.email,
    });

    const dueDate = format(new Date(), 'yyyy-MM-dd');

    console.log(`[Asaas Cartão] Criando cobrança — inscricao: ${params.inscricaoId}`);

    const cobranca = await asaasFetchProtected<{
      id: string;
      status: string;
      creditCard?: { creditCardNumber: string; creditCardBrand: string };
    }>('/payments', {
      method: 'POST',
      idempotencyKey: `card-${params.inscricaoId}`,
      body: JSON.stringify({
        customer: customerId,
        billingType: 'CREDIT_CARD',
        value: params.valorCentavos / 100,
        dueDate,
        description: params.descricao ?? 'Inscrição ContaPassos',
        externalReference: params.inscricaoId,
        ...(params.parcelas > 1 ? {
          installmentCount: params.parcelas,
          totalValue: params.valorCentavos / 100,
        } : {}),
        creditCardToken: params.token,
        ...(params.split?.length ? { split: params.split } : {}),
      }),
    });

    const statusInterno = mapearStatusAsaas(cobranca.status);
    console.log(`[Asaas Cartão] ${cobranca.id} | ${cobranca.status} → ${statusInterno}`);

    return {
      gatewayId:           cobranca.id,
      status:              cobranca.status,
      statusDetail:        null,
      aprovado:            statusInterno === 'APROVADO',
      pendingChallenge:    false, // Asaas não usa 3DS challenge neste fluxo
      externalResourceUrl: null,
      creq:                null,
      cartaoUltimosDigitos: cobranca.creditCard?.creditCardNumber?.slice(-4) ?? null,
      cartaoBandeira:      cobranca.creditCard?.creditCardBrand ?? null,
    };
  }

  async consultarPagamento(gatewayId: string): Promise<ConsultaResult> {
    const p = await asaasFetchProtected<{
      id: string;
      status: string;
      value: number;
      paymentDate: string | null;
      externalReference: string | null;
    }>(`/payments/${gatewayId}`);

    return {
      id:               p.id,
      status:           p.status,
      statusDetail:     null,
      valorCentavos:    Math.round(p.value * 100),
      dateApproved:     p.paymentDate,
      externalReference: p.externalReference,
    };
  }

  async estornarPagamento(params: { gatewayId: string; amountCentavos?: number }): Promise<EstornoResult> {
    const body: Record<string, unknown> = {};
    if (params.amountCentavos !== undefined) {
      body.value = params.amountCentavos / 100;
    }

    const result = await asaasFetchProtected<{ id?: string; status?: string }>(
      `/payments/${params.gatewayId}/refund`,
      { method: 'POST', idempotencyKey: `refund-${params.gatewayId}`, body: JSON.stringify(body) }
    );

    return {
      refundId: result.id ?? null,
      status:   result.status ?? 'unknown',
    };
  }

  async executarTransferenciaPix(params: TransferenciaPixParams): Promise<TransferenciaResult> {
    const requestBody = {
      value:             params.valorCentavos / 100,
      operationType:     'PIX',
      pixAddressKey:     params.pixChave,
      pixAddressKeyType: mapearTipoChavePix(params.pixTipoChave),
    };
    console.log(`[Asaas Transfer] Iniciando: ${params.externalReference} — R$ ${requestBody.value.toFixed(2)}`);

    let result: { id: string; status: string };

    if (params.apiKeyOverride) {
      // Transferência sai da subconta do evento
      console.log(`[Asaas Transfer] Usando apiKey de subconta`);
      const url = `${getBaseUrl()}/transfers`;
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'access_token': params.apiKeyOverride,
        },
        body: JSON.stringify(requestBody),
      });
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        throw new Error(`Asaas Subconta Transfer ${res.status}: ${body}`);
      }
      result = await res.json() as { id: string; status: string };
    } else {
      // Transferência sai da conta principal
      result = await asaasFetchProtected<{ id: string; status: string }>('/transfers', {
        method: 'POST',
        body: JSON.stringify(requestBody),
      });
    }

    const statusInterno = mapearStatusTransferenciaAsaas(result.status);
    console.log(`[Asaas Transfer] Criada: ${result.id} | ${result.status} → ${statusInterno}`);

    return {
      gatewayTransfId: result.id,
      gatewayStatus:   result.status,
      statusInterno,
    };
  }

  async consultarTransferencia(gatewayTransfId: string): Promise<TransferenciaResult> {
    const result = await asaasFetchProtected<{ id: string; status: string }>(
      `/transfers/${gatewayTransfId}`
    );

    return {
      gatewayTransfId: result.id,
      gatewayStatus:   result.status,
      statusInterno:   mapearStatusTransferenciaAsaas(result.status),
    };
  }

  async consultarSaldo(): Promise<SaldoResult> {
    const result = await asaasFetchProtected<{
      balance: number;
      totalBalance: number;
    }>('/finance/balance');

    return {
      disponivelCentavos: Math.round(result.balance * 100),
      totalCentavos:      Math.round(result.totalBalance * 100),
    };
  }

  mapearStatus(gatewayStatus: string): StatusPagamento {
    return mapearStatusAsaas(gatewayStatus);
  }

  mapearStatusTransferencia(gatewayStatus: string): StatusTransferenciaInterna {
    return mapearStatusTransferenciaAsaas(gatewayStatus);
  }
}

export const asaasGateway = new AsaasGateway();
