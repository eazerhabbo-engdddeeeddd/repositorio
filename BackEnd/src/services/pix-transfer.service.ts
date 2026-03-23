// BackEnd/src/services/pix-transfer.service.ts

import { env } from '../config/env.js';
import { TipoChavePix, StatusTransferencia } from '@prisma/client';

// ─── Interfaces ────────────────────────────────────────────────────────────

interface TransferParams {
  valorCentavos: number;
  pixTipoChave: TipoChavePix;
  pixChave: string;
  descricao: string;
  externalReference: string;
}

interface TransferResult {
  transactionId: string;
  status: string;
  rawResponse: Record<string, unknown>;
}

interface TransferStatusResult {
  status: string;
  rawResponse: Record<string, unknown>;
}

// ─── Mapeamentos ───────────────────────────────────────────────────────────

const PIX_KEY_TYPE_MAP: Record<TipoChavePix, string> = {
  CPF: 'cpf',
  EMAIL: 'email',
  TELEFONE: 'phone',
  CHAVE_ALEATORIA: 'random_key',
};

const MP_STATUS_MAP: Record<string, StatusTransferencia> = {
  approved: 'APROVADA',
  pending: 'PENDENTE',
  in_process: 'PROCESSANDO',
  rejected: 'REJEITADA',
  cancelled: 'CANCELADA',
  refunded: 'CANCELADA',
};

const BASE_URL = 'https://api.mercadopago.com';

// ─── Service ───────────────────────────────────────────────────────────────

class PixTransferService {
  private get baseHeaders(): Record<string, string> {
    return {
      Authorization: `Bearer ${env.mercadopagoAccessToken}`,
      'Content-Type': 'application/json',
    };
  }

  /**
   * Executa uma transferência PIX para um destinatário.
   *
   * Endpoint: POST /v1/transaction-intents/process
   * Docs: https://www.mercadopago.com.br/developers/en/reference/online-payments/payouts/one-transaction/pix-transfer/post
   *
   * Requer que o produto Payouts esteja habilitado na conta MercadoPago.
   * Sem habilitação, retorna HTTP 403 "Client not allowed".
   */
  async executarTransferencia(params: TransferParams): Promise<TransferResult> {
    const valorReais = params.valorCentavos / 100;
    const pixKeyType = PIX_KEY_TYPE_MAP[params.pixTipoChave];

    const body = {
      external_reference: params.externalReference,
      transaction_amount: valorReais,
      description: params.descricao.substring(0, 100),
      point_of_interaction: 'pix',
      payee: {
        pix_key: {
          type: pixKeyType,
          value: params.pixChave,
        },
      },
    };

    const chaveExibida = params.pixChave.length > 4
      ? `****${params.pixChave.slice(-4)}`
      : '****';

    console.log(`[PixTransfer] Iniciando transferência: ${params.externalReference}`);
    console.log(`[PixTransfer] Valor: R$ ${valorReais.toFixed(2)} → PIX ${pixKeyType}: ${chaveExibida}`);

    const response = await fetch(`${BASE_URL}/v1/transaction-intents/process`, {
      method: 'POST',
      headers: {
        ...this.baseHeaders,
        'X-Idempotency-Key': params.externalReference,
      },
      body: JSON.stringify(body),
    });

    const data = (await response.json()) as Record<string, unknown>;

    if (!response.ok) {
      const errorMessage =
        (data.message as string) || (data.error as string) || `HTTP ${response.status}`;
      console.error(`[PixTransfer] Erro na API: ${response.status}`, JSON.stringify(data, null, 2));
      throw new PixTransferError(errorMessage, response.status, data);
    }

    const transactionId = String(data.id ?? data.transaction_id ?? '');
    const status = (data.status as string) || 'unknown';

    if (!transactionId) {
      throw new PixTransferError(
        'MercadoPago retornou sucesso sem ID de transação',
        response.status,
        data,
      );
    }

    console.log(`[PixTransfer] Sucesso: ID=${transactionId}, Status=${status}`);

    return { transactionId, status, rawResponse: data };
  }

  /**
   * Consulta o status de uma transferência existente.
   *
   * Endpoint: GET /v1/transaction-intents/{id}
   */
  async consultarTransferencia(mpTransactionId: string): Promise<TransferStatusResult> {
    const response = await fetch(`${BASE_URL}/v1/transaction-intents/${mpTransactionId}`, {
      method: 'GET',
      headers: this.baseHeaders,
    });

    const data = (await response.json()) as Record<string, unknown>;

    if (!response.ok) {
      const errorMessage =
        (data.message as string) || (data.error as string) || `HTTP ${response.status}`;
      console.error(`[PixTransfer] Erro ao consultar: ${response.status}`, JSON.stringify(data, null, 2));
      throw new PixTransferError(errorMessage, response.status, data);
    }

    return { status: (data.status as string) || 'unknown', rawResponse: data };
  }

  /**
   * Mapeia o status retornado pelo MercadoPago para o enum StatusTransferencia do Prisma.
   * Retorna null se o status for desconhecido (mantém o status atual sem alteração).
   */
  mapearStatus(mpStatus: string): StatusTransferencia | null {
    return MP_STATUS_MAP[mpStatus] ?? null;
  }
}

// ─── Error Class ───────────────────────────────────────────────────────────

export class PixTransferError extends Error {
  constructor(
    message: string,
    public readonly httpStatus: number,
    public readonly apiResponse: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'PixTransferError';
  }
}

// ─── Singleton ─────────────────────────────────────────────────────────────

export const pixTransferService = new PixTransferService();
