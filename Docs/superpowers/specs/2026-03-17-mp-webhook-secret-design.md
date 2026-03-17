# Design: Ativação do Webhook Secret Mercado Pago (Opção B)

**Data:** 2026-03-17
**Status:** Aprovado
**Escopo:** Segurança / Configuração

---

## Contexto

O sistema já possui implementação completa de verificação HMAC-SHA256 para webhooks do Mercado Pago em `BackEnd/src/modules/webhooks/webhooks.routes.ts`. A verificação só é ativada se a variável `MERCADOPAGO_WEBHOOK_SECRET` estiver configurada. Sem ela, qualquer requisição chega ao endpoint sem autenticação, permitindo forjamento de notificações de pagamento.

O secret real fica exclusivamente no `.env` e no Railway — nunca em documentos versionados.

---

## Objetivo

Ativar a verificação HMAC com:
1. Segurança efetiva (secret configurado)
2. Observabilidade (logs diagnósticos suficientes quando falha)
3. Documentação (`.env` e `.env.example` atualizados)
4. Script de validação local (confirmar que a verificação passa/rejeita corretamente)

---

## O que NÃO muda

- Lógica de processamento de webhooks (já correta)
- Schema do banco de dados
- Fluxo de pagamento / inscrição
- Workers

---

## Mudanças

### 1. `BackEnd/.env`
Adicionar ao bloco Mercado Pago:
```env
# Mercado Pago - Webhook Secret (verificação HMAC-SHA256)
MERCADOPAGO_WEBHOOK_SECRET=<secret obtido do painel MP em Configurações > Webhooks>
```
O valor real deve ser preenchido localmente e no Railway — nunca commitado.

### 2. `BackEnd/.env.example` (criar)
Documentar todas as variáveis com valores de placeholder, incluindo:
```env
# Mercado Pago - Webhook Secret (obter em MP > Configurações > Webhooks)
MERCADOPAGO_WEBHOOK_SECRET=seu_secret_aqui
```

### 3. `BackEnd/src/modules/webhooks/webhooks.routes.ts`
Melhorar logs em **ambas** as branches de rejeição para incluir dados diagnósticos:
- `x-request-id` recebido
- `paymentId` recebido
- IP de origem (para detectar ataques)
- Timestamp

**Branch "assinatura ausente" (linha 101):**
```typescript
// Antes:
console.warn('[Webhook MP] Assinatura ausente — rejeitado');

// Depois:
console.warn('[Webhook MP] Assinatura ausente — rejeitado', {
  xRequestId,
  paymentId: String(body?.data?.id ?? ''),
  ip: request.ip,
  ts: new Date().toISOString(),
});
```

**Branch "assinatura inválida" (linha 105):**
```typescript
// Antes:
console.warn('[Webhook MP] Assinatura inválida — rejeitado');

// Depois:
console.warn('[Webhook MP] Assinatura inválida — rejeitado', {
  xRequestId,
  paymentId: String(body?.data?.id ?? ''),
  ip: request.ip,
  ts: new Date().toISOString(),
});
```

### 4. `BackEnd/scripts/test-webhook-hmac.ts`
Script utilitário para validar localmente que a verificação está funcionando:
- Lê `MERCADOPAGO_WEBHOOK_SECRET` do `.env`
- Gera assinatura válida com o secret
- Faz POST no endpoint local com assinatura correta → espera 200
- Faz POST sem assinatura → espera 401
- Faz POST com assinatura inválida → espera 401

**Comando de execução:**
```bash
cd BackEnd && npx tsx scripts/test-webhook-hmac.ts
```

### 5. Railway (fora do código)
Adicionar a variável `MERCADOPAGO_WEBHOOK_SECRET` no painel Railway > Variables. O Railway faz redeploy automático. Verificar no painel MP > Configurações > Webhooks que o mesmo secret está configurado lá.

---

## Fluxo após implementação

```
Webhook MP chega → x-signature presente?
  └─ Não → 401 (log: xRequestId + paymentId + IP + ts)
  └─ Sim → HMAC recalculado com MERCADOPAGO_WEBHOOK_SECRET
              └─ Não bate → 401 (log: xRequestId + paymentId + IP + ts)
              └─ Bate → processa normalmente
```

---

## Critérios de sucesso

1. `MERCADOPAGO_WEBHOOK_SECRET` configurado em `.env` (local) e no Railway (produção)
2. Script `test-webhook-hmac.ts` roda localmente e confirma: 200 com assinatura válida, 401 sem/com inválida
3. Webhook com assinatura inválida retorna 401 com log diagnóstico visível no Railway
4. Webhook legítimo do MP processado normalmente — validado via script local como proxy antes do deploy em produção
5. `.env.example` documenta a variável com placeholder

---

## Riscos

- **Em desenvolvimento:** adicionar a variável só ativa a verificação; sem risco de regressão
- **Em produção (Railway):** se o secret no Railway não corresponder ao configurado no painel MP, todos os webhooks serão rejeitados com 401 — verificar o painel MP após o deploy antes de considerar a tarefa concluída
