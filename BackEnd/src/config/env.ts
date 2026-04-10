import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(4000),

  DATABASE_URL: z.string().url(),
  DATABASE_REPLICA_URL: z.string().url().optional(),

  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default('7d'),

  // Access + Refresh tokens
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  ACCESS_TOKEN_TTL_MIN: z.coerce.number().default(15),
  REFRESH_TOKEN_TTL_DAYS_TEMP: z.coerce.number().default(1),
  REFRESH_TOKEN_TTL_DAYS_PERSIST: z.coerce.number().default(30),

  // Cookies
  COOKIE_NAME_ACCESS: z.string().default('cp_access'),
  COOKIE_NAME_REFRESH: z.string().default('cp_refresh'),
  COOKIE_SECURE: z.string().transform(v => v === 'true').default('false'),
  COOKIE_SAMESITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  COOKIE_DOMAIN: z.string().optional(),

  // CSRF allowlist
  ALLOWED_ORIGINS: z.string().default('http://localhost:3000'),

  FRONTEND_URL: z.string().url().default('http://localhost:3000'),
  BACKEND_URL: z.string().url().default('http://localhost:4000'),

  // Mercado Pago - Webhook Secret (HMAC signature verification)
  MERCADOPAGO_WEBHOOK_SECRET: z.string().optional(),

  // Mercado Pago - Modo
  MERCADOPAGO_USE_TEST: z.string()
    .transform(val => val === 'true')
    .default('true'),

  // Mercado Pago - Teste
  MERCADOPAGO_ACCESS_TOKEN_TEST: z.string().optional(),
  MERCADOPAGO_PUBLIC_KEY_TEST: z.string().optional(),

  // Mercado Pago - Produção
  MERCADOPAGO_ACCESS_TOKEN_PROD: z.string().optional(),
  MERCADOPAGO_PUBLIC_KEY_PROD: z.string().optional(),

  // Configurações de Inscrição
  TEMPO_RESERVA_MINUTOS: z.coerce.number().default(8),
  TEMPO_OFERTA_FILA_MINUTOS: z.coerce.number().default(30),

  // Gateway de pagamento ativo
  PAYMENT_GATEWAY: z.enum(['mercadopago', 'asaas']).default('mercadopago'),

  // Asaas
  ASAAS_API_KEY: z.string().optional(),
  ASAAS_ENVIRONMENT: z.enum(['sandbox', 'production']).default('sandbox'),
  ASAAS_WEBHOOK_TOKEN: z.string().optional(),
  ASAAS_TRANSFERS_WEBHOOK_TOKEN: z.string().optional(),

  // Asaas Subcontas
  ASAAS_SUBCONTA_CPFCNPJ: z.string().optional(),     // CNPJ/CPF titular das subcontas
  ASAAS_SUBCONTA_PHONE: z.string().optional(),        // Telefone para criação das subcontas
  ASAAS_SUBCONTA_CEP: z.string().optional(),          // CEP do endereço
  ASAAS_SUBCONTA_ENDERECO: z.string().optional(),     // Logradouro
  ASAAS_SUBCONTA_NUMERO: z.string().optional(),       // Número
  ASAAS_SUBCONTA_BAIRRO: z.string().optional(),       // Bairro
  ASAAS_SUBCONTA_NASCIMENTO: z.string().optional(), // Data de nascimento CPF (YYYY-MM-DD)
  ASAAS_SUBCONTA_INCOME: z.string().optional(),    // Renda/faturamento mensal em R$ (ex: 5000)

  // Resend (Email)
  RESEND_API_KEY: z.string().min(1, 'RESEND_API_KEY é obrigatória'),
  EMAIL_FROM: z.string().default('ContaPassos <no-reply@contapassos.com.br>'),

  // Recuperação de senha
  RESET_TOKEN_TTL_MIN: z.coerce.number().default(30),
  FORGOT_RATE_LIMIT_MAX: z.coerce.number().default(5),
  FORGOT_RATE_LIMIT_WINDOW_MIN: z.coerce.number().default(15),
  RESET_RATE_LIMIT_MAX: z.coerce.number().default(10),
  RESET_RATE_LIMIT_WINDOW_MIN: z.coerce.number().default(15),

  // Redis (rate limiting compartilhado entre réplicas)
  REDIS_URL: z.string().optional(),

  // Rate Limiting — APIs externas (requests por minuto)
  RATE_LIMIT_EMAIL_PER_MINUTE: z.coerce.number().default(100),
  RATE_LIMIT_CLAUDE_PER_MINUTE: z.coerce.number().default(50),
  RATE_LIMIT_PIX_PER_MINUTE: z.coerce.number().default(20),

  // Cloudflare R2
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET: z.string().default('contapassos'),
  R2_ENDPOINT: z.string().optional(),
  R2_PUBLIC_BASE_URL: z.string().optional().default(''),

  // Upload
  UPLOAD_MAX_BYTES: z.coerce.number().default(3145728),

  // API Brasil — Dados Cadastrais CPF (pré-pago por créditos)
  // Obter no painel: https://apibrasil.com.br
  APIBRASIL_BEARER_TOKEN: z.string().optional(),

  // Anthropic (Claude AI)
  ANTHROPIC_API_KEY: z.string().optional(),

  // Google OAuth
  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(''),
  GOOGLE_CALLBACK_URL: z.string().default('http://localhost:4000/api/auth/google/callback'),
});

const _env = envSchema.safeParse(process.env);

if (!_env.success) {
  console.error('❌ Variaveis de ambiente invalidas:');
  console.error(_env.error.format());
  throw new Error('Variaveis de ambiente invalidas');
}

// Validação extra: MERCADOPAGO_WEBHOOK_SECRET recomendado em produção
if (_env.data.NODE_ENV === 'production' && !_env.data.MERCADOPAGO_WEBHOOK_SECRET) {
  console.warn('⚠️  MERCADOPAGO_WEBHOOK_SECRET não configurado — verificação HMAC de webhooks desativada');
}

const envData = _env.data;

// Helper para obter credenciais do Mercado Pago
function getMercadopagoAccessToken(): string {
  const useTest = envData.MERCADOPAGO_USE_TEST;
  const token = useTest
    ? envData.MERCADOPAGO_ACCESS_TOKEN_TEST
    : envData.MERCADOPAGO_ACCESS_TOKEN_PROD;

  if (!token) {
    throw new Error(
      `Access Token Mercado Pago não configurado para modo ${useTest ? 'TESTE' : 'PRODUÇÃO'}`
    );
  }

  return token;
}

function getMercadopagoPublicKey(): string {
  const useTest = envData.MERCADOPAGO_USE_TEST;
  const key = useTest
    ? envData.MERCADOPAGO_PUBLIC_KEY_TEST
    : envData.MERCADOPAGO_PUBLIC_KEY_PROD;

  if (!key) {
    throw new Error(
      `Public Key Mercado Pago não configurada para modo ${useTest ? 'TESTE' : 'PRODUÇÃO'}`
    );
  }

  return key;
}

export const env = {
  ...envData,

  // Helpers para Mercado Pago
  get mercadopagoAccessToken(): string {
    return getMercadopagoAccessToken();
  },

  get mercadopagoPublicKey(): string {
    return getMercadopagoPublicKey();
  },

  get mercadopagoModo(): 'TESTE' | 'PRODUÇÃO' {
    return envData.MERCADOPAGO_USE_TEST ? 'TESTE' : 'PRODUÇÃO';
  },

  // Helpers
  isDevelopment: envData.NODE_ENV === 'development',
  isProduction: envData.NODE_ENV === 'production',
  uploadMaxBytes: envData.UPLOAD_MAX_BYTES,
};

// Log de inicialização
console.log('✅ Variáveis de ambiente validadas');
console.log(`📊 Ambiente: ${env.NODE_ENV}`);
console.log(`💳 Mercado Pago: Modo ${env.MERCADOPAGO_USE_TEST ? 'TESTE 🧪' : 'PRODUÇÃO 🚀'}`);
