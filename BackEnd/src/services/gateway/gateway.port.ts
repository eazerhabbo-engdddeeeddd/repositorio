/**
 * gateway.port.ts
 *
 * Interface única de gateway de pagamento.
 * Qualquer gateway (Asaas, MercadoPago, etc.) implementa esta interface.
 * Rotas e workers só conhecem esta interface — nunca o gateway diretamente.
 */

import type { StatusPagamento } from '@prisma/client';

// ─── Parâmetros de entrada ─────────────────────────────────────────────────────────────────

/** Split de pagamento para subconta */
export interface SplitItem {
  walletId: string;
  fixedValue?: number;       // valor fixo em reais
  percentualValue?: number;  // percentual sobre o valor líquido
}

export interface CriarPagamentoPixParams {
  inscricaoId: string;
  valorCentavos: number;
  email: string;
  cpf: string;
  nomeCompleto: string;
  descricao?: string;
  vencimentoMinutos?: number; // default: 30
  split?: SplitItem[];        // split para subconta do evento
}

export interface CriarPagamentoCartaoParams {
  inscricaoId: string;
  valorCentavos: number;
  email: string;
  cpf: string;
  nomeCompleto: string;
  telefone?: string;
  cep?: string;
  enderecoNumero?: string;
  token: string; // MP: token do MercadoPago.js | Asaas: creditCardToken
  parcelas: number;
  descricao?: string;
  split?: SplitItem[];        // split para subconta do evento
}

export interface TokenizarCartaoParams {
  inscricaoId: string; // usado para buscar cpf/email/nome
  cpf: string;
  email: string;
  nomeCompleto: string;
  telefone?: string;
  cep?: string;
  enderecoNumero?: string;
  holderName: string;
  number: string;
  expiryMonth: string;
  expiryYear: string;
  ccv: string;
}

export interface TransferenciaPixParams {
  externalReference: string;   // UUID idempotente
  valorCentavos: number;
  descricao?: string;
  pixChave: string;
  pixTipoChave: 'CPF' | 'CNPJ' | 'EMAIL' | 'TELEFONE' | 'CHAVE_ALEATORIA';
  apiKeyOverride?: string;     // apiKey da subconta (para despesas de evento)
}

// ─── Resultados padronizados ──────────────────────────────────────────────────

export interface ResultadoPix {
  gatewayId: string;
  status: string;            // status raw da gateway
  qrCode: string | null;     // base64 da imagem QR
  copiaECola: string | null; // string "copia e cola"
  vencimento: Date;
}

export interface ResultadoCartao {
  gatewayId: string;
  status: string;
  statusDetail: string | null;
  aprovado: boolean;
  pendingChallenge: boolean;
  externalResourceUrl: string | null;
  creq: string | null;
  cartaoUltimosDigitos: string | null;
  cartaoBandeira: string | null;
}

export interface ResultadoTokenizacao {
  creditCardToken: string;
  brand: string | null;
  lastFour: string | null;
}

export interface ConsultaResult {
  id: string;
  status: string;            // status raw da gateway
  statusDetail: string | null;
  valorCentavos: number;
  dateApproved: string | null;
  externalReference: string | null;
}

export interface EstornoResult {
  refundId: string | null;
  status: string;
}

export interface TransferenciaResult {
  gatewayTransfId: string;
  gatewayStatus: string;       // status raw da gateway
  statusInterno: StatusTransferenciaInterna;
}

export type StatusTransferenciaInterna =
  | 'PENDENTE'
  | 'PROCESSANDO'
  | 'APROVADA'
  | 'REJEITADA'
  | 'CANCELADA'
  | 'FALHA'
  | 'BLOQUEADA';

export interface SaldoResult {
  /** Saldo disponível para transferência (em centavos) */
  disponivelCentavos: number;
  /** Saldo total incluindo valores a receber (em centavos) */
  totalCentavos: number;
}

// ─── Interface do gateway ─────────────────────────────────────────────────────

export interface PaymentGateway {
  criarPagamentoPix(params: CriarPagamentoPixParams): Promise<ResultadoPix>;
  criarPagamentoCartao(params: CriarPagamentoCartaoParams): Promise<ResultadoCartao>;
  tokenizarCartao(params: TokenizarCartaoParams): Promise<ResultadoTokenizacao>;
  consultarPagamento(gatewayId: string): Promise<ConsultaResult>;
  estornarPagamento(params: { gatewayId: string; amountCentavos?: number }): Promise<EstornoResult>;
  executarTransferenciaPix(params: TransferenciaPixParams): Promise<TransferenciaResult>;
  consultarTransferencia(gatewayTransfId: string): Promise<TransferenciaResult>;
  consultarSaldo(): Promise<SaldoResult>;
  mapearStatus(gatewayStatus: string): StatusPagamento;
  mapearStatusTransferencia(gatewayStatus: string): StatusTransferenciaInterna;
}
