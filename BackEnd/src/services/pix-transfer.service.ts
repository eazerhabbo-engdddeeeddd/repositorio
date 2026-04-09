// BackEnd/src/services/pix-transfer.service.ts
//
// Thin wrapper sobre o gateway de pagamento ativo.
// Os workers (pix-execution, transfer-status) usam este service;
// o gateway concreto (Asaas ou MercadoPago) é resolvido pelo feature flag.

import { paymentGateway } from './gateway/index.js';
import type { TipoChavePix, StatusTransferencia } from '@prisma/client';

// ─── Interfaces (compatíveis com os workers) ───────────────────────────────

export interface ExecutarTransferenciaParams {
  valorCentavos: number;
  pixTipoChave: TipoChavePix;
  pixChave: string;
  descricao: string;
  externalReference: string;
  apiKeyOverride?: string;     // apiKey da subconta (para despesas de evento)
}

export interface ExecutarTransferenciaResult {
  gatewayTransfId: string;
  gatewayStatus: string;
  statusInterno: StatusTransferencia;
}

export interface ConsultarTransferenciaResult {
  gatewayStatus: string;
  statusInterno: StatusTransferencia;
}

// ─── Service ───────────────────────────────────────────────────────────────

class PixTransferService {
  async executarTransferencia(params: ExecutarTransferenciaParams): Promise<ExecutarTransferenciaResult> {
    const result = await paymentGateway.executarTransferenciaPix({
      valorCentavos:     params.valorCentavos,
      pixTipoChave:      params.pixTipoChave,
      pixChave:          params.pixChave,
      descricao:         params.descricao,
      externalReference: params.externalReference,
      apiKeyOverride:    params.apiKeyOverride,
    });

    return {
      gatewayTransfId: result.gatewayTransfId,
      gatewayStatus:   result.gatewayStatus,
      statusInterno:   result.statusInterno as StatusTransferencia,
    };
  }

  async consultarTransferencia(gatewayTransfId: string): Promise<ConsultarTransferenciaResult> {
    const result = await paymentGateway.consultarTransferencia(gatewayTransfId);
    return {
      gatewayStatus: result.gatewayStatus,
      statusInterno: result.statusInterno as StatusTransferencia,
    };
  }
}

// ─── Singleton ─────────────────────────────────────────────────────────────

export const pixTransferService = new PixTransferService();
