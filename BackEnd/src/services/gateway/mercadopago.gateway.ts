/**
 * mercadopago.gateway.ts
 *
 * Adapter fino sobre o payment.service.ts existente, implementando PaymentGateway.
 * Mantido para dados históricos e rollback instantâneo via PAYMENT_GATEWAY=mercadopago.
 *
 * Transferência PIX não suportada (requer Payouts habilitado na conta MP).
 */

import type { StatusPagamento } from '@prisma/client';
import { paymentService } from '../payment.service.js';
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

class MercadoPagoGateway implements PaymentGateway {

  async criarPagamentoPix(params: CriarPagamentoPixParams): Promise<ResultadoPix> {
    const result = await paymentService.criarPagamentoPix({
      inscricaoId:   params.inscricaoId,
      valorCentavos: params.valorCentavos,
      email:         params.email,
      cpf:           params.cpf,
      nomeCompleto:  params.nomeCompleto,
      descricao:     params.descricao,
    });

    return {
      gatewayId:  result.mercadopagoId,
      status:     result.status,
      qrCode:     result.qrCodeBase64,
      copiaECola: result.copiaECola,
      vencimento: result.vencimento,
    };
  }

  /** MP não tem endpoint de tokenização — token gerado pelo MercadoPago.js no frontend. */
  async tokenizarCartao(_params: TokenizarCartaoParams): Promise<ResultadoTokenizacao> {
    throw new Error(
      'MercadoPagoGateway não suporta tokenização server-side. ' +
      'Use MercadoPago.js no frontend para gerar o token.'
    );
  }

  async criarPagamentoCartao(params: CriarPagamentoCartaoParams): Promise<ResultadoCartao> {
    const result = await paymentService.criarPagamentoCartao({
      inscricaoId:   params.inscricaoId,
      valorCentavos: params.valorCentavos,
      email:         params.email,
      cpf:           params.cpf,
      nomeCompleto:  params.nomeCompleto,
      token:         params.token,   // token do MercadoPago.js
      parcelas:      params.parcelas,
      descricao:     params.descricao,
    });

    return {
      gatewayId:           result.mercadopagoId,
      status:              result.status,
      statusDetail:        result.statusDetail,
      aprovado:            result.aprovado,
      pendingChallenge:    result.pendingChallenge,
      externalResourceUrl: result.externalResourceUrl,
      creq:                result.creq,
      cartaoUltimosDigitos: result.cartaoUltimosDigitos,
      cartaoBandeira:      result.cartaoBandeira,
    };
  }

  async consultarPagamento(gatewayId: string): Promise<ConsultaResult> {
    const result = await paymentService.consultarPagamento(gatewayId);
    return {
      id:               result.id,
      status:           result.status,
      statusDetail:     result.statusDetail,
      valorCentavos:    Math.round(result.transactionAmount * 100),
      dateApproved:     result.dateApproved,
      externalReference: result.externalReference,
    };
  }

  async estornarPagamento(params: { gatewayId: string; amountCentavos?: number }): Promise<EstornoResult> {
    return paymentService.refundPayment({
      mercadopagoId: params.gatewayId,
      amountCentavos: params.amountCentavos,
    });
  }

  /** MP Payouts requer habilitação especial — não disponível por padrão. */
  async executarTransferenciaPix(_params: TransferenciaPixParams): Promise<TransferenciaResult> {
    throw new Error(
      'MercadoPago não suporta transferências PIX neste plano. ' +
      'Configure PAYMENT_GATEWAY=asaas para habilitar cash-out.'
    );
  }

  async consultarTransferencia(_gatewayTransfId: string): Promise<TransferenciaResult> {
    throw new Error('MercadoPago não suporta consulta de transferências PIX.');
  }

  async consultarSaldo(): Promise<SaldoResult> {
    throw new Error('MercadoPago não suporta consulta de saldo via API neste plano.');
  }

  mapearStatus(mpStatus: string): StatusPagamento {
    return paymentService.mapearStatus(mpStatus);
  }

  mapearStatusTransferencia(_gatewayStatus: string): StatusTransferenciaInterna {
    return 'PENDENTE';
  }
}

export const mpGateway = new MercadoPagoGateway();
