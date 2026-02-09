/**
 * Mercado Pago SDK Configuration
 *
 * Este arquivo configura o SDK do Mercado Pago para tokenização de cartões.
 * IMPORTANTE: Apenas a PUBLIC_KEY é exposta aqui (seguro para o cliente).
 * O ACCESS_TOKEN nunca deve ser exposto no frontend.
 */

// Tipagens do Mercado Pago
declare global {
  interface Window {
    MercadoPago: any;
  }
}

export interface CardFormData {
  cardNumber: string;
  cardholderName: string;
  expirationMonth: string;
  expirationYear: string;
  securityCode: string;
  identificationType: string;
  identificationNumber: string;
}

export interface CardToken {
  id: string;
  first_six_digits: string;
  last_four_digits: string;
  expiration_month: number;
  expiration_year: number;
  cardholder: {
    name: string;
    identification: {
      type: string;
      number: string;
    };
  };
}

export interface Installment {
  installments: number;
  recommended_message: string;
  installment_amount: number;
  total_amount: number;
}

let mpInstance: any = null;

/**
 * Carrega o SDK do Mercado Pago dinamicamente
 */
export function loadMercadoPagoSDK(): Promise<void> {
  return new Promise((resolve, reject) => {
    // Se já carregou, resolve imediatamente
    if (window.MercadoPago) {
      resolve();
      return;
    }

    // Verifica se já existe o script
    const existingScript = document.getElementById('mercadopago-sdk');
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve());
      return;
    }

    // Cria e carrega o script
    const script = document.createElement('script');
    script.id = 'mercadopago-sdk';
    script.src = 'https://sdk.mercadopago.com/js/v2';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Falha ao carregar SDK do Mercado Pago'));
    document.head.appendChild(script);
  });
}

/**
 * Obtém instância do Mercado Pago
 */
export function getMercadoPagoInstance(): any {
  if (!mpInstance && window.MercadoPago) {
    const publicKey = process.env.NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY;

    if (!publicKey) {
      throw new Error('NEXT_PUBLIC_MERCADOPAGO_PUBLIC_KEY não configurada');
    }

    mpInstance = new window.MercadoPago(publicKey, {
      locale: 'pt-BR',
    });
  }

  return mpInstance;
}

/**
 * Cria um token do cartão para enviar ao backend
 * O número do cartão NUNCA é enviado ao nosso servidor
 */
export async function createCardToken(cardData: CardFormData): Promise<CardToken> {
  const mp = getMercadoPagoInstance();

  if (!mp) {
    throw new Error('SDK do Mercado Pago não inicializado');
  }

  try {
    const cardToken = await mp.createCardToken({
      cardNumber: cardData.cardNumber.replace(/\s/g, ''),
      cardholderName: cardData.cardholderName,
      cardExpirationMonth: cardData.expirationMonth,
      cardExpirationYear: cardData.expirationYear,
      securityCode: cardData.securityCode,
      identificationType: cardData.identificationType,
      identificationNumber: cardData.identificationNumber.replace(/\D/g, ''),
    });

    return cardToken;
  } catch (error: any) {
    console.error('Erro ao criar token do cartão:', error);

    // Mapeia erros comuns para mensagens amigáveis
    const errorMessages: Record<string, string> = {
      '205': 'Número do cartão inválido',
      '208': 'Mês de expiração inválido',
      '209': 'Ano de expiração inválido',
      '212': 'Tipo de documento inválido',
      '213': 'Número do documento inválido',
      '214': 'Número do documento inválido',
      '220': 'Bandeira do cartão não suportada',
      '221': 'Nome do titular inválido',
      '224': 'Código de segurança inválido',
      'E301': 'Número do cartão inválido',
      'E302': 'Código de segurança inválido',
    };

    const errorCode = error.cause?.[0]?.code || error.message;
    const friendlyMessage = errorMessages[errorCode] || 'Erro ao processar dados do cartão. Verifique as informações.';

    throw new Error(friendlyMessage);
  }
}

/**
 * Obtém parcelas disponíveis para um valor
 */
export async function getInstallments(
  bin: string,
  amount: number
): Promise<Installment[]> {
  const mp = getMercadoPagoInstance();

  if (!mp) {
    throw new Error('SDK do Mercado Pago não inicializado');
  }

  try {
    const response = await mp.getInstallments({
      amount: String(amount),
      bin: bin,
    });

    if (response && response[0]?.payer_costs) {
      return response[0].payer_costs.map((cost: any) => ({
        installments: cost.installments,
        recommended_message: cost.recommended_message,
        installment_amount: cost.installment_amount,
        total_amount: cost.total_amount,
      }));
    }

    return [];
  } catch (error) {
    console.error('Erro ao obter parcelas:', error);
    return [];
  }
}

/**
 * Identifica a bandeira do cartão pelo BIN (6 primeiros dígitos)
 */
export async function getPaymentMethod(bin: string): Promise<string | null> {
  const mp = getMercadoPagoInstance();

  if (!mp || bin.length < 6) {
    return null;
  }

  try {
    const response = await mp.getPaymentMethods({ bin });
    return response.results?.[0]?.id || null;
  } catch (error) {
    console.error('Erro ao identificar bandeira:', error);
    return null;
  }
}
