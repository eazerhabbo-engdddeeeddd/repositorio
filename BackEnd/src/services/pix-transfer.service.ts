import { env } from '../config/env.js';
import { PrismaClient, StatusTransferencia, TipoChavePix } from '@prisma/client';
import crypto from 'crypto';

const prisma = new PrismaClient();

// ============================================
// INTERFACES
// ============================================

interface ExecutarTransferenciaParams {
  despesaId: string;
  valorCentavos: number;
  pixTipoChave: TipoChavePix;
  pixChave: string;
  descricao: string;
  adminId: string;
}

interface TransferenciaResult {
  id: string;
  status: StatusTransferencia;
  mpTransactionId: string | null;
  erro: string | null;
}

// ============================================
// MAPEAMENTO DE TIPO PIX
// ============================================

const PIX_TYPE_MAP: Record<TipoChavePix, string> = {
  CPF: 'cpf',
  EMAIL: 'email',
  TELEFONE: 'phone',
  CHAVE_ALEATORIA: 'random_key',
};

// ============================================
// MAPEAMENTO DE STATUS
// ============================================

function mapearStatusTransferencia(mpStatus: string): StatusTransferencia {
  const map: Record<string, StatusTransferencia> = {
    approved: 'APROVADA',
    pending: 'PENDENTE',
    rejected: 'REJEITADA',
    cancelled: 'CANCELADA',
    in_process: 'PROCESSANDO',
  };
  return map[mpStatus] ?? 'FALHA';
}

// ============================================
// EXECUTAR TRANSFERÊNCIA PIX
// ============================================

async function executarTransferenciaPix(
  params: ExecutarTransferenciaParams
): Promise<TransferenciaResult> {
  const { despesaId, valorCentavos, pixTipoChave, pixChave, descricao, adminId } = params;

  const externalReference = `despesa-${crypto.randomUUID()}`;
  const valorReais = valorCentavos / 100;

  // Pre-mark: criar registro antes de chamar a API (idempotência)
  const transferencia = await prisma.transferencia.create({
    data: {
      despesaId,
      valorCentavos,
      status: 'PROCESSANDO',
      externalReference,
      executadoPorId: adminId,
      executadoEm: new Date(),
      tentativas: 1,
    },
  });

  try {
    const response = await fetch(
      'https://api.mercadopago.com/v1/transaction_intents/process',
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${env.mercadopagoAccessToken}`,
          'Content-Type': 'application/json',
          'X-Idempotency-Key': externalReference,
        },
        body: JSON.stringify({
          point_of_interaction: 'unspecified',
          payee: {
            pix_key: {
              type: PIX_TYPE_MAP[pixTipoChave],
              value: pixChave,
            },
          },
          transaction_amount: valorReais,
          description: descricao,
          external_reference: externalReference,
        }),
      }
    );

    const data = await response.json() as Record<string, any>;

    if (!response.ok) {
      const errorMsg = data.message || data.error || `HTTP ${response.status}`;
      console.error('[PIX Transfer] Erro da API MercadoPago:', errorMsg, data);

      await prisma.transferencia.update({
        where: { id: transferencia.id },
        data: {
          status: 'FALHA',
          erro: errorMsg,
          mpResponse: data as any,
        },
      });

      return {
        id: transferencia.id,
        status: 'FALHA',
        mpTransactionId: null,
        erro: errorMsg,
      };
    }

    const novoStatus = mapearStatusTransferencia(data.status || 'approved');
    const mpTransactionId = data.id?.toString() || null;

    await prisma.transferencia.update({
      where: { id: transferencia.id },
      data: {
        status: novoStatus,
        mpTransactionId,
        mpStatus: data.status,
        mpResponse: data,
        confirmadoEm: novoStatus === 'APROVADA' ? new Date() : undefined,
      },
    });

    console.log(`[PIX Transfer] ✅ Transferência ${transferencia.id} → ${novoStatus} (MP: ${mpTransactionId})`);

    return {
      id: transferencia.id,
      status: novoStatus,
      mpTransactionId,
      erro: null,
    };
  } catch (error: any) {
    const errorMsg = error.message || 'Erro desconhecido na chamada à API';
    console.error('[PIX Transfer] Exceção:', errorMsg);

    await prisma.transferencia.update({
      where: { id: transferencia.id },
      data: {
        status: 'FALHA',
        erro: errorMsg,
      },
    });

    return {
      id: transferencia.id,
      status: 'FALHA',
      mpTransactionId: null,
      erro: errorMsg,
    };
  }
}

// ============================================
// CONSULTAR TRANSFERÊNCIA
// ============================================

async function consultarTransferencia(mpTransactionId: string) {
  const response = await fetch(
    `https://api.mercadopago.com/v1/transaction_intents/${mpTransactionId}`,
    {
      headers: {
        'Authorization': `Bearer ${env.mercadopagoAccessToken}`,
      },
    }
  );

  if (!response.ok) {
    throw new Error(`Erro ao consultar transferência: HTTP ${response.status}`);
  }

  const data = await response.json() as Record<string, any>;
  return {
    status: mapearStatusTransferencia(data.status),
    mpStatus: data.status as string,
    data,
  };
}

// ============================================
// EXPORT
// ============================================

export const pixTransferService = {
  executarTransferenciaPix,
  consultarTransferencia,
  mapearStatusTransferencia,
};
