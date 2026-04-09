/**
 * Script de teste — chama o endpoint de transferência do Asaas
 * progressivamente para identificar qual campo causa o 400.
 *
 * Uso: node test-transfer.mjs
 */

import 'dotenv/config';

const API_KEY = process.env.ASAAS_API_KEY;
const BASE = process.env.ASAAS_ENVIRONMENT === 'production'
  ? 'https://www.asaas.com/api/v3'
  : 'https://sandbox.asaas.com/api/v3';

if (!API_KEY) { console.error('❌ ASAAS_API_KEY não encontrada no .env'); process.exit(1); }

console.log(`🔑 API Key: "${API_KEY.substring(0, 15)}..." (${API_KEY.length} chars)`);
console.log(`🌐 Base URL: ${BASE}\n`);

// Testes progressivos
const testes = [
  {
    nome: 'Teste 1: Campos mínimos (value + operationType + pixKey + pixKeyType)',
    body: {
      value: 5.00,
      operationType: 'PIX',
      pixAddressKey: 'pedrovasconcellos2003@gmail.com',
      pixAddressKeyType: 'EMAIL',
    },
  },
  {
    nome: 'Teste 2: + description',
    body: {
      value: 5.00,
      operationType: 'PIX',
      pixAddressKey: 'pedrovasconcellos2003@gmail.com',
      pixAddressKeyType: 'EMAIL',
      description: 'teste',
    },
  },
  {
    nome: 'Teste 3: + externalReference',
    body: {
      value: 5.00,
      operationType: 'PIX',
      pixAddressKey: 'pedrovasconcellos2003@gmail.com',
      pixAddressKeyType: 'EMAIL',
      description: 'teste',
      externalReference: `test-${Date.now()}`,
    },
  },
];

for (const t of testes) {
  console.log(`━━━ ${t.nome} ━━━`);
  console.log(`📤 Body: ${JSON.stringify(t.body)}`);

  try {
    const res = await fetch(`${BASE}/transfers`, {
      method: 'POST',
      headers: {
        'access_token': API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(t.body),
    });

    const text = await res.text();
    console.log(`📥 Status: ${res.status}`);
    console.log(`📥 Body: ${text || '(vazio)'}`);

    if (res.ok) {
      console.log(`✅ SUCESSO — parando aqui (não vamos transferir mais dinheiro)`);
      process.exit(0);
    } else {
      console.log(`❌ FALHA ${res.status}\n`);
    }
  } catch (err) {
    console.error(`💥 Erro de rede: ${err.message}\n`);
  }
}

console.log('\n🏁 Todos os testes falharam.');
