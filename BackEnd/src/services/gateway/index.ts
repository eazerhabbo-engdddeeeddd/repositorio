/**
 * gateway/index.ts
 *
 * Ponto único de entrada para o gateway de pagamento ativo.
 *
 * Uso nas rotas/workers:
 *   import { paymentGateway } from '../../services/gateway/index.js';
 *
 * Para reembolso de pagamento histórico (gateway específico por fonte):
 *   import { mpGateway, asaasGateway } from '../../services/gateway/index.js';
 */

import { env } from '../../config/env.js';
import { mpGateway } from './mercadopago.gateway.js';
import { asaasGateway } from './asaas.gateway.js';
import type { PaymentGateway } from './gateway.port.js';

export type { PaymentGateway } from './gateway.port.js';
export type {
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

export { mpGateway } from './mercadopago.gateway.js';
export { asaasGateway } from './asaas.gateway.js';

// ─── Gateway ativo (controlado por PAYMENT_GATEWAY) ──────────────────────────

function resolverGateway(): PaymentGateway {
  if (env.PAYMENT_GATEWAY === 'asaas') {
    if (!env.ASAAS_API_KEY) {
      throw new Error(
        'PAYMENT_GATEWAY=asaas mas ASAAS_API_KEY não está configurada. ' +
        'Defina ASAAS_API_KEY no .env antes de usar o gateway Asaas.'
      );
    }
    console.log('💳 Gateway: Asaas');
    return asaasGateway;
  }

  console.log('💳 Gateway: MercadoPago');
  return mpGateway;
}

/**
 * Gateway de pagamento ativo. Usar para criar novos pagamentos.
 * Para pagamentos históricos, use mpGateway ou asaasGateway diretamente.
 */
export const paymentGateway: PaymentGateway = resolverGateway();

/**
 * Retorna o gateway adequado para um pagamento existente,
 * baseado na fonte armazenada no banco (gatewaySource).
 * Usado para consulta de status e reembolso de pagamentos históricos.
 */
export function gatewayParaPagamento(gatewaySource: string | null | undefined): PaymentGateway {
  if (gatewaySource === 'ASAAS') return asaasGateway;
  return mpGateway; // default: MercadoPago (legado)
}
