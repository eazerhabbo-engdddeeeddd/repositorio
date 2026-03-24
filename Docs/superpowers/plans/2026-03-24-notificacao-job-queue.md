# NotificacaoJob — Persistent Claude Notification Queue

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace in-memory fire-and-forget Claude API calls for notifications with a persistent `NotificacaoJob` DB queue, following the same pattern as `EmailJob`.

**Architecture:** `criarNotificacao` enqueues a `NotificacaoJob` record instead of calling Claude directly. A new `notificacoes-claude.worker.ts` polls the table, calls Claude (rate-limited via `claudeRateLimiter`), and creates the `Notificacao` record. On max-retry failure, falls back to static message so the user always gets notified. Orphan recovery on startup resets PROCESSING → PENDING.

**Tech Stack:** Fastify, Prisma (PostgreSQL), TypeScript, Anthropic SDK (already integrated), in-memory `TokenBucketRateLimiter`.

---

## File Map

| File | Action | Responsibility |
|------|--------|----------------|
| `BackEnd/prisma/schema.prisma` | Modify | Add `NotificacaoJobStatus` enum + `NotificacaoJob` model |
| `BackEnd/src/modules/notificacoes/notificacoes.service.ts` | Modify | `criarNotificacao` creates `NotificacaoJob`; extracts `gerarMensagemClaude` + `mensagemFallback` as module-level exports for worker use |
| `BackEnd/src/workers/notificacoes-claude.worker.ts` | **Create** | Polls `NotificacaoJob`, calls Claude (rate-limited), creates `Notificacao`, retries with backoff, fallback on final failure |
| `BackEnd/src/workers/notificacoes.worker.ts` | Modify | Replace messy `findFirst` dedup with `dedupeKey`-based approach (P2002 catch) |
| `BackEnd/src/workers/webhook.worker.ts` | Modify | Change `notificarInscricaoConfirmada` from fire-and-forget to `await` (now it's just a fast DB insert) |
| `BackEnd/src/server.ts` | Modify | Orphan recovery for `NotificacaoJob` + start/stop new worker |
| `BackEnd/src/modules/dev/dev.routes.ts` | Modify | Add `NotificacaoJob` counts to `GET /dev/queues` |
| `frontEnd/src/app/dev/queues/page.tsx` | Modify | Add Claude Notification Queue section |

---

## Task 1: Prisma schema — add NotificacaoJob model

**Files:**
- Modify: `BackEnd/prisma/schema.prisma`

- [ ] **Step 1: Add enum and model to schema**

Find the `EmailJob` model block (around line 617) and add the following right after it (before `ColaboradorPdv`):

```prisma
// ─── Fila de Notificações Claude ─────────────────────────────────────────────

enum NotificacaoJobStatus {
  PENDING
  PROCESSING
  DONE
  FAILED
}

model NotificacaoJob {
  id          String                 @id @default(cuid())
  usuarioId   String                 @map("usuario_id")
  tipo        String                 // TipoNotificacao: BOAS_VINDAS | EVENTO_ABERTO | etc.
  dadosJson   Json                   @map("dados_json")  // DadosNotificacao serializado
  linkUrl     String?                @map("link_url")
  status      NotificacaoJobStatus   @default(PENDING)
  attempts    Int                    @default(0)
  lastError   String?                @map("last_error")
  dedupeKey   String?                @unique @map("dedupe_key")
  scheduledAt DateTime               @default(now()) @map("scheduled_at")
  processedAt DateTime?              @map("processed_at")
  createdAt   DateTime               @default(now()) @map("created_at")

  usuario     Usuario                @relation(fields: [usuarioId], references: [id], onDelete: Cascade)

  @@index([status])
  @@index([scheduledAt])
  @@map("notificacao_jobs")
}
```

- [ ] **Step 1b: Add back-relation to Usuario model**

**Important:** `EmailJob` has no FK to `Usuario` — do NOT use it as reference for this step. `NotificacaoJob` does have `usuarioId`, so Prisma requires a back-relation on the `Usuario` model.

Find the `model Usuario { ... }` block in `schema.prisma` and add this line to its relations section:

```prisma
notificacaoJobs     NotificacaoJob[]
```

- [ ] **Step 2: Run db push**

```bash
cd BackEnd && npx prisma db push
```

Expected: `Your database is now in sync with your Prisma schema.`

- [ ] **Step 3: Verify Prisma client generated**

```bash
cd BackEnd && npx tsc --noEmit 2>&1 | head -20
```

Expected: no errors related to `NotificacaoJob`.

- [ ] **Step 4: Commit**

```bash
git add BackEnd/prisma/schema.prisma
git commit -m "feat: add NotificacaoJob model to schema for persistent Claude notification queue"
```

---

## Task 2: Modify notificacoes.service.ts — enqueue instead of call directly

**Files:**
- Modify: `BackEnd/src/modules/notificacoes/notificacoes.service.ts`

**Goal:** `criarNotificacao` creates a `NotificacaoJob` row instead of calling Claude inline. The worker needs access to `gerarMensagemClaude`, `mensagemFallback`, `TITULOS`, and `DadosNotificacao` — all must be exported.

- [ ] **Step 0: Export DadosNotificacao, TITULOS, gerarMensagemClaude, mensagemFallback**

In `notificacoes.service.ts`, make these four exports (add `export` keyword to each):

```typescript
export interface DadosNotificacao { ... }          // line 17 — was private
export const TITULOS: Record<...> = { ... }        // was const without export
export async function gerarMensagemClaude(...) { } // was async function without export
export function mensagemFallback(...) { }          // was function without export
```

- [ ] **Step 1: Rewrite criarNotificacao**

Replace the `gerarMensagemClaude` and `criarNotificacao` functions. The full new service file sections:

```typescript
// Make these exported so the worker can use them
export async function gerarMensagemClaude(tipo: TipoNotificacao, dados: DadosNotificacao): Promise<string> {
  if (!client) {
    return mensagemFallback(tipo, dados);
  }
  try {
    await claudeRateLimiter.waitForToken();
    const prompt = PROMPTS[tipo](dados);
    const response = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 150,
      messages: [{ role: 'user', content: `${prompt}\n\nResponda APENAS com o texto da notificação, sem aspas, sem explicações.` }],
    });
    const text = response.content[0];
    if (text.type === 'text') return text.text.trim();
  } catch (err) {
    console.error('[Notificacoes] Erro ao chamar Claude:', err);
  }
  return mensagemFallback(tipo, dados);
}

export function mensagemFallback(tipo: TipoNotificacao, dados: DadosNotificacao): string {
  // ... keep existing implementation, just add export keyword
}

/**
 * Enfileira um NotificacaoJob para geração assíncrona via Claude.
 * O worker notificacoes-claude.worker.ts processa a fila e cria o registro Notificacao.
 * Se dedupeKey for fornecida e já existir, a criação é silenciosamente ignorada (P2002).
 */
export async function criarNotificacao(
  usuarioId: string,
  tipo: TipoNotificacao,
  dados: DadosNotificacao,
  linkUrl?: string,
  dedupeKey?: string,
) {
  try {
    await prisma.notificacaoJob.create({
      data: {
        usuarioId,
        tipo,
        dadosJson: dados as any,
        linkUrl: linkUrl ?? null,
        dedupeKey: dedupeKey ?? null,
      },
    });
  } catch (err: any) {
    if (err?.code === 'P2002') {
      // Dedup: job já existe para esta chave — ignorar silenciosamente
      return;
    }
    throw err;
  }
}
```

Note: `notificarInscricaoConfirmada` calls `criarNotificacao` passing a `dedupeKey`:

```typescript
export async function notificarInscricaoConfirmada(inscricaoId: string) {
  const inscricao = await prisma.inscricao.findUnique({
    where: { id: inscricaoId },
    select: { /* same as before */ },
  });

  if (!inscricao || inscricao.usuario.tipo !== 'ATLETA') return;

  const dataFormatada = new Date(inscricao.evento.dataEvento).toLocaleDateString('pt-BR', {
    day: '2-digit', month: 'long', year: 'numeric',
  });

  await criarNotificacao(
    inscricao.usuarioId,
    'INSCRICAO_CONFIRMADA',
    {
      nomeUsuario: inscricao.nomeAtleta.split(' ')[0],
      sexo: inscricao.sexo,
      nomeEvento: inscricao.evento.titulo,
      dataEvento: dataFormatada,
      cidadeEvento: `${inscricao.evento.cidade}/${inscricao.evento.estado}`,
      categoriaEvento: inscricao.categoria.nome,
    },
    `/eventos/${inscricao.evento.slug}`,
    `INSCRICAO_CONFIRMADA:${inscricaoId}`,   // ← dedupeKey
  );
}
```

- [ ] **Step 2: Verify TypeScript**

```bash
cd BackEnd && npx tsc --noEmit 2>&1 | head -20
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add BackEnd/src/modules/notificacoes/notificacoes.service.ts
git commit -m "feat: criarNotificacao now enqueues NotificacaoJob instead of calling Claude inline"
```

---

## Task 3: Create notificacoes-claude.worker.ts

**Files:**
- Create: `BackEnd/src/workers/notificacoes-claude.worker.ts`

**Pattern:** Identical to `email.worker.ts` — PENDING → PROCESSING → DONE/FAILED with backoff. Calls `gerarMensagemClaude` (rate-limited), then creates the `Notificacao` record. On final failure (`attempts >= MAX_ATTEMPTS`), uses `mensagemFallback` so the user always receives a notification.

**Important:** Task 2 Step 0 must be completed before this task — `TITULOS`, `gerarMensagemClaude`, `mensagemFallback`, and `DadosNotificacao` must all be exported from the service first.

- [ ] **Step 1: Create the worker file**

```typescript
/**
 * notificacoes-claude.worker.ts
 *
 * Processa NotificacaoJobs: chama Claude API (rate-limited) para gerar
 * mensagem personalizada e cria o registro Notificacao no banco.
 *
 * Em caso de falha após MAX_ATTEMPTS, usa mensagemFallback para garantir
 * que o usuário sempre receba a notificação.
 *
 * Backoff: 1, 5, 15, 30, 60 minutos por tentativa.
 */

import { prisma } from '../config/database.js';
import {
  type TipoNotificacao,
  type DadosNotificacao,
  TITULOS,
  gerarMensagemClaude,
  mensagemFallback,
} from '../modules/notificacoes/notificacoes.service.js';

const MAX_ATTEMPTS = 5;
const BATCH_SIZE = 5; // respeita rate limit de Claude (50/min, burst 3)
const BACKOFF_MINUTES = [1, 5, 15, 30, 60];

let intervalId: NodeJS.Timeout | null = null;

function proximoScheduledAt(attempts: number): Date {
  const minutes = BACKOFF_MINUTES[Math.min(attempts, BACKOFF_MINUTES.length - 1)];
  return new Date(Date.now() + minutes * 60_000);
}

async function processarLote(): Promise<void> {
  const candidatos = await prisma.notificacaoJob.findMany({
    where: { status: 'PENDING', scheduledAt: { lte: new Date() } },
    orderBy: { createdAt: 'asc' },
    take: BATCH_SIZE,
    select: { id: true },
  });

  if (candidatos.length === 0) return;

  const ids = candidatos.map(j => j.id);

  await prisma.notificacaoJob.updateMany({
    where: { id: { in: ids }, status: 'PENDING' },
    data: { status: 'PROCESSING' },
  });

  const jobs = await prisma.notificacaoJob.findMany({
    where: { id: { in: ids }, status: 'PROCESSING' },
  });

  for (const job of jobs) {
    const tipo = job.tipo as TipoNotificacao;
    const dados = job.dadosJson as unknown as DadosNotificacao;

    try {
      const mensagem = await gerarMensagemClaude(tipo, dados);
      const titulo = TITULOS[tipo];

      await prisma.notificacao.create({
        data: {
          usuarioId: job.usuarioId,
          tipo,
          titulo,
          mensagem,
          linkUrl: job.linkUrl ?? null,
        },
      });

      await prisma.notificacaoJob.update({
        where: { id: job.id },
        data: { status: 'DONE', processedAt: new Date() },
      });

      console.log(`[NotificacaoClaudeWorker] DONE: ${tipo} → usuário ${job.usuarioId}`);
    } catch (err: any) {
      const novasAttempts = job.attempts + 1;
      const falhou = novasAttempts >= MAX_ATTEMPTS;

      console.error(`[NotificacaoClaudeWorker] Erro (tentativa ${novasAttempts}): ${err.message}`);

      if (falhou) {
        // Fallback: garante que o usuário receba notificação mesmo sem Claude
        try {
          const titulo = TITULOS[tipo];
          const mensagem = mensagemFallback(tipo, dados);
          await prisma.notificacao.create({
            data: { usuarioId: job.usuarioId, tipo, titulo, mensagem, linkUrl: job.linkUrl ?? null },
          });
        } catch (fbErr) {
          console.error('[NotificacaoClaudeWorker] Fallback create failed:', fbErr);
        }
      }

      await prisma.notificacaoJob.update({
        where: { id: job.id },
        data: {
          status: falhou ? 'FAILED' : 'PENDING',
          attempts: novasAttempts,
          lastError: err.message ?? String(err),
          scheduledAt: falhou ? undefined : proximoScheduledAt(novasAttempts),
        },
      });
    }
  }
}

export function iniciarNotificacaoClaudeWorker(intervalMs = 5_000): void {
  if (intervalId) return;
  intervalId = setInterval(async () => {
    try { await processarLote(); } catch (err: any) {
      console.error('[NotificacaoClaudeWorker] Erro no loop:', err.message);
    }
  }, intervalMs);
  console.log(`🤖 Worker de notificações Claude: ativo (${intervalMs}ms)`);
}

export function pararNotificacaoClaudeWorker(): void {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
}
```

**Note on `TITULOS`:** Export `TITULOS` from `notificacoes.service.ts` (add `export` keyword to the `const TITULOS` declaration). The worker needs it to create the `Notificacao` record.

- [ ] **Step 2: Verify TypeScript**

```bash
cd BackEnd && npx tsc --noEmit 2>&1 | head -30
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add BackEnd/src/workers/notificacoes-claude.worker.ts
git commit -m "feat: create notificacoes-claude.worker for persistent async Claude notification generation"
```

---

## Task 4: Fix notificacoes.worker.ts — dedup via dedupeKey

**Files:**
- Modify: `BackEnd/src/workers/notificacoes.worker.ts`

**Goal:** Replace the fragile `findFirst` dedup (checks `mensagem contains titulo`) with a `dedupeKey`-based approach on `NotificacaoJob`. The dedup is handled by `criarNotificacao` itself (swallows P2002 on unique key conflict) — no explicit pre-check needed.

- [ ] **Step 1: Update the inner loop in processarJanela**

Replace the dedup + `criarNotificacao` call block inside the `for (const { usuarioId, usuario } of inscricoes)` loop:

**Current (fragile — `contains` dedup is scoped only by tipo, misses event context):**
```typescript
const jaNotificado = await prisma.notificacao.findFirst({
  where: { usuarioId, tipo, mensagem: { contains: evento.titulo } },
});
if (jaNotificado) continue;

await criarNotificacao(usuarioId, tipo, { ... }, `/eventos/${evento.slug}`);
```

**New (correct — relies entirely on dedupeKey uniqueness):**
```typescript
// dedupeKey scoped to tipo + user + event — unique per intended notification
const dedupeKey = `${tipo}:${usuarioId}:${evento.id}`;

// criarNotificacao silently swallows P2002 if dedupeKey already exists,
// covering PENDING, PROCESSING, and DONE jobs. No pre-check needed.
await criarNotificacao(
  usuarioId,
  tipo,
  {
    nomeUsuario: usuario.nome.split(' ')[0],
    sexo: usuario.sexo,
    nomeEvento: evento.titulo,
    dataEvento: dataFormatada,
    cidadeEvento: `${evento.cidade}/${evento.estado}`,
  },
  `/eventos/${evento.slug}`,
  dedupeKey,
);
```

Also remove the unused `criarNotificacao` import from `notificacoes.service.ts` if the function signature changed — the import at the top of `notificacoes.worker.ts` should already point to the updated `criarNotificacao` signature (which now accepts `dedupeKey?` as 5th param).

- [ ] **Step 2: Verify TypeScript**

```bash
cd BackEnd && npx tsc --noEmit 2>&1 | head -20
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add BackEnd/src/workers/notificacoes.worker.ts
git commit -m "fix: replace fragile findFirst dedup with dedupeKey-based approach in notificacoes.worker"
```

---

## Task 5: Fix webhook.worker.ts — await instead of fire-and-forget

**Files:**
- Modify: `BackEnd/src/workers/webhook.worker.ts`

**Goal:** Since `notificarInscricaoConfirmada` now just creates a `NotificacaoJob` row (fast DB insert), it's safe to `await` it properly instead of fire-and-forget.

- [ ] **Step 1: Change line ~255**

Find this block in `webhook.worker.ts` (fluxo legado, after `gerarNumero`):

```typescript
// Notificação in-app (fire-and-forget)
notificarInscricaoConfirmada(pagamento.inscricao.id)
  .catch(err => console.error('[WebhookWorker] Falha ao notificar:', err));
```

Replace with:

```typescript
// Notificação in-app (enfileira NotificacaoJob — fast DB insert)
await notificarInscricaoConfirmada(pagamento.inscricao.id)
  .catch(err => console.error('[WebhookWorker] Falha ao enfileirar notificação:', err));
```

- [ ] **Step 2: Verify TypeScript**

```bash
cd BackEnd && npx tsc --noEmit 2>&1 | head -20
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add BackEnd/src/workers/webhook.worker.ts
git commit -m "fix: await notificarInscricaoConfirmada in webhook worker (now a fast DB insert)"
```

---

## Task 6: server.ts — orphan recovery + start/stop new worker

**Files:**
- Modify: `BackEnd/src/server.ts`

- [ ] **Step 1: Add import**

At the top with other imports:

```typescript
import { iniciarNotificacaoClaudeWorker, pararNotificacaoClaudeWorker } from './workers/notificacoes-claude.worker.js';
```

- [ ] **Step 2: Add orphan recovery** (after the WebhookJob recovery block)

```typescript
// Recuperar NotificacaoJobs travados em PROCESSING de um restart/crash anterior
const { count: notifCount } = await prisma.notificacaoJob.updateMany({
  where: { status: 'PROCESSING' },
  data: { status: 'PENDING' },
});
if (notifCount > 0) {
  console.log(`🔄 ${notifCount} NotificacaoJob(s) orphanizados → recolocados em PENDING`);
}
```

- [ ] **Step 3: Start worker** (in the `if (!disableWorkers)` block, after `iniciarNotificacoesWorker`):

```typescript
iniciarNotificacaoClaudeWorker(5_000);
```

- [ ] **Step 4: Stop worker** (in both SIGINT and SIGTERM handlers):

```typescript
pararNotificacaoClaudeWorker();
```

- [ ] **Step 5: Verify TypeScript**

```bash
cd BackEnd && npx tsc --noEmit 2>&1 | head -20
```

Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add BackEnd/src/server.ts
git commit -m "feat: register NotificacaoClaudeWorker with orphan recovery in server.ts"
```

---

## Task 7: Monitoring — add NotificacaoJob to /dev/queues

**Files:**
- Modify: `BackEnd/src/modules/dev/dev.routes.ts`
- Modify: `frontEnd/src/app/dev/queues/page.tsx`

### Backend

- [ ] **Step 1: Add NotificacaoJob counts to GET /dev/queues**

Inside the `GET /queues` handler, add a new section alongside the email counts. Find the email counts block and add after it:

```typescript
// Contagens de NotificacaoJob
const [
  notifPending,
  notifProcessing,
  notifDone,
  notifFailed,
  notifRecentFailed,
] = await Promise.all([
  prisma.notificacaoJob.count({ where: { status: 'PENDING' } }),
  prisma.notificacaoJob.count({ where: { status: 'PROCESSING' } }),
  prisma.notificacaoJob.count({ where: { status: 'DONE' } }),
  prisma.notificacaoJob.count({ where: { status: 'FAILED' } }),
  prisma.notificacaoJob.findMany({
    where: { status: 'FAILED' },
    orderBy: { createdAt: 'desc' },
    take: 10,
    select: { id: true, tipo: true, usuarioId: true, attempts: true, lastError: true, createdAt: true },
  }),
]);
```

Add to the return object:
```typescript
notificacoes: {
  pending: notifPending,
  processing: notifProcessing,
  done: notifDone,
  failed: notifFailed,
  recentFailed: notifRecentFailed,
},
```

### Frontend

- [ ] **Step 2: Add TypeScript types for NotificacaoJob**

In `frontEnd/src/app/dev/queues/page.tsx`, add to the `QueuesData` type:

```typescript
notificacoes: {
  pending: number;
  processing: number;
  done: number;
  failed: number;
  recentFailed: Array<{
    id: string;
    tipo: string;
    usuarioId: string;
    attempts: number;
    lastError: string | null;
    createdAt: string;
  }>;
};
```

- [ ] **Step 3: Add Claude Notification Queue section to the page**

Add a new section between Email and PIX sections with:
- KPI cards: pending, processing, done, failed
- Failed jobs table: tipo, usuarioId, attempts, lastError

Use the same pattern as the Email Queue section (static Tailwind classes).

- [ ] **Step 4: Verify frontend TypeScript**

```bash
cd frontEnd && npx tsc --noEmit 2>&1 | head -20
```

Expected: no errors.

- [ ] **Step 5: Commit**

```bash
git add BackEnd/src/modules/dev/dev.routes.ts frontEnd/src/app/dev/queues/page.tsx
git commit -m "feat: add NotificacaoJob stats to /dev/queues monitoring dashboard"
```

---

## Task 8: Final verification

- [ ] **Step 1: Full TypeScript build — backend**

```bash
cd BackEnd && npx tsc --noEmit 2>&1
```

Expected: zero errors.

- [ ] **Step 2: Full TypeScript build — frontend**

```bash
cd frontEnd && npx tsc --noEmit 2>&1
```

Expected: zero errors.

- [ ] **Step 3: Manual smoke test**

1. Start the backend: `cd BackEnd && npm run dev`
2. Look for: `🤖 Worker de notificações Claude: ativo (5000ms)` in logs
3. Trigger a test inscription confirmation in the DB or via webhook test
4. Check `notificacao_jobs` table: row should appear with status PENDING
5. After ~5s: status should become DONE and a `notificacoes` row should exist with Claude-generated message
6. Check `/dev/queues` in browser: Claude Notification Queue section should show correct counts

- [ ] **Step 4: Verify no floating promises**

Kill the server while there are PENDING `NotificacaoJob` rows. Restart — confirm orphan recovery log appears and rows are reprocessed.
