import { MercadoPagoConfig, Payment, Preference } from 'mercadopago';
import { addMinutes } from 'date-fns';
import { env } from '../config/env.js';

// ============================================
// CONFIGURAR MERCADO PAGO
// ============================================

const client = new MercadoPagoConfig({
  accessToken: env.MERCADOPAGO_ACCESS_TOKEN,
});

const payment = new Payment(client);
const preference = new Preference(client);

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

      console.log(`[MP PIX] Criando pagamento de R$ ${valorReais.toFixed(2)}`);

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
          ...(isLocalhost ? {} : { notification_url: `${env.BACKEND_URL}/api/webhooks/mercadopago` }),
        }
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
        vencimento: addMinutes(new Date(), 30),
      };

    } catch (error: any) {
      console.error('[MP PIX] Erro:', error.message);
      console.error('[MP PIX] Erro completo:', JSON.stringify(error, null, 2));
      if (error.cause) {
        console.error('[MP PIX] Cause:', JSON.stringify(error.cause, null, 2));
      }
      if (error.response) {
        console.error('[MP PIX] Response:', JSON.stringify(error.response, null, 2));
      }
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

      console.log(`[MP Cartao] Criando pagamento de R$ ${valorReais.toFixed(2)} em ${params.parcelas}x`);

      const response = await payment.create({
        body: {
          transaction_amount: valorReais,
          token: params.token,
          description: descricao,
          installments: params.parcelas,
          payer: {
            email: params.email,
            identification: {
              type: 'CPF',
              number: params.cpf.replace(/\D/g, ''),
            },
          },
          external_reference: params.inscricaoId,
          notification_url: `${env.BACKEND_URL}/api/webhooks/mercadopago`,
        }
      });

      console.log(`[MP Cartao] Status: ${response.status} - ${response.status_detail}`);

      return {
        mercadopagoId: String(response.id),
        status: response.status || 'pending',
        statusDetail: response.status_detail || null,
        aprovado: response.status === 'approved',
        cartaoUltimosDigitos: response.card?.last_four_digits || null,
        cartaoBandeira: response.payment_method_id || null,
      };

    } catch (error: any) {
      console.error('[MP Cartao] Erro:', error.message);
      if (error.cause) {
        console.error('[MP Cartao] Detalhes:', JSON.stringify(error.cause, null, 2));
      }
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
   * Mapear status do Mercado Pago para status interno
   */
  mapearStatus(mpStatus: string): 'PENDENTE' | 'PROCESSANDO' | 'APROVADO' | 'RECUSADO' | 'CANCELADO' {
    const statusMap: Record<string, 'PENDENTE' | 'PROCESSANDO' | 'APROVADO' | 'RECUSADO' | 'CANCELADO'> = {
      'pending': 'PENDENTE',
      'in_process': 'PROCESSANDO',
      'approved': 'APROVADO',
      'rejected': 'RECUSADO',
      'cancelled': 'CANCELADO',
      'refunded': 'CANCELADO',
      'charged_back': 'CANCELADO',
    };

    return statusMap[mpStatus] || 'PENDENTE';
  }
}

export const paymentService = new PaymentService();
