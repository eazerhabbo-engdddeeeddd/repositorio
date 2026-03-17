# MP Webhook Secret — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ativar verificação HMAC-SHA256 para webhooks do Mercado Pago, melhorar logs de rejeição e documentar a variável de ambiente.

**Architecture:** O código de verificação já existe em `webhooks.routes.ts`. Basta configurar o secret no `.env`, melhorar dois `console.warn` para incluir dados diagnósticos, criar `.env.example` e um script de teste local.

**Tech Stack:** Fastify + TypeScript, `tsx` para scripts, `crypto` nativo do Node.js (já em uso).

---

## Chunk 1: Configuração de ambiente + documentação

### Task 1: Adicionar secret ao `.env`

**Files:**
- Modify: `BackEnd/.env`

- [ ] **Step 1: Abrir `BackEnd/.env` e localizar o bloco Mercado Pago**

O bloco começa em torno da linha 34 com o comentário `# Mercado Pago`.

- [ ] **Step 2: Adicionar a variável após as credenciais de produção**

Adicionar estas duas linhas após `MERCADOPAGO_PUBLIC_KEY_PROD=...`:

```env

# Mercado Pago - Webhook Secret (verificação HMAC-SHA256 das notificações)
MERCADOPAGO_WEBHOOK_SECRET=<seu_webhook_secret_aqui>
```

> O valor real foi fornecido pelo usuário — preenchê-lo diretamente no arquivo `.env` local e no Railway. Nunca commitar o valor real.

- [ ] **Step 3: Verificar que `.env` está no `.gitignore`**

```bash
cd BackEnd && grep -n "\.env" .gitignore
```

Esperado: linha com `.env` ou `.env*` (não commitar o secret).

---

### Task 2: Criar `BackEnd/.env.example`

**Files:**
- Create: `BackEnd/.env.example`

- [ ] **Step 1: Criar o arquivo com todas as variáveis do `.env`, substituindo valores reais por placeholders**

Conteúdo completo:

```env
# Banco de dados (Neon)
DATABASE_URL=postgresql://USER:PASSWORD@HOST/DB?sslmode=require
DIRECT_URL=postgresql://USER:PASSWORD@HOST-DIRECT/DB?sslmode=require

# JWT (para autenticação) — manter para rotas legadas
JWT_SECRET=seu_jwt_secret_aqui_minimo_32_chars
JWT_EXPIRES_IN=7d

# JWT — Access + Refresh
JWT_ACCESS_SECRET=seu_jwt_access_secret_aqui_minimo_32_chars
JWT_REFRESH_SECRET=seu_jwt_refresh_secret_aqui_minimo_32_chars

# TTLs
ACCESS_TOKEN_TTL_MIN=15
REFRESH_TOKEN_TTL_DAYS_TEMP=1
REFRESH_TOKEN_TTL_DAYS_PERSIST=30

# Cookies
COOKIE_NAME_ACCESS=cp_access
COOKIE_NAME_REFRESH=cp_refresh
COOKIE_SECURE=false
COOKIE_SAMESITE=lax
COOKIE_DOMAIN=

# CSRF — allowlist exata (separar por vírgula para múltiplas origins)
ALLOWED_ORIGINS=http://localhost:3000

# Servidor
PORT=4000
NODE_ENV=development
BACKEND_URL=http://localhost:4000
FRONTEND_URL=http://localhost:3000

# Mercado Pago - Modo de operação (true = TESTE, false = PRODUÇÃO)
MERCADOPAGO_USE_TEST=true

# Mercado Pago - Credenciais de TESTE (desenvolvimento)
MERCADOPAGO_ACCESS_TOKEN_TEST=APP_USR-...
MERCADOPAGO_PUBLIC_KEY_TEST=APP_USR-...

# Mercado Pago - Credenciais de PRODUÇÃO
MERCADOPAGO_ACCESS_TOKEN_PROD=APP_USR-...
MERCADOPAGO_PUBLIC_KEY_PROD=APP_USR-...

# Mercado Pago - Webhook Secret (HMAC-SHA256)
# Obter em: Mercado Pago > Configurações > Webhooks > Ver secret
MERCADOPAGO_WEBHOOK_SECRET=seu_webhook_secret_aqui

# Configurações de Inscrição
TEMPO_RESERVA_MINUTOS=15
TEMPO_OFERTA_FILA_MINUTOS=30

# Cloudflare R2 (Upload de Imagens)
R2_ACCOUNT_ID=seu_account_id
R2_ACCESS_KEY_ID=sua_access_key
R2_SECRET_ACCESS_KEY=sua_secret_key
R2_BUCKET=contapassos
R2_ENDPOINT=https://SEU_ACCOUNT_ID.r2.cloudflarestorage.com
R2_PUBLIC_BASE_URL=https://pub-....r2.dev

# Upload limits (3MB)
UPLOAD_MAX_BYTES=3145728

# Anthropic (Claude AI — notificações personalizadas)
ANTHROPIC_API_KEY=sk-ant-...

# Resend (Email)
RESEND_API_KEY=re_...
EMAIL_FROM=ContaPassos <no-reply@seudominio.com>

# Redis (Upstash — rate limiting compartilhado entre réplicas)
REDIS_URL=rediss://default:PASSWORD@HOST:PORT

# Recuperação de senha
RESET_TOKEN_TTL_MIN=30
FORGOT_RATE_LIMIT_MAX=5
FORGOT_RATE_LIMIT_WINDOW_MIN=15
RESET_RATE_LIMIT_MAX=10
RESET_RATE_LIMIT_WINDOW_MIN=15
```

- [ ] **Step 2: Commitar `.env.example`**

```bash
cd BackEnd && git add .env.example && git commit -m "docs: adicionar .env.example com documentação de todas as variáveis"
```

---

## Chunk 2: Melhoria de logs no webhook handler

### Task 3: Melhorar logs de rejeição em `webhooks.routes.ts`

**Files:**
- Modify: `BackEnd/src/modules/webhooks/webhooks.routes.ts:97-110`

O trecho atual (linhas 97-110):
```typescript
if (env.MERCADOPAGO_WEBHOOK_SECRET) {
  const paymentId = String(body?.data?.id ?? '');
  if (!xSignature || !xRequestId) {
    console.warn('[Webhook MP] Assinatura ausente — rejeitado');
    return reply.status(401).send({ error: 'Assinatura ausente' });
  }
  if (!verificarAssinaturaMP(xSignature, xRequestId, paymentId, env.MERCADOPAGO_WEBHOOK_SECRET)) {
    console.warn('[Webhook MP] Assinatura inválida — rejeitado');
    return reply.status(401).send({ error: 'Assinatura inválida' });
  }
}
```

- [ ] **Step 1: Substituir os dois `console.warn` simples por logs estruturados**

Novo trecho:
```typescript
if (env.MERCADOPAGO_WEBHOOK_SECRET) {
  const paymentId = String(body?.data?.id ?? '');
  if (!xSignature || !xRequestId) {
    console.warn('[Webhook MP] Assinatura ausente — rejeitado', {
      xRequestId,
      paymentId,
      ip: request.ip,
      ts: new Date().toISOString(),
    });
    return reply.status(401).send({ error: 'Assinatura ausente' });
  }
  if (!verificarAssinaturaMP(xSignature, xRequestId, paymentId, env.MERCADOPAGO_WEBHOOK_SECRET)) {
    console.warn('[Webhook MP] Assinatura inválida — rejeitado', {
      xRequestId,
      paymentId,
      ip: request.ip,
      ts: new Date().toISOString(),
    });
    return reply.status(401).send({ error: 'Assinatura inválida' });
  }
}
```

- [ ] **Step 2: Verificar que o TypeScript compila sem erros**

```bash
cd BackEnd && npx tsc --noEmit
```

Esperado: nenhum erro.

- [ ] **Step 3: Commitar**

```bash
cd BackEnd && git add src/modules/webhooks/webhooks.routes.ts && git commit -m "fix: adicionar dados diagnósticos nos logs de rejeição de webhook MP"
```

---

## Chunk 3: Script de validação local

### Task 4: Criar `BackEnd/scripts/test-webhook-hmac.ts`

**Files:**
- Create: `BackEnd/scripts/test-webhook-hmac.ts`

- [ ] **Step 1: Criar o script**

```typescript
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

const paymentId = String(body.data.id);
const xRequestId = crypto.randomUUID();
const assinaturaValida = gerarAssinatura(paymentId, xRequestId, SECRET);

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
```

- [ ] **Step 2: Rodar o script com o servidor local ativo**

```bash
cd BackEnd && npm run dev
# Em outro terminal:
cd BackEnd && npx tsx scripts/test-webhook-hmac.ts
```

Esperado:
```
✅ Assinatura válida       → 200: HTTP 200 (esperado 200)
✅ Sem assinatura          → 401: HTTP 401 (esperado 401)
✅ Assinatura inválida     → 401: HTTP 401 (esperado 401)

Se todos ✅ — verificação HMAC funcionando corretamente.
```

> **Nota:** O teste "Assinatura válida → 200" vai tentar consultar o MP para o payment ID `999999999` (inexistente). O handler tem um `catch` externo que sempre retorna HTTP 200 — portanto a asserção de 200 é confiável. O que importa é que **não** retorne 401 (o que confirmaria que a assinatura foi aceita pelo servidor).

- [ ] **Step 3: Commitar**

```bash
cd BackEnd && git add scripts/test-webhook-hmac.ts && git commit -m "feat: script de validação local da verificação HMAC do webhook MP"
```

---

## Chunk 4: Railway (manual)

### Task 5: Configurar variável no Railway

> Esta task é manual — não há código para escrever.

- [ ] **Step 1: Obter o secret no painel Mercado Pago**

Acessar: Mercado Pago > Suas integrações > [sua aplicação] > Webhooks > campo **Secret** (ícone de cópia).
Copiar o valor — este é o secret que deve ser usado em todos os lugares a seguir.

- [ ] **Step 2: Acessar painel Railway > projeto ContaPassos > Variables**

- [ ] **Step 3: Adicionar variável com o valor copiado no Step 1**

```
MERCADOPAGO_WEBHOOK_SECRET=<valor copiado do painel MP no Step 1>
```

- [ ] **Step 4: Aguardar redeploy automático do Railway**

- [ ] **Step 5: Confirmar URL de notificação no painel MP**

Acessar MP > Configurações > Webhooks e confirmar que:
- A URL de notificação aponta para `https://SEU_BACKEND/api/webhooks/mercadopago`
- O secret exibido no painel é idêntico ao adicionado no Railway (Step 3)

- [ ] **Step 6: Verificar logs no Railway após próximo pagamento real ou simulado**

Um webhook válido do MP deve aparecer nos logs **sem** mensagem de "Assinatura inválida".
Um POST manual sem assinatura deve aparecer com o log diagnóstico completo (xRequestId, paymentId, ip, ts).
