# Rate-Limited Global Queues — Email, Notifications & PIX

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementar rate limiting baseado em Token Bucket para todas as chamadas a APIs externas (Resend, Anthropic Claude, MercadoPago), distribuindo requisições uniformemente ao longo do tempo para nunca atingir limites de taxa.

**Architecture:** Um `TokenBucketRateLimiter` generico e reutilizavel garante que cada API externa tenha sua propria instancia de controle de taxa. Os workers existentes (email, notificacoes, transfer) passam a consultar o rate limiter antes de cada chamada externa. PIX transfers passam a ser assincrono — o endpoint `/pagar` enfileira com status PENDENTE e um novo worker executa as transferencias respeitando o rate limit.

**Tech Stack:** TypeScript, Fastify, Prisma, Node.js (sem dependencias externas — tudo in-memory no mesmo processo)

---

## Conceito: Por que funciona?

### O Problema

Hoje os workers enviam requisicoes o mais rapido possivel:

| Worker | Comportamento atual | Risco |
|--------|-------------------|-------|
| Email Worker | 10 emails a cada 2s = ate 5/s em rajada | Resend free: 1/s, Pro: 10/s |
| Notificacoes Worker | N calls Claude sequenciais sem intervalo | Anthropic: ~50-100 RPM dependendo do tier |
| PIX /pagar | Sincrono, 1 call por click — admin pode clicar 30x em sequencia | MercadoPago: rate limit nao documentado publicamente |
| Transfer Status Worker | 10 consultas a cada 60s sem intervalo | Soma com /pagar no mesmo endpoint da API |

### A Solucao: Token Bucket

O **Token Bucket** e um algoritmo classico de rate limiting que:

1. Mantem um "balde" com `B` tokens (capacidade de burst)
2. Repoe tokens a uma taxa constante: `R / 60.000` tokens por milissegundo (onde R = limite por minuto)
3. Cada requisicao consome 1 token
4. Se nao ha token disponivel, aguarda ate o proximo reabastecimento

**Matematica da garantia:**

```
Limite configurado: R = 100 req/min
Taxa de reposicao: 100 / 60.000 = 0,001667 tokens/ms = 1,667 tokens/s

Para enviar 50 emails:
  - Primeiros 5 (burst): imediato (~0ms)
  - Restantes 45: 1 a cada ~600ms (1000 / 1,667)
  - Tempo total: ~27 segundos
  - Taxa efetiva: 50 / 27s ≈ 1,85/s ≈ 111/min (pico instantaneo)
  - Mas em janela de 60s: NUNCA ultrapassa R + B ≈ 105 (com B=5)

Para B pequeno (3-5), a taxa sustentada converge para EXATAMENTE R/min.
```

**Resposta direta a sua pergunta:** Sim, funciona. O token bucket distribui `R` requisicoes por minuto em intervalos de `60.000/R` milissegundos. A soma ao final de qualquer janela de 60 segundos nunca ultrapassa `R + burst`. Com burst = 5 e R = 100, voce fica em 105/min no pior caso — dentro do limite.

---

## Visao geral da arquitetura

```
                      ┌──────────────────────────────┐
                      │     Token Bucket Registry     │
                      │  (singletons por processo)    │
                      ├──────────────────────────────┤
                      │  emailLimiter   (100/min)     │
                      │  claudeLimiter  ( 50/min)     │
                      │  pixLimiter     ( 20/min)     │
                      └──────┬───────┬───────┬───────┘
                             │       │       │
                   ┌─────────▼──┐ ┌──▼─────┐ ├──────────────┐
                   │  Email     │ │Notif   │ │   PIX        │
                   │  Worker    │ │Service │ │              │
                   │ (modifica) │ │(modif.)│ │ ┌──────────┐ │
                   │            │ │        │ │ │Exec.     │ │
                   │ Resend API │ │ Claude │ │ │Worker    │ │
                   │            │ │ API    │ │ │(NOVO)    │ │
                   └────────────┘ └────────┘ │ └──────────┘ │
                                             │ ┌──────────┐ │
                                             │ │Status    │ │
                                             │ │Worker    │ │
                                             │ │(modifica)│ │
                                             │ └──────────┘ │
                                             │ ┌──────────┐ │
                                             │ │/pagar    │ │
                                             │ │endpoint  │ │
                                             │ │(modifica)│ │
                                             │ └──────────┘ │
                                             └──────────────┘
```

### Fluxo PIX (antes → depois)

**Antes (sincrono):**
```
Admin clica "Pagar" → POST /pagar → Chama API MercadoPago → Aguarda resposta → Retorna resultado
                                     (pode demorar 5-30s)
```

**Depois (assincrono com fila):**
```
Admin clica "Pagar" → POST /pagar → Cria Transferencia(PENDENTE) → Retorna 202 imediato
                                                    │
                                     ┌──────────────▼──────────────┐
                                     │  PIX Execution Worker (5s)  │
                                     │  1. Busca PENDENTE (sem     │
                                     │     mpTransactionId)        │
                                     │  2. pixLimiter.waitForToken │
                                     │  3. Marca PROCESSANDO       │
                                     │  4. Chama API MercadoPago   │
                                     │  5. Atualiza com resultado  │
                                     └─────────────────────────────┘
                                                    │
                                     ┌──────────────▼──────────────┐
                                     │  Transfer Status Worker(60s)│
                                     │  (existente, sem mudancas   │
                                     │   exceto adicionar rate     │
                                     │   limiter nas consultas)    │
                                     └─────────────────────────────┘
```

---

## File Structure

| Acao | Arquivo | Responsabilidade |
|------|---------|-----------------|
| **Create** | `BackEnd/src/lib/rate-limiter.ts` | Classe `TokenBucketRateLimiter` generica |
| **Create** | `BackEnd/src/lib/rate-limiters.ts` | Instancias singleton por API (email, claude, pix) |
| **Create** | `BackEnd/src/workers/pix-execution.worker.ts` | Worker que executa transferencias PENDENTE |
| **Modify** | `BackEnd/src/config/env.ts` | 3 novas env vars de rate limit |
| **Modify** | `BackEnd/src/workers/email.worker.ts` | Adicionar rate limiting antes de cada envio |
| **Modify** | `BackEnd/src/modules/notificacoes/notificacoes.service.ts` | Rate limiting nas chamadas Claude |
| **Modify** | `BackEnd/src/workers/transfer-status.worker.ts` | Rate limiting nas consultas MP |
| **Modify** | `BackEnd/src/modules/admin/despesas.routes.ts` | /pagar vira assincrono (PENDENTE → 202) |
| **Modify** | `BackEnd/src/server.ts` | Registrar novo worker + recovery de orphans |
| **Modify** | `frontEnd/src/app/admin/despesas/page.tsx` | UX: PENDENTE badge, toast "enfileirado" |
| **Modify** | `frontEnd/src/app/admin/eventos/[id]/despesas/page.tsx` | Mesmas mudancas do global |

---

## Tasks

### Task 1: Token Bucket Rate Limiter (lib)

**Files:**
- Create: `BackEnd/src/lib/rate-limiter.ts`

- [ ] **Step 1: Criar a classe TokenBucketRateLimiter**

```typescript
// BackEnd/src/lib/rate-limiter.ts

/**
 * Token Bucket Rate Limiter — controla taxa de requisicoes a APIs externas.
 *
 * Funcionamento:
 *   - O bucket comeca cheio com `burstSize` tokens
 *   - Tokens sao repostos a taxa constante: `requestsPerMinute / 60.000` por ms
 *   - Cada chamada a `waitForToken()` consome 1 token
 *   - Se nao ha token, aguarda o tempo necessario para o proximo reabastecimento
 *
 * Garantia: em qualquer janela de 60s, no maximo `requestsPerMinute + burstSize` tokens sao consumidos.
 * Com burstSize pequeno (3-5), a taxa efetiva converge para requestsPerMinute.
 */
export class TokenBucketRateLimiter {
  private tokens: number;
  private lastRefillTime: number;
  private readonly refillRatePerMs: number;

  /**
   * Fila de promessas que serializa acessos concorrentes a `waitForToken()`.
   *
   * Problema resolvido: em Node.js, multiplos `await waitForToken()` de workers
   * diferentes podem dormir simultaneamente e acordar no mesmo tick. Sem
   * serializacao, todos consumiriam o mesmo token recem-reposto, violando
   * a garantia de taxa.
   *
   * Solucao: cada chamada encadeia na fila anterior. Apenas uma executa por vez.
   */
  private _queue: Promise<void> = Promise.resolve();

  constructor(
    private readonly burstSize: number,
    private readonly requestsPerMinute: number,
  ) {
    if (requestsPerMinute <= 0) throw new Error('requestsPerMinute must be positive');
    if (burstSize <= 0) throw new Error('burstSize must be positive');

    this.tokens = burstSize;
    this.lastRefillTime = Date.now();
    this.refillRatePerMs = requestsPerMinute / 60_000;
  }

  /**
   * Aguarda ate um token estar disponivel e o consome.
   * Serializado via promise chain — seguro para chamadas concorrentes.
   * Retorna o tempo (ms) que ficou aguardando (0 se imediato).
   */
  async waitForToken(): Promise<number> {
    return new Promise<number>((resolve) => {
      this._queue = this._queue.then(async () => {
        const waitMs = this.msUntilNextToken();
        if (waitMs > 0) {
          await new Promise((r) => setTimeout(r, waitMs));
        }
        this.refill();
        this.tokens -= 1;
        resolve(waitMs);
      });
    });
  }

  /**
   * Tenta consumir um token imediatamente.
   * Retorna true se consumiu, false se nao ha tokens disponiveis.
   */
  tryConsume(): boolean {
    this.refill();
    if (this.tokens >= 1) {
      this.tokens -= 1;
      return true;
    }
    return false;
  }

  /**
   * Retorna quantos ms faltam ate o proximo token estar disponivel.
   * Retorna 0 se ja ha token disponivel.
   */
  msUntilNextToken(): number {
    this.refill();
    if (this.tokens >= 1) return 0;
    return Math.ceil((1 - this.tokens) / this.refillRatePerMs);
  }

  /** Retorna quantos tokens estao disponiveis agora (para logging/debug). */
  get availableTokens(): number {
    this.refill();
    return Math.floor(this.tokens);
  }

  /** Retorna o rate limit configurado (para logging). */
  get configuredRate(): number {
    return this.requestsPerMinute;
  }

  private refill(): void {
    const now = Date.now();
    const elapsed = now - this.lastRefillTime;
    this.tokens = Math.min(this.burstSize, this.tokens + elapsed * this.refillRatePerMs);
    this.lastRefillTime = now;
  }
}
```

- [ ] **Step 2: Verificar compilacao**

Run: `cd BackEnd && npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 3: Commit**

```bash
git add BackEnd/src/lib/rate-limiter.ts
git commit -m "feat: add TokenBucketRateLimiter class for API rate limiting"
```

---

### Task 2: Rate Limiter Registry + Env Vars

**Files:**
- Create: `BackEnd/src/lib/rate-limiters.ts`
- Modify: `BackEnd/src/config/env.ts`

- [ ] **Step 1: Adicionar env vars de rate limit em env.ts**

Adicionar no `envSchema` (apos a secao Redis, ~linha 70):

```typescript
  // Rate Limiting — APIs externas (requests por minuto)
  RATE_LIMIT_EMAIL_PER_MINUTE: z.coerce.number().default(100),
  RATE_LIMIT_CLAUDE_PER_MINUTE: z.coerce.number().default(50),
  RATE_LIMIT_PIX_PER_MINUTE: z.coerce.number().default(20),
```

**Defaults escolhidos:**
- `100/min` para email (Resend Pro = 600/min, margem de 6x)
- `50/min` para Claude (Haiku tipicamente 50-100 RPM)
- `20/min` para PIX (conservador — MercadoPago nao documenta limite publicamente)

- [ ] **Step 2: Criar o registry de rate limiters**

```typescript
// BackEnd/src/lib/rate-limiters.ts

import { TokenBucketRateLimiter } from './rate-limiter.js';
import { env } from '../config/env.js';

/**
 * Instancias globais de rate limiting — uma por API externa.
 *
 * Compartilhadas por todos os workers e handlers no mesmo processo Node.js.
 * Isso garante que a soma de TODAS as chamadas (workers + endpoints HTTP)
 * respeite o limite configurado.
 *
 * Burst sizes intencionalmente pequenos (3-5) para manter taxa uniforme.
 */

/** Resend — envio de emails. Limite real: 2/s = 120/min. Default: 100/min. */
export const emailRateLimiter = new TokenBucketRateLimiter(
  5,
  env.RATE_LIMIT_EMAIL_PER_MINUTE,
);

/** Anthropic Claude Haiku — geracao de mensagens. Tier 1: 50 RPM. */
export const claudeRateLimiter = new TokenBucketRateLimiter(
  3,
  env.RATE_LIMIT_CLAUDE_PER_MINUTE,
);

/**
 * MercadoPago — transferencias PIX (execucao + consulta de status).
 * Limite global MP: 1500/min (compartilhado entre TODOS endpoints).
 * Default 20/min: conservador para payouts, deixa margem para pagamentos recebidos.
 *
 * IMPORTANTE: esta instancia e compartilhada entre:
 *   - pix-execution.worker.ts (POST /v1/transaction-intents/process)
 *   - transfer-status.worker.ts (GET /v1/transaction-intents/{id})
 *   - despesas.routes.ts POST /:id/verificar (GET manual)
 *
 * Todas as chamadas ao MercadoPago competem pelo mesmo bucket.
 */
export const pixRateLimiter = new TokenBucketRateLimiter(
  3,
  env.RATE_LIMIT_PIX_PER_MINUTE,
);

/** Log de inicializacao */
console.log(
  `⚡ Rate limiters: Email=${env.RATE_LIMIT_EMAIL_PER_MINUTE}/min, ` +
  `Claude=${env.RATE_LIMIT_CLAUDE_PER_MINUTE}/min, ` +
  `PIX=${env.RATE_LIMIT_PIX_PER_MINUTE}/min`
);
```

- [ ] **Step 3: Verificar compilacao**

Run: `cd BackEnd && npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 4: Commit**

```bash
git add BackEnd/src/lib/rate-limiters.ts BackEnd/src/config/env.ts
git commit -m "feat: add rate limiter registry with configurable env vars"
```

---

### Task 3: Rate Limit no Email Worker

**Files:**
- Modify: `BackEnd/src/workers/email.worker.ts`

- [ ] **Step 1: Adicionar rate limiting antes de cada envio**

Adicionar import no topo:

```typescript
import { emailRateLimiter } from '../lib/rate-limiters.js';
```

Na funcao `processarLote()`, ANTES do `for (const job of jobs)` (linha 75), NÃO muda a estrutura do for. Dentro do for, ANTES de cada envio, adicionar o wait:

Substituir o bloco do for (linhas 75-128) por:

```typescript
  for (const job of jobs) {
    try {
      // Rate limiting: aguarda token antes de chamar Resend API
      const waitedMs = await emailRateLimiter.waitForToken();
      if (waitedMs > 0) {
        console.log(`[EmailWorker] Rate limit: aguardou ${waitedMs}ms antes de enviar ${job.type}`);
      }

      let providerId: string | null = null;

      if (job.type === 'RESET_PASSWORD') {
        const p = job.payloadJson as { nome: string; link: string };
        providerId = await comTimeout(sendResetPasswordEmail(job.to, p.nome, p.link), SEND_TIMEOUT_MS);
      } else if (job.type === 'MAGIC_LINK') {
        const p = job.payloadJson as { link: string };
        providerId = await comTimeout(sendMagicLinkEmail(job.to, p.link), SEND_TIMEOUT_MS);
      } else if (job.type === 'INSCRICAO_CONFIRMADA') {
        const p = job.payloadJson as { nome: string; nomeEvento: string; numeroPeito: number | null; linkAcesso: string };
        providerId = await comTimeout(sendInscricaoConfirmadaEmail(job.to, p.nome, p.nomeEvento, p.numeroPeito, p.linkAcesso), SEND_TIMEOUT_MS);
      } else if (job.type === 'INSCRICAO_CONFIRMADA_NOVA_CONTA') {
        const p = job.payloadJson as { nome: string; nomeEvento: string; numeroPeito: number | null; link: string };
        providerId = await comTimeout(sendInscricaoConfirmadaNovaConta(job.to, p.nome, p.nomeEvento, p.numeroPeito, p.link), SEND_TIMEOUT_MS);
      } else if (job.type === 'PIX_GERADO') {
        const p = job.payloadJson as { nome: string; nomeEvento: string; valor: number; pixCopiaECola: string; pixQrCodeBase64: string; pixExpiresEm: string | null };
        providerId = await comTimeout(sendPixGeradoEmail(job.to, p.nome, p.nomeEvento, p.valor, p.pixCopiaECola, p.pixQrCodeBase64, p.pixExpiresEm), SEND_TIMEOUT_MS);
      } else if (job.type === 'REEMBOLSO_PROCESSADO') {
        const p = job.payloadJson as { nome: string; nomeEvento: string; valorReembolsado: number };
        providerId = await comTimeout(sendReembolsoEmail(job.to, p.nome, p.nomeEvento, p.valorReembolsado), SEND_TIMEOUT_MS);
      }

      await prisma.emailJob.update({
        where: { id: job.id },
        data: {
          status: 'SENT',
          sentAt: new Date(),
          providerId,
        },
      });

      console.log(`[EmailWorker] Enviado: ${job.type} → ${job.to} (id: ${providerId})`);
    } catch (err: any) {
      const novasAttempts = job.attempts + 1;
      const falhou = novasAttempts >= MAX_ATTEMPTS;
      const backoffMin = BACKOFF_MINUTES[Math.min(novasAttempts - 1, BACKOFF_MINUTES.length - 1)];
      const nextScheduledAt = new Date(Date.now() + backoffMin * 60 * 1000);

      await prisma.emailJob.update({
        where: { id: job.id },
        data: {
          status: falhou ? 'FAILED' : 'PENDING',
          attempts: novasAttempts,
          lastError: err.message ?? 'Erro desconhecido',
          scheduledAt: falhou ? job.scheduledAt : nextScheduledAt,
        },
      });

      console.error(
        `[EmailWorker] Falha (tentativa ${novasAttempts}/${MAX_ATTEMPTS}): ${job.type} → ${job.to} — ${err.message}`
      );
    }
  }
```

- [ ] **Step 2: Verificar compilacao**

Run: `cd BackEnd && npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 3: Commit**

```bash
git add BackEnd/src/workers/email.worker.ts
git commit -m "feat: add rate limiting to email worker (Resend API)"
```

---

### Task 4: Rate Limit no Notificacoes Service (Claude API)

**Files:**
- Modify: `BackEnd/src/modules/notificacoes/notificacoes.service.ts`

- [ ] **Step 1: Adicionar rate limiting antes de chamadas Claude**

Adicionar import no topo:

```typescript
import { claudeRateLimiter } from '../../lib/rate-limiters.js';
```

Na funcao `gerarMensagemClaude` (linha 67), ANTES da chamada `client.messages.create`, adicionar:

```typescript
async function gerarMensagemClaude(tipo: TipoNotificacao, dados: DadosNotificacao): Promise<string> {
  if (!client) {
    return mensagemFallback(tipo, dados);
  }

  try {
    // Rate limiting: aguarda token antes de chamar Anthropic API
    await claudeRateLimiter.waitForToken();

    const prompt = PROMPTS[tipo](dados);
    const response = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 150,
      messages: [
        {
          role: 'user',
          content: `${prompt}\n\nResponda APENAS com o texto da notificação, sem aspas, sem explicações.`,
        },
      ],
    });

    const text = response.content[0];
    if (text.type === 'text') {
      return text.text.trim();
    }
  } catch (err) {
    console.error('[Notificacoes] Erro ao chamar Claude:', err);
  }

  return mensagemFallback(tipo, dados);
}
```

**Nota:** A funcao `notificarTodosAtletas` ja usa `mensagemFallback` diretamente (sem Claude), entao nao precisa de rate limiting.

- [ ] **Step 2: Verificar compilacao**

Run: `cd BackEnd && npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 3: Commit**

```bash
git add BackEnd/src/modules/notificacoes/notificacoes.service.ts
git commit -m "feat: add rate limiting to Claude API calls in notification service"
```

---

### Task 5: Rate Limit no Transfer Status Worker

**Files:**
- Modify: `BackEnd/src/workers/transfer-status.worker.ts`

- [ ] **Step 1: Adicionar rate limiting antes de cada consulta**

Adicionar import no topo:

```typescript
import { pixRateLimiter } from '../lib/rate-limiters.js';
```

No for loop da funcao `processarLote` (linha 37), adicionar antes da chamada `pixTransferService.consultarTransferencia`:

```typescript
  for (const t of transferencias) {
    try {
      // Rate limiting: compartilha bucket com pix-execution worker
      await pixRateLimiter.waitForToken();

      const resultado = await pixTransferService.consultarTransferencia(t.mpTransactionId!);
      // ... resto continua igual
```

- [ ] **Step 2: Verificar compilacao**

Run: `cd BackEnd && npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 3: Commit**

```bash
git add BackEnd/src/workers/transfer-status.worker.ts
git commit -m "feat: add rate limiting to transfer status worker (MercadoPago API)"
```

---

### Task 6: PIX Execution Worker (NOVO)

**Files:**
- Create: `BackEnd/src/workers/pix-execution.worker.ts`

- [ ] **Step 1: Criar o worker de execucao de transferencias PIX**

```typescript
// BackEnd/src/workers/pix-execution.worker.ts

/**
 * Worker de execucao de transferencias PIX — processa transferencias PENDENTE
 * que ainda nao foram enviadas ao MercadoPago.
 *
 * Diferenca do transfer-status.worker:
 *   - Este worker EXECUTA transferencias novas (POST para MP)
 *   - O transfer-status worker CONSULTA status de transferencias ja enviadas (GET)
 *
 * Identificacao: transferencias PENDENTE sem mpTransactionId = ainda nao chamou API.
 *
 * Rate limiting: usa pixRateLimiter compartilhado com transfer-status worker.
 * Ambos competem pelo mesmo bucket, garantindo que o total de chamadas ao
 * MercadoPago nunca ultrapasse RATE_LIMIT_PIX_PER_MINUTE.
 */

import { prisma } from '../config/database.js';
import { pixTransferService, PixTransferError } from '../services/pix-transfer.service.js';
import { pixRateLimiter } from '../lib/rate-limiters.js';

const BATCH_SIZE = 5;

let timeoutId: NodeJS.Timeout | null = null;
let running = false;

async function processarLote(): Promise<void> {
  // Buscar transferencias PENDENTE que ainda nao foram enviadas ao MP
  const transferencias = await prisma.transferencia.findMany({
    where: {
      status: 'PENDENTE',
      mpTransactionId: null, // Nunca foi enviada ao MercadoPago
    },
    take: BATCH_SIZE,
    orderBy: { criadoEm: 'asc' }, // FIFO — primeiro a enfileirar, primeiro a executar
    include: {
      despesa: {
        include: {
          fornecedor: {
            select: {
              nome: true,
              pixTipoChave: true,
              pixChave: true,
            },
          },
        },
      },
    },
  });

  if (transferencias.length === 0) return;

  for (const t of transferencias) {
    const fornecedor = t.despesa.fornecedor;
    const despesa = t.despesa;

    try {
      // Rate limiting: aguarda token antes de chamar MercadoPago
      const waitedMs = await pixRateLimiter.waitForToken();
      if (waitedMs > 0) {
        console.log(`[PixExecWorker] Rate limit: aguardou ${waitedMs}ms`);
      }

      // Marcar como PROCESSANDO antes de chamar API (para o status worker nao pegar)
      await prisma.transferencia.update({
        where: { id: t.id },
        data: { status: 'PROCESSANDO' },
      });

      const resultado = await pixTransferService.executarTransferencia({
        valorCentavos: t.valorCentavos,
        pixTipoChave: fornecedor.pixTipoChave,
        pixChave: fornecedor.pixChave,
        descricao: `ContaPassos: ${despesa.descricao}`,
        externalReference: t.externalReference,
      });

      const statusMapeado = pixTransferService.mapearStatus(resultado.status) ?? 'PROCESSANDO';

      await prisma.transferencia.update({
        where: { id: t.id },
        data: {
          mpTransactionId: resultado.transactionId,
          mpStatus: resultado.status,
          mpResponse: resultado.rawResponse,
          status: statusMapeado,
          ...(statusMapeado === 'APROVADA' ? { confirmadoEm: new Date() } : {}),
        },
      });

      // Log de auditoria — sucesso
      await prisma.logAuditoria.create({
        data: {
          usuarioId: t.executadoPorId!,
          tipo: 'PAGAMENTO',
          entidade: 'Transferencia',
          entidadeId: t.id,
          descricao: `Transferencia PIX executada (via fila): "${despesa.descricao}" — R$ ${(t.valorCentavos / 100).toFixed(2)} → ${fornecedor.nome}`,
          dadosDepois: resultado.rawResponse as any,
        },
      });

      console.log(`[PixExecWorker] Executada: ${t.id} → ${statusMapeado} (MP: ${resultado.status})`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro desconhecido';
      const apiResponse = err instanceof PixTransferError ? err.apiResponse : null;

      await prisma.transferencia.update({
        where: { id: t.id },
        data: {
          status: 'FALHA',
          erro: message,
          mpResponse: apiResponse as any,
          tentativas: t.tentativas + 1,
        },
      });

      // Log de auditoria — falha
      if (t.executadoPorId) {
        await prisma.logAuditoria.create({
          data: {
            usuarioId: t.executadoPorId,
            tipo: 'PAGAMENTO',
            entidade: 'Transferencia',
            entidadeId: t.id,
            descricao: `FALHA na transferencia PIX (via fila): "${despesa.descricao}" — ${message}`,
          },
        }).catch(() => {});
      }

      console.error(`[PixExecWorker] Falha ${t.id}: ${message}`);
    }
  }
}

/**
 * Usa setTimeout recursivo em vez de setInterval para evitar overlapping batches.
 *
 * Com setInterval, se processarLote() demora mais que intervalMs (ex: rate limiting
 * faz cada item esperar 3s, 5 items = 15s > 5s de intervalo), multiplas execucoes
 * concorrentes se acumulam. Com setTimeout recursivo, a proxima execucao so e
 * agendada APOS a conclusao da anterior.
 */
export function iniciarPixExecWorker(intervalMs = 5_000): void {
  if (running) return;
  running = true;

  async function loop(): Promise<void> {
    if (!running) return;
    try {
      await processarLote();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro desconhecido';
      console.error('[PixExecWorker] Erro no loop:', message);
    }
    if (running) {
      timeoutId = setTimeout(loop, intervalMs);
    }
  }

  timeoutId = setTimeout(loop, intervalMs);
  console.log(`⚡ Worker de execucao PIX: ativo (${intervalMs}ms)`);
}

export function pararPixExecWorker(): void {
  running = false;
  if (timeoutId) {
    clearTimeout(timeoutId);
    timeoutId = null;
  }
}
```

- [ ] **Step 2: Verificar compilacao**

Run: `cd BackEnd && npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 3: Commit**

```bash
git add BackEnd/src/workers/pix-execution.worker.ts
git commit -m "feat: add PIX execution worker with rate-limited queue processing"
```

---

### Task 7: Converter /pagar para assincrono

**Files:**
- Modify: `BackEnd/src/modules/admin/despesas.routes.ts`

- [ ] **Step 1: Modificar endpoint POST /:id/pagar**

O endpoint deve:
1. Criar `Transferencia` com status `PENDENTE` (nao mais PROCESSANDO)
2. NAO chamar `pixTransferService.executarTransferencia` diretamente
3. Retornar HTTP 202 (Accepted) imediatamente
4. O PIX Execution Worker (Task 6) fara a execucao

Substituir o bloco POST /:id/pagar (linhas 244-375) por:

```typescript
  // POST /api/admin/despesas/:id/pagar — Enfileirar transferencia PIX
  app.post<{ Params: { id: string } }>(
    '/:id/pagar',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      const despesa = await prisma.despesa.findUnique({
        where: { id: request.params.id },
        include: {
          fornecedor: true,
          transferencia: true,
        },
      });

      if (!despesa) {
        return reply.status(404).send({ error: 'Despesa não encontrada' });
      }

      if (!despesa.fornecedor.pixChave || !despesa.fornecedor.pixTipoChave) {
        return reply.status(400).send({ error: 'Fornecedor não possui chave PIX cadastrada' });
      }

      // Bloquear se ja existe transferencia ativa
      if (
        despesa.transferencia &&
        ['PENDENTE', 'PROCESSANDO', 'APROVADA'].includes(despesa.transferencia.status)
      ) {
        return reply.status(400).send({
          error: `Transferência já existe com status: ${despesa.transferencia.status}`,
        });
      }

      // Limpar transferencia anterior com falha
      if (despesa.transferencia) {
        await prisma.transferencia.delete({ where: { id: despesa.transferencia.id } });
      }

      const externalReference = `pix-desp-${despesa.id}-${Date.now()}`;

      // Criar transferencia PENDENTE — sera processada pelo PIX Execution Worker
      let transferencia: Awaited<ReturnType<typeof prisma.transferencia.create>>;
      try {
        transferencia = await prisma.transferencia.create({
          data: {
            despesaId: despesa.id,
            valorCentavos: despesa.valorCentavos,
            status: 'PENDENTE',
            externalReference,
            executadoPorId: request.usuario!.id,
            executadoEm: new Date(),
            tentativas: 0,
          },
        });
      } catch (createErr: unknown) {
        const isUniqueViolation =
          createErr instanceof Error && 'code' in createErr && (createErr as any).code === 'P2002';
        if (isUniqueViolation) {
          return reply.status(400).send({ error: 'Transferência já em andamento para esta despesa' });
        }
        throw createErr;
      }

      await prisma.logAuditoria.create({
        data: {
          usuarioId: request.usuario!.id,
          tipo: 'PAGAMENTO',
          entidade: 'Transferencia',
          entidadeId: transferencia.id,
          descricao: `Transferência PIX enfileirada: "${despesa.descricao}" — R$ ${(despesa.valorCentavos / 100).toFixed(2)} → ${despesa.fornecedor.nome}`,
          ipAddress: request.ip,
          userAgent: request.headers['user-agent'],
        },
      });

      return reply.status(202).send({
        transferencia: {
          id: transferencia.id,
          status: 'PENDENTE',
          mensagem: 'Transferência enfileirada — será processada em instantes',
        },
      });
    }
  );
```

- [ ] **Step 2: Adicionar rate limiting ao endpoint /verificar**

No endpoint POST /:id/verificar, adicionar import e rate limit:

Adicionar no topo do arquivo (se nao existir):
```typescript
import { pixRateLimiter } from '../../lib/rate-limiters.js';
```

No endpoint /verificar, antes da chamada `pixTransferService.consultarTransferencia`, adicionar:

```typescript
      try {
        // Rate limiting: consulta manual tambem respeita o limite
        await pixRateLimiter.waitForToken();

        const resultado = await pixTransferService.consultarTransferencia(
          despesa.transferencia.mpTransactionId,
        );
```

- [ ] **Step 3: Remover import nao utilizado de PixTransferError (se aplicavel)**

O endpoint /pagar nao chama mais `pixTransferService.executarTransferencia` diretamente, mas `PixTransferError` ainda pode ser usado em /verificar. Verificar se ainda e necessario — se nao, remover do import.

Na verdade, /verificar nao usa `PixTransferError` explicitamente (o catch usa `instanceof Error`). Porem, manter o import para type safety caso futuro. Mas se quiser limpar: remover `PixTransferError` do import e remover `pixTransferService` tambem (nao e mais usado diretamente neste arquivo).

Manter `pixTransferService` no import pois /verificar ainda usa `pixTransferService.consultarTransferencia` e `pixTransferService.mapearStatus`.

- [ ] **Step 4: Verificar compilacao**

Run: `cd BackEnd && npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 5: Commit**

```bash
git add BackEnd/src/modules/admin/despesas.routes.ts
git commit -m "feat: convert PIX /pagar to async queue + add rate limiting to /verificar"
```

---

### Task 8: Registrar PIX Execution Worker no server.ts

**Files:**
- Modify: `BackEnd/src/server.ts`

- [ ] **Step 1: Adicionar import e inicializacao do worker**

Adicionar import:

```typescript
import { iniciarPixExecWorker, pararPixExecWorker } from './workers/pix-execution.worker.js';
```

Adicionar no bloco de workers (apos `iniciarTransferWorker`):

```typescript
      iniciarPixExecWorker(5_000);
```

Adicionar nos handlers SIGINT e SIGTERM:

```typescript
  pararPixExecWorker();
```

- [ ] **Step 2: Adicionar recovery de transferencias orphanizadas em PROCESSANDO**

No bloco de recovery (apos o recovery de WebhookJobs, ~linha 27), adicionar:

```typescript
    // Recuperar Transferencias travadas em PROCESSANDO sem mpTransactionId (crash antes de chamar API)
    const { count: transferCount } = await prisma.transferencia.updateMany({
      where: { status: 'PROCESSANDO', mpTransactionId: null },
      data: { status: 'PENDENTE' },
    });
    if (transferCount > 0) {
      console.log(`🔄 ${transferCount} Transferencia(s) orphanizadas → recolocadas em PENDENTE`);
    }
```

**Justificativa:** Se o servidor crashou apos marcar como PROCESSANDO mas antes de chamar a API do MercadoPago, nao ha mpTransactionId. Seguro recolocar em PENDENTE.

Transferencias PROCESSANDO COM mpTransactionId NAO devem ser resetadas — o transfer-status worker cuida delas.

- [ ] **Step 3: Verificar compilacao**

Run: `cd BackEnd && npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 4: Commit**

```bash
git add BackEnd/src/server.ts
git commit -m "feat: register PIX execution worker + orphan recovery on startup"
```

---

### Task 9: Atualizar frontend — pagina global de despesas

**Files:**
- Modify: `frontEnd/src/app/admin/despesas/page.tsx`

- [ ] **Step 1: Ajustar handlePagarPix para esperar 202**

O handler deve manter o padrao existente da pagina (usando state para erros e modal close + fetchDespesas). NAO usar `alert()` — manter UX consistente com o restante do sistema.

Mudar o handler `handlePagarPix` para aceitar 202 como sucesso:

```typescript
  const handlePagarPix = async (id: string) => {
    try {
      setErroPagar(null);
      const res = await apiFetch(`/admin/despesas/${id}/pagar`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setErroPagar(data.error || "Erro ao enfileirar transferência");
        return;
      }
      // 202 Accepted — transferencia enfileirada com sucesso
      setModalPagar(null);
      fetchDespesas(); // Recarrega tabela — mostrara badge "Na fila"
    } catch {
      setErroPagar("Erro de conexão ao enfileirar transferência");
    }
  };
```

- [ ] **Step 2: Atualizar label PENDENTE no STATUS_STYLES existente**

A pagina ja possui um objeto `STATUS_STYLES` com a estrutura `{ bg, text, label }`. NAO criar um novo `STATUS_LABELS` — apenas atualizar o label de PENDENTE:

```typescript
// No objeto STATUS_STYLES existente, alterar PENDENTE:
PENDENTE: { bg: "bg-yellow-100", text: "text-yellow-800", label: "Na fila" },
// (antes era "Pendente MP" — agora significa "na fila do worker")
```

**IMPORTANTE:** Usar EXATAMENTE a estrutura existente (`bg`, `text`, `label`) — nao criar nova estrutura.

- [ ] **Step 3: Atualizar texto do modal de confirmacao**

O modal deve dizer "Enfileirar transferência PIX" em vez de "Pagar via PIX" ou similar. O botao de confirmacao deve dizer "Enfileirar PIX". Adicionar uma nota informativa dentro do modal: "A transferência será processada automaticamente pela fila."

- [ ] **Step 4: Verificar compilacao**

Run: `cd frontEnd && npx next build --no-lint 2>&1 | head -5` ou `npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 5: Commit**

```bash
git add frontEnd/src/app/admin/despesas/page.tsx
git commit -m "feat: update global despesas page for async PIX queue (202 + PENDENTE badge)"
```

---

### Task 10: Atualizar frontend — pagina de despesas por evento

**Files:**
- Modify: `frontEnd/src/app/admin/eventos/[id]/despesas/page.tsx`

- [ ] **Step 1: Aplicar mesmas mudancas da Task 9**

Replicar EXATAMENTE as mesmas mudancas da Task 9:
- `handlePagarPix`: esperar 202, usar state para erros (mesmo padrao da pagina, sem `alert()`)
- Atualizar `STATUS_STYLES.PENDENTE.label` para `"Na fila"` (usando estrutura `{bg, text, label}` existente)
- Modal: "Enfileirar transferência PIX"
- Corrigir comentario antigo `// Modal marcar como paga` → `// Modal pagar via PIX`

- [ ] **Step 2: Verificar compilacao**

Run: `cd frontEnd && npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 3: Commit**

```bash
git add frontEnd/src/app/admin/eventos/[id]/despesas/page.tsx
git commit -m "feat: update event despesas page for async PIX queue"
```

---

### Task 11: Safety fixes — delete guard + as any cleanup

**Files:**
- Modify: `BackEnd/src/modules/admin/despesas.routes.ts`
- Modify: `frontEnd/src/app/admin/despesas/page.tsx`
- Modify: `frontEnd/src/app/admin/eventos/[id]/despesas/page.tsx`

- [ ] **Step 1: Bloquear exclusao de despesas com transferencia PENDENTE ou PROCESSANDO**

No endpoint `DELETE /:id` em `despesas.routes.ts`, a verificacao atual so bloqueia status APROVADA. Com o modelo assincrono, transferencias PENDENTE estao na fila do worker — excluir a despesa causaria uma race condition. Alterar a validacao:

```typescript
      // Bloquear exclusao se transferencia esta ativa (na fila, processando ou aprovada)
      if (
        despesa.transferencia &&
        ['PENDENTE', 'PROCESSANDO', 'APROVADA'].includes(despesa.transferencia.status)
      ) {
        return reply.status(400).send({
          error: `Não é possível excluir despesa com transferência ${despesa.transferencia.status === 'PENDENTE' ? 'na fila' : despesa.transferencia.status === 'PROCESSANDO' ? 'em processamento' : 'aprovada'}`,
        });
      }
```

Da mesma forma, no endpoint `PUT /:id`, bloquear edicao tambem para PENDENTE e PROCESSANDO:

```typescript
      if (
        existente.transferencia &&
        ['PENDENTE', 'PROCESSANDO', 'APROVADA'].includes(existente.transferencia.status)
      ) {
        return reply.status(400).send({ error: 'Não é possível editar despesa com transferência ativa' });
      }
```

- [ ] **Step 2: Atualizar `podeDeletar` e `podeEditar` no frontend (ambas as paginas)**

Nas paginas de despesas, a logica `podeDeletar` e `podeEditar` deve incluir PENDENTE e PROCESSANDO:

```typescript
// Antes:
const podeDeletar = !d.transferencia || d.transferencia.status !== "APROVADA";

// Depois:
const podeDeletar = !d.transferencia || !["PENDENTE", "PROCESSANDO", "APROVADA"].includes(d.transferencia.status);
```

- [ ] **Step 3: Verificar e corrigir casts `as any` remanescentes em /verificar**

Com as mudancas da Task 7, o endpoint /pagar nao faz mais mapeamento de status (o worker faz). O endpoint /verificar ainda tem `statusMapeado as StatusTransferencia`. Verificar — o cast ja usa `StatusTransferencia` (nao `any`), entao provavelmente nao ha nada a corrigir. Se ainda houver `as any`, substituir por `as StatusTransferencia`.

- [ ] **Step 4: Verificar compilacao (back + front)**

Run: `cd BackEnd && npx tsc --noEmit && cd ../frontEnd && npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 5: Commit**

```bash
git add BackEnd/src/modules/admin/despesas.routes.ts frontEnd/src/app/admin/despesas/page.tsx frontEnd/src/app/admin/eventos/[id]/despesas/page.tsx
git commit -m "fix: block delete/edit of despesas with active transfers (PENDENTE/PROCESSANDO)"
```

---

### Task 12: Backend endpoint GET /dev/queues

**Files:**
- Modify: `BackEnd/src/modules/dev/dev.routes.ts`

- [ ] **Step 1: Adicionar endpoint GET /dev/queues**

Adicionar novo endpoint no `dev.routes.ts` que retorna status das 3 filas + rate limiters + items falhados com erros:

```typescript
import { emailRateLimiter, claudeRateLimiter, pixRateLimiter } from '../../lib/rate-limiters.js';

// GET /api/dev/queues — Status ao vivo das filas rate-limited
app.get('/queues', { preHandler: devMiddleware }, async (request, reply) => {
  const [
    emailPending, emailProcessing, emailFailed, emailSent,
    emailRecentFailed, emailRecentSent,
    pixPendente, pixProcessando, pixAprovada, pixFalha,
    pixRecent, pixRecentFailed,
  ] = await Promise.all([
    // Email counts
    prisma.emailJob.count({ where: { status: 'PENDING' } }),
    prisma.emailJob.count({ where: { status: 'PROCESSING' } }),
    prisma.emailJob.count({ where: { status: 'FAILED' } }),
    prisma.emailJob.count({ where: { status: 'SENT' } }),
    // Email recent failed (com erro)
    prisma.emailJob.findMany({
      where: { status: 'FAILED' },
      orderBy: { updatedAt: 'desc' },
      take: 10,
      select: { id: true, type: true, to: true, lastError: true, attempts: true, createdAt: true, scheduledAt: true },
    }),
    // Email recent sent
    prisma.emailJob.findMany({
      where: { status: 'SENT' },
      orderBy: { sentAt: 'desc' },
      take: 10,
      select: { id: true, type: true, to: true, sentAt: true, providerId: true },
    }),
    // PIX transfer counts
    prisma.transferencia.count({ where: { status: 'PENDENTE' } }),
    prisma.transferencia.count({ where: { status: 'PROCESSANDO' } }),
    prisma.transferencia.count({ where: { status: 'APROVADA' } }),
    prisma.transferencia.count({ where: { status: 'FALHA' } }),
    // PIX recent transfers (todos status, ultimos 15)
    prisma.transferencia.findMany({
      orderBy: { criadoEm: 'desc' },
      take: 15,
      select: {
        id: true, status: true, valorCentavos: true, erro: true,
        mpTransactionId: true, mpStatus: true, tentativas: true,
        criadoEm: true, executadoEm: true, confirmadoEm: true,
        despesa: {
          select: {
            descricao: true,
            fornecedor: { select: { nome: true } },
          },
        },
      },
    }),
    // PIX recent failed
    prisma.transferencia.findMany({
      where: { status: { in: ['FALHA', 'REJEITADA'] } },
      orderBy: { criadoEm: 'desc' },
      take: 10,
      select: {
        id: true, status: true, valorCentavos: true, erro: true, tentativas: true, criadoEm: true,
        despesa: { select: { descricao: true, fornecedor: { select: { nome: true } } } },
      },
    }),
  ]);

  return reply.send({
    email: {
      counts: { pending: emailPending, processing: emailProcessing, failed: emailFailed, sent: emailSent },
      recentFailed: emailRecentFailed,
      recentSent: emailRecentSent,
      rateLimiter: { configuredRate: emailRateLimiter.configuredRate, availableTokens: emailRateLimiter.availableTokens },
    },
    pix: {
      counts: { pendente: pixPendente, processando: pixProcessando, aprovada: pixAprovada, falha: pixFalha },
      recentTransfers: pixRecent,
      recentFailed: pixRecentFailed,
      rateLimiter: { configuredRate: pixRateLimiter.configuredRate, availableTokens: pixRateLimiter.availableTokens },
    },
    claude: {
      rateLimiter: { configuredRate: claudeRateLimiter.configuredRate, availableTokens: claudeRateLimiter.availableTokens },
    },
  });
});
```

- [ ] **Step 2: Verificar compilacao**

Run: `cd BackEnd && npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 3: Commit**

```bash
git add BackEnd/src/modules/dev/dev.routes.ts
git commit -m "feat: add GET /dev/queues endpoint for live queue monitoring"
```

---

### Task 13: Frontend /dev/queues page — Dashboard ao vivo

**Files:**
- Create: `frontEnd/src/app/dev/queues/page.tsx`
- Modify: `frontEnd/src/app/dev/layout.tsx` (adicionar menu item)

- [ ] **Step 1: Adicionar menu item no layout**

Em `frontEnd/src/app/dev/layout.tsx`, adicionar no array `menuItems` (apos workers):

```typescript
  { href: "/dev/queues", label: "Filas", icon: "M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" },
```

- [ ] **Step 2: Criar pagina /dev/queues**

Criar `frontEnd/src/app/dev/queues/page.tsx` seguindo o padrao escuro do dev console.

Secoes da pagina:
1. **Header** com titulo "Filas & Rate Limiters", botao Auto/Refresh, indicador LIVE
2. **Rate Limiters** — 3 cards lado a lado mostrando tokens disponiveis vs rate configurado (com barra visual)
3. **Email Queue** — 4 KPI cards (Pending/Processing/Failed/Sent) + tabela de falhas recentes com erro + tabela de enviados recentes
4. **PIX Transfer Queue** — 4 KPI cards (Na fila/Processando/Aprovada/Falha) + tabela de transferencias recentes (todos status) + tabela de falhas com erro
5. Cada tabela de falha mostra: tipo, destinatario/fornecedor, erro, tentativas, data

Auto-refresh: `useAutoRefresh(load, 5_000, autoRefresh)` — 5 segundos para ser "ao vivo"

Padrao visual:
- Fundo: slate-950, cards: slate-900 com border slate-800
- Cores de status: emerald=sucesso, yellow=pendente, blue=processando, red=falha
- Rate limiter: barra de progresso mostrando tokens disponiveis / burst size
- Monospace font para numeros

```typescript
"use client";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";

// Types completos para o response do endpoint /dev/queues
// ... (implementar baseado no response da Task 12)

export default function DevQueuesPage() {
  // Estado, loading, autoRefresh com 5s
  // Secao Rate Limiters (3 cards)
  // Secao Email Queue (KPIs + tabela falhas + tabela enviados)
  // Secao PIX Queue (KPIs + tabela transferencias + tabela falhas)
}
```

A pagina deve ter tipagem completa, sem `any`. Montar os tipos baseado na resposta do endpoint.

- [ ] **Step 3: Verificar compilacao**

Run: `cd frontEnd && npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 4: Commit**

```bash
git add frontEnd/src/app/dev/queues/page.tsx frontEnd/src/app/dev/layout.tsx
git commit -m "feat: add /dev/queues live dashboard for email, PIX and rate limiter monitoring"
```

---

## Resumo de configuracao (.env)

```bash
# Rate Limiting — APIs externas (requests por minuto)
# Valores baseados nos limites reais de cada API

# Resend: limite real = 2 req/s = 120/min. Default 100/min (margem de seguranca)
RATE_LIMIT_EMAIL_PER_MINUTE=100

# Anthropic Claude Haiku: Tier 1 = 50 RPM. Ajustar conforme seu tier.
RATE_LIMIT_CLAUDE_PER_MINUTE=50

# MercadoPago: limite global = 1500/min (compartilhado entre TODOS endpoints).
# PIX Payouts e baixo volume, 20/min e conservador mas adequado.
RATE_LIMIT_PIX_PER_MINUTE=20
```

## Limites reais das APIs (referencia)

| API | Limite real | Default do plano | Margem |
|-----|-----------|-----------------|--------|
| Resend | 2/s = 120/min (por team) | 100/min | 17% |
| Claude Haiku | 50 RPM (Tier 1) | 50/min | 0% (ajustar se subir tier) |
| MercadoPago | 1500/min (global, todos endpoints) | 20/min | 98% (so PIX payouts) |

**Nota:** O limite de 1500/min do MercadoPago e compartilhado entre pagamentos recebidos (PIX/cartao), consultas e payouts. Como pagamentos recebidos sao de volume muito maior que payouts, o default conservador de 20/min para payouts garante que nao afete o fluxo principal.

## Limitacoes conhecidas

1. **Rate limiting e in-memory por processo.** Se o sistema escalar para multiplas instancias (ex: load balancer), cada instancia tera seu proprio bucket. Com 2 instancias, a taxa real sera 2x o configurado. Solucao futura: migrar para Redis-based rate limiting (ex: `ioredis` + sliding window). Para a escala atual (single process), nao e necessario.

2. **Transferencias PIX agora sao assincronas.** O admin nao vera resultado imediato — vera "Na fila" e precisa aguardar (ou clicar Verificar). Para volume baixo, isso e quase instantaneo (worker roda a cada 5s). Para 30+ transferencias simultaneas com rate limit de 20/min, a ultima pode demorar ~90s.

## Testes manuais sugeridos

1. **Email rate limiting**: Criar 20+ EmailJobs PENDING no banco, observar logs do worker mostrando "aguardou Xms" entre envios
2. **PIX queue**: Clicar "Pagar" em 5 despesas rapidamente — todas devem retornar 202 imediato. Verificar logs do PixExecWorker processando uma por uma com rate limiting
3. **Transfer status + PIX execution compartilhando bucket**: Com 3 transfers PENDENTE e 3 PROCESSANDO com mpTransactionId, verificar que ambos os workers respeitam o limite total
4. **Crash recovery**: Matar o servidor enquanto uma transferencia esta PROCESSANDO sem mpTransactionId — ao reiniciar, deve voltar para PENDENTE automaticamente
5. **Delete guard**: Tentar excluir uma despesa com transferencia PENDENTE — deve retornar 400
6. **Concurrent double-click**: Clicar "Pagar" 2x rapidamente na mesma despesa — segunda chamada deve retornar 400 (unique constraint)
