/**
 * test-webhook-hmac.ts
 *
 * Valida localmente que a verificação HMAC-SHA256 do webhook Mercado Pago
 * está funcionando corretamente.
 *
 * Uso: cd BackEnd && npx tsx scripts/test-webhook-hmac.ts
 *
 * Pré-requisito: servidor rodando em http://localhost:4000
 */

import 'dotenv/config';
import crypto from 'crypto';

const BASE_URL = process.env.BACKEND_URL ?? 'http://localhost:4000';
const SECRET = process.env.MERCADOPAGO_WEBHOOK_SECRET;

if (!SECRET) {
  console.error('❌ MERCADOPAGO_WEBHOOK_SECRET não configurado no .env');
  process.exit(1);
}

const ENDPOINT = `${BASE_URL}/api/webhooks/mercadopago`;

function gerarAssinatura(paymentId: string, xRequestId: string, secret: string): string {
  const ts = Math.floor(Date.now() / 1000).toString();
  const message = `id:${paymentId};request-id:${xRequestId};ts:${ts}`;
  const v1 = crypto.createHmac('sha256', secret).update(message).digest('hex');
  return `ts=${ts},v1=${v1}`;
}

const body = {
  type: 'payment',
  data: { id: '999999999' },
};

async function testar(descricao: string, headers: Record<string, string>, esperado: number) {
  try {
    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
    });
    const passou = res.status === esperado;
    console.log(`${passou ? '✅' : '❌'} ${descricao}: HTTP ${res.status} (esperado ${esperado})`);
    if (!passou) process.exitCode = 1;
  } catch (err) {
    console.error(`❌ ${descricao}: erro de rede —`, (err as Error).message);
    process.exitCode = 1;
  }
}

void (async () => {
  const paymentId = String(body.data.id);
  const xRequestId = crypto.randomUUID();
  const assinaturaValida = gerarAssinatura(paymentId, xRequestId, SECRET!);

  await testar('Assinatura válida       → 200', {
    'x-signature': assinaturaValida,
    'x-request-id': xRequestId,
  }, 200);

  await testar('Sem assinatura          → 401', {}, 401);

  await testar('Assinatura inválida     → 401', {
    'x-signature': 'ts=0,v1=0000000000000000000000000000000000000000000000000000000000000000',
    'x-request-id': crypto.randomUUID(),
  }, 401);

  console.log('\nSe todos ✅ — verificação HMAC funcionando corretamente.');
})();
