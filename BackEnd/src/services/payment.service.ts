import { MercadoPagoConfig, Payment, PaymentRefund, Preference } from 'mercadopago';
import { addMinutes } from 'date-fns';
import { env } from '../config/env.js';

// ============================================
// CONFIGURAR MERCADO PAGO
// ============================================

const client = new MercadoPagoConfig({
  accessToken: env.mercadopagoAccessToken,
});

const payment = new Payment(client);
const paymentRefund = new PaymentRefund(client);
const preference = new Preference(client);

console.log(`[Mercado Pago] ✅ Configurado em modo: ${env.mercadopagoModo}`);
console.log(`[Mercado Pago] 🔑 Token prefix: ${env.mercadopagoAccessToken.substring(0, 30)}...`);

// ============================================
// INTERFACES
// ============================================

interface CriarPagamentoPixParams {
  inscricaoId: string;
  valorCentavos: number;
  email: string;
  cpf: string;
  nomeCompleto: string;
  descricao?: string;
  vencimento?: Date;
}

interface CriarPagamentoCartaoParams {
  inscricaoId: string;
  valorCentavos: number;
  email: string;
  cpf: string;
  nomeCompleto: string;
  token: string;
  parcelas: number;
  descricao?: string;
}

interface ResultadoPix {
  mercadopagoId: string;
  status: string;
  qrCode: string | null;
  qrCodeBase64: string | null;
  copiaECola: string | null;
  vencimento: Date;
}

interface ResultadoCartao {
  mercadopagoId: string;
  status: string;
  statusDetail: string | null;
  aprovado: boolean;
  pendingChallenge: boolean;
  externalResourceUrl: string | null;
  creq: string | null;
  cartaoUltimosDigitos: string | null;
  cartaoBandeira: string | null;
}

// ============================================
// PAYMENT SERVICE
// ============================================

export class PaymentService {

  /**
   * Criar pagamento PIX
   */
  async criarPagamentoPix(params: CriarPagamentoPixParams): Promise<ResultadoPix> {
    try {
      const valorReais = params.valorCentavos / 100;
      const descricao = params.descricao || 'Inscricao Conta Passos';

      // Logs de debug
      console.log('═══════════════════════════════════════');
      console.log('[MP PIX] 🔍 Iniciando criação de pagamento');
      console.log(`[MP PIX] 🎯 Modo: ${env.mercadopagoModo}`);
      console.log(`[MP PIX] 💰 Valor: R$ ${valorReais.toFixed(2)}`);
      console.log(`[MP PIX] 📧 Email: ${params.email}`);
      console.log(`[MP PIX] 🆔 CPF: ${params.cpf.substring(0, 3)}***`);
      console.log(`[MP PIX] 🔑 Token prefix: ${env.mercadopagoAccessToken.substring(0, 30)}...`);
      console.log('═══════════════════════════════════════');

      const nome = params.nomeCompleto.split(' ');
      const firstName = nome[0];
      const lastName = nome.slice(1).join(' ') || firstName;

      // Só envia notification_url se não for localhost
      const isLocalhost = env.BACKEND_URL.includes('localhost') || env.BACKEND_URL.includes('127.0.0.1');

      const response = await payment.create({
        body: {
          transaction_amount: valorReais,
          description: descricao,
          payment_method_id: 'pix',
          payer: {
            email: params.email,
            first_name: firstName,
            last_name: lastName,
            identification: {
              type: 'CPF',
              number: params.cpf.replace(/\D/g, ''),
            },
          },
          external_reference: params.inscricaoId,
          date_of_expiration: (params.vencimento ?? addMinutes(new Date(), 30)).toISOString(),
          ...(isLocalhost ? {} : { notification_url: `${env.BACKEND_URL}/api/webhooks/mercadopago` }),
        },
        requestOptions: {
          idempotencyKey: `pix-${params.inscricaoId}`,
        },
      });

      const qrCode = response.point_of_interaction?.transaction_data?.qr_code || null;
      const qrCodeBase64 = response.point_of_interaction?.transaction_data?.qr_code_base64 || null;

      console.log(`[MP PIX] Pagamento criado: ${response.id} - Status: ${response.status}`);

      return {
        mercadopagoId: String(response.id),
        status: response.status || 'pending',
        qrCode,
        qrCodeBase64,
        copiaECola: qrCode,
        vencimento: params.vencimento ?? addMinutes(new Date(), 30),
      };

    } catch (error: any) {
      console.error('═══════════════════════════════════════');
      console.error('[MP PIX] ❌ ERRO DETALHADO:');
      console.error('[MP PIX] Message:', error.message);
      console.error('[MP PIX] Status:', error.status);

      if (error.cause) {
        console.error('[MP PIX] Cause:', JSON.stringify(error.cause, null, 2));
      }
      if (error.response) {
        console.error('[MP PIX] Response:', JSON.stringify(error.response, null, 2));
      }

      console.error('═══════════════════════════════════════');

      throw new Error(error.message || 'Erro ao criar pagamento PIX');
    }
  }

  /**
   * Criar pagamento com Cartao de Credito
   */
  async criarPagamentoCartao(params: CriarPagamentoCartaoParams): Promise<ResultadoCartao> {
    try {
      const valorReais = params.valorCentavos / 100;
      const descricao = params.descricao || 'Inscricao Conta Passos';

      // Logs de debug
      console.log('═══════════════════════════════════════');
      console.log('[MP Cartao] 🔍 Iniciando pagamento com cartão');
      console.log(`[MP Cartao] 🎯 Modo: ${env.mercadopagoModo}`);
      console.log(`[MP Cartao] 💰 Valor: R$ ${valorReais.toFixed(2)} em ${params.parcelas}x`);
      console.log(`[MP Cartao] 📧 Email: ${params.email}`);
      console.log(`[MP Cartao] 🔑 Token prefix: ${env.mercadopagoAccessToken.substring(0, 30)}...`);
      console.log('═══════════════════════════════════════');

      // Janela de 5min para permitir retries legítimos, mas bloquear duplicatas na mesma janela
      const janela = Math.floor(Date.now() / (5 * 60 * 1000));

      const response = await payment.create({
        body: {
          transaction_amount: valorReais,
          token: params.token,
          description: descricao,
          installments: params.parcelas,
          three_d_secure_mode: 'optional',
          payer: {
            email: params.email,
            identification: {
              type: 'CPF',
              number: params.cpf.replace(/\D/g, ''),
            },
          },
          external_reference: params.inscricaoId,
          notification_url: `${env.BACKEND_URL}/api/webhooks/mercadopago`,
        },
        requestOptions: {
          idempotencyKey: `cartao-${params.inscricaoId}-${janela}`,
        },
      });

      const pendingChallenge = response.status_detail === 'pending_challenge';
      const threeDsInfo = (response as any).three_ds_info;

      console.log(`[MP Cartao] Status: ${response.status} - ${response.status_detail}`);
      if (pendingChallenge) {
        console.log(`[MP Cartao] 🔐 3DS challenge requerido para pagamento ${response.id}`);
      }

      return {
        mercadopagoId: String(response.id),
        status: response.status || 'pending',
        statusDetail: response.status_detail || null,
        aprovado: response.status === 'approved',
        pendingChallenge,
        externalResourceUrl: threeDsInfo?.external_resource_url ?? null,
        creq: threeDsInfo?.creq ?? null,
        cartaoUltimosDigitos: response.card?.last_four_digits || null,
        cartaoBandeira: response.payment_method_id || null,
      };

    } catch (error: any) {
      console.error('═══════════════════════════════════════');
      console.error('[MP Cartao] ❌ ERRO DETALHADO:');
      console.error('[MP Cartao] Message:', error.message);
      console.error('[MP Cartao] Status:', error.status);

      if (error.cause) {
        console.error('[MP Cartao] Cause:', JSON.stringify(error.cause, null, 2));
      }
      if (error.response) {
        console.error('[MP Cartao] Response:', JSON.stringify(error.response, null, 2));
      }

      console.error('═══════════════════════════════════════');

      throw new Error(error.message || 'Erro ao processar pagamento com cartao');
    }
  }

  /**
   * Consultar pagamento (usado pelo webhook)
   */
  async consultarPagamento(mercadopagoId: string): Promise<{
    id: string;
    status: string;
    statusDetail: string | null;
    transactionAmount: number;
    dateApproved: string | null;
    externalReference: string | null;
  }> {
    try {
      const response = await payment.get({ id: mercadopagoId });

      return {
        id: String(response.id),
        status: response.status || 'unknown',
        statusDetail: response.status_detail || null,
        transactionAmount: response.transaction_amount || 0,
        dateApproved: response.date_approved || null,
        externalReference: response.external_reference || null,
      };

    } catch (error: any) {
      console.error('[MP Consultar] Erro:', error.message);
      throw new Error('Erro ao consultar pagamento');
    }
  }

  /**
   * Criar preferencia de pagamento (checkout pro)
   */
  async criarPreferencia(params: {
    inscricaoId: string;
    titulo: string;
    valorCentavos: number;
    email: string;
  }): Promise<{ preferenceId: string; initPoint: string }> {
    try {
      const valorReais = params.valorCentavos / 100;

      const response = await preference.create({
        body: {
          items: [
            {
              id: params.inscricaoId,
              title: params.titulo,
              quantity: 1,
              unit_price: valorReais,
            }
          ],
          payer: {
            email: params.email,
          },
          external_reference: params.inscricaoId,
          back_urls: {
            success: `${env.FRONTEND_URL}/pagamento/sucesso`,
            failure: `${env.FRONTEND_URL}/pagamento/erro`,
            pending: `${env.FRONTEND_URL}/pagamento/pendente`,
          },
          auto_return: 'approved',
          notification_url: `${env.BACKEND_URL}/api/webhooks/mercadopago`,
        }
      });

      return {
        preferenceId: response.id || '',
        initPoint: response.init_point || '',
      };

    } catch (error: any) {
      console.error('[MP Preferencia] Erro:', error.message);
      throw new Error('Erro ao criar preferencia de pagamento');
    }
  }

  /**
   * Reembolsar pagamento (total ou parcial)
   */
  async refundPayment(params: {
    mercadopagoId: string;
    amountCentavos?: number;
  }): Promise<{ refundId: string | null; status: string }> {
    try {
      const body: Record<string, unknown> = {};
      if (params.amountCentavos !== undefined) {
        body.amount = params.amountCentavos / 100;
      }

      console.log(`[MP Refund] Iniciando reembolso para pagamento ${params.mercadopagoId}`);

      const result = await paymentRefund.create({
        payment_id: Number(params.mercadopagoId),
        body,
        requestOptions: {
          idempotencyKey: `refund-${params.mercadopagoId}`,
        },
      });

      console.log(`[MP Refund] Reembolso criado: ${result.id} - Status: ${result.status}`);

      return {
        refundId: result.id ? String(result.id) : null,
        status: result.status ?? 'unknown',
      };
    } catch (error: any) {
      console.error('[MP Refund] Erro:', error.message);
      if (error.cause) console.error('[MP Refund] Cause:', JSON.stringify(error.cause, null, 2));

      // Detectar saldo insuficiente na conta Mercado Pago
      const msg: string = (error.message ?? '').toLowerCase();
      const causeCode: string = JSON.stringify(error.cause ?? '').toLowerCase();
      const isInsufficientBalance =
        msg.includes('insufficient') ||
        msg.includes('balance') ||
        causeCode.includes('insufficient') ||
        causeCode.includes('balance');

      if (isInsufficientBalance) {
        throw new Error('Saldo insuficiente na conta Mercado Pago para processar o reembolso');
      }

      throw new Error(error.message || 'Erro ao processar reembolso');
    }
  }

  /**
   * Mapear status do Mercado Pago para status interno
   */
  mapearStatus(mpStatus: string): 'PENDENTE' | 'PROCESSANDO' | 'APROVADO' | 'RECUSADO' | 'CANCELADO' | 'REEMBOLSADO' | 'ESTORNADO' {
    const statusMap: Record<string, 'PENDENTE' | 'PROCESSANDO' | 'APROVADO' | 'RECUSADO' | 'CANCELADO' | 'REEMBOLSADO' | 'ESTORNADO'> = {
      'pending': 'PENDENTE',
      'in_process': 'PROCESSANDO',
      'approved': 'APROVADO',
      'rejected': 'RECUSADO',
      'cancelled': 'CANCELADO',
      'refunded': 'REEMBOLSADO',
      'charged_back': 'ESTORNADO',
    };

    return statusMap[mpStatus] || 'PENDENTE';
  }
}

export const paymentService = new PaymentService();
