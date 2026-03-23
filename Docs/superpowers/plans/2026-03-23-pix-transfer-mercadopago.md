# Transferência PIX via MercadoPago — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementar transferências PIX automatizadas para fornecedores via API MercadoPago (`POST /v1/transaction-intents/process`), removendo completamente o fluxo manual de confirmação.

**Architecture:** Service dedicado (`pix-transfer.service.ts`) faz chamadas HTTP diretas à API do MercadoPago (o SDK v2 não expõe o endpoint de transaction-intents). Worker de status (`transfer-status.worker.ts`) faz polling de transferências pendentes a cada 60s. O endpoint `POST /:id/marcar-paga` é removido. Rotas `POST /:id/pagar` e `POST /:id/verificar` substituem o fluxo manual nas despesas. Frontend usa apenas o botão "Pagar via PIX" — sem fallback manual.

**Tech Stack:** Fastify, Prisma, TypeScript, Next.js 14 App Router, Tailwind CSS, MercadoPago REST API (HTTP direto com `fetch`, sem SDK para transfers)

---

## File Structure

| Ação | Arquivo | Responsabilidade |
|------|---------|-----------------|
| **CRIAR** | `BackEnd/src/services/pix-transfer.service.ts` | Executar e consultar transferências PIX via API MercadoPago |
| **CRIAR** | `BackEnd/src/workers/transfer-status.worker.ts` | Polling de transferências PENDENTE/PROCESSANDO para atualizar status |
| **MODIFICAR** | `BackEnd/src/modules/admin/despesas.routes.ts` | Remover `/:id/marcar-paga`, adicionar `/:id/pagar` e `/:id/verificar` |
| **MODIFICAR** | `BackEnd/src/server.ts` | Registrar e parar o transfer-status worker |
| **MODIFICAR** | `frontEnd/src/app/admin/despesas/page.tsx` | Substituir fluxo manual por "Pagar via PIX" + botão "Verificar Status" |
| **MODIFICAR** | `frontEnd/src/app/admin/eventos/[id]/despesas/page.tsx` | Mesmas alterações da página global, scoped ao evento |

---

## Task 1: Criar o PIX Transfer Service

**Files:**
- Create: `BackEnd/src/services/pix-transfer.service.ts`

- [ ] **Step 1: Criar o arquivo**

```typescript
// BackEnd/src/services/pix-transfer.service.ts

import { env } from '../config/env.js';
import { TipoChavePix } from '@prisma/client';

// ─── Interfaces ────────────────────────────────────────────────────────────

interface TransferParams {
  valorCentavos: number;
  pixTipoChave: TipoChavePix;
  pixChave: string;
  descricao: string;
  externalReference: string;
}

interface TransferResult {
  transactionId: string;
  status: string;
  rawResponse: Record<string, unknown>;
}

interface TransferStatusResult {
  status: string;
  rawResponse: Record<string, unknown>;
}

// ─── Mapeamentos ───────────────────────────────────────────────────────────

const PIX_KEY_TYPE_MAP: Record<TipoChavePix, string> = {
  CPF: 'cpf',
  EMAIL: 'email',
  TELEFONE: 'phone',
  CHAVE_ALEATORIA: 'random_key',
};

const MP_STATUS_MAP: Record<string, string> = {
  approved: 'APROVADA',
  pending: 'PENDENTE',
  in_process: 'PROCESSANDO',
  rejected: 'REJEITADA',
  cancelled: 'CANCELADA',
  refunded: 'CANCELADA',
};

const BASE_URL = 'https://api.mercadopago.com';

// ─── Service ───────────────────────────────────────────────────────────────

class PixTransferService {
  private get baseHeaders(): Record<string, string> {
    return {
      Authorization: `Bearer ${env.mercadopagoAccessToken}`,
      'Content-Type': 'application/json',
    };
  }

  /**
   * Executa uma transferência PIX para um destinatário.
   *
   * Endpoint: POST /v1/transaction-intents/process
   * Docs: https://www.mercadopago.com.br/developers/en/reference/online-payments/payouts/one-transaction/pix-transfer/post
   *
   * Requer que o produto Payouts esteja habilitado na conta MercadoPago.
   * Sem habilitação, retorna HTTP 403 "Client not allowed".
   */
  async executarTransferencia(params: TransferParams): Promise<TransferResult> {
    const valorReais = params.valorCentavos / 100;
    const pixKeyType = PIX_KEY_TYPE_MAP[params.pixTipoChave];

    const body = {
      external_reference: params.externalReference,
      transaction_amount: valorReais,
      description: params.descricao.substring(0, 100),
      point_of_interaction: 'pix',
      payee: {
        pix_key: {
          type: pixKeyType,
          value: params.pixChave,
        },
      },
    };

    console.log(`[PixTransfer] Iniciando transferência: ${params.externalReference}`);
    console.log(`[PixTransfer] Valor: R$ ${valorReais.toFixed(2)} → PIX ${pixKeyType}: ${params.pixChave}`);

    const response = await fetch(`${BASE_URL}/v1/transaction-intents/process`, {
      method: 'POST',
      headers: {
        ...this.baseHeaders,
        'X-Idempotency-Key': params.externalReference,
      },
      body: JSON.stringify(body),
    });

    const data = (await response.json()) as Record<string, unknown>;

    if (!response.ok) {
      const errorMessage =
        (data.message as string) || (data.error as string) || `HTTP ${response.status}`;
      console.error(`[PixTransfer] Erro na API: ${response.status}`, JSON.stringify(data, null, 2));
      throw new PixTransferError(errorMessage, response.status, data);
    }

    const transactionId = String(data.id ?? data.transaction_id ?? '');
    const status = (data.status as string) || 'unknown';

    console.log(`[PixTransfer] Sucesso: ID=${transactionId}, Status=${status}`);

    return { transactionId, status, rawResponse: data };
  }

  /**
   * Consulta o status de uma transferência existente.
   *
   * Endpoint: GET /v1/transaction-intents/{id}
   */
  async consultarTransferencia(mpTransactionId: string): Promise<TransferStatusResult> {
    console.log(`[PixTransfer] Consultando status: ${mpTransactionId}`);

    const response = await fetch(`${BASE_URL}/v1/transaction-intents/${mpTransactionId}`, {
      method: 'GET',
      headers: this.baseHeaders,
    });

    const data = (await response.json()) as Record<string, unknown>;

    if (!response.ok) {
      const errorMessage =
        (data.message as string) || (data.error as string) || `HTTP ${response.status}`;
      console.error(`[PixTransfer] Erro ao consultar: ${response.status}`, JSON.stringify(data, null, 2));
      throw new PixTransferError(errorMessage, response.status, data);
    }

    return { status: (data.status as string) || 'unknown', rawResponse: data };
  }

  /**
   * Mapeia o status retornado pelo MercadoPago para o enum StatusTransferencia do Prisma.
   * Retorna null se o status for desconhecido (mantém o status atual sem alteração).
   */
  mapearStatus(mpStatus: string): string | null {
    return MP_STATUS_MAP[mpStatus] ?? null;
  }
}

// ─── Error Class ───────────────────────────────────────────────────────────

export class PixTransferError extends Error {
  constructor(
    message: string,
    public readonly httpStatus: number,
    public readonly apiResponse: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'PixTransferError';
  }
}

// ─── Singleton ─────────────────────────────────────────────────────────────

export const pixTransferService = new PixTransferService();
```

- [ ] **Step 2: Verificar compilação**

Run (dentro de `BackEnd/`): `npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 3: Commit**

```bash
git add BackEnd/src/services/pix-transfer.service.ts
git commit -m "feat: create PIX transfer service for MercadoPago Payouts API"
```

---

## Task 2: Criar o Transfer Status Worker

**Files:**
- Create: `BackEnd/src/workers/transfer-status.worker.ts`

- [ ] **Step 1: Criar o arquivo**

O padrão `iniciar/parar` com `setInterval` é o mesmo usado pelo `email.worker.ts` e `webhook.worker.ts`. Só processa transferências com `mpTransactionId` (criadas via API) — nunca as manuais.

```typescript
// BackEnd/src/workers/transfer-status.worker.ts

/**
 * Worker de status de transferências — verifica transferências PENDENTE/PROCESSANDO
 * e atualiza o status consultando a API do MercadoPago.
 *
 * - Padrão: iniciar/parar (mesmo padrão dos outros workers do projeto).
 * - Intervalo padrão: 60s.
 * - Só processa transferências com mpTransactionId (criadas via API, não manuais).
 * - Só processa transferências criadas há mais de 2 minutos (evita race conditions).
 */

import { prisma } from '../config/database.js';
import { pixTransferService } from '../services/pix-transfer.service.js';
import { StatusTransferencia } from '@prisma/client';

const BATCH_SIZE = 10;
const MIN_AGE_MS = 2 * 60 * 1000; // 2 minutos

let intervalId: NodeJS.Timeout | null = null;

async function processarLote(): Promise<void> {
  const cutoff = new Date(Date.now() - MIN_AGE_MS);

  const transferencias = await prisma.transferencia.findMany({
    where: {
      status: { in: ['PENDENTE', 'PROCESSANDO'] },
      mpTransactionId: { not: null },
      criadoEm: { lte: cutoff },
    },
    take: BATCH_SIZE,
    orderBy: { criadoEm: 'asc' },
  });

  if (transferencias.length === 0) return;

  for (const t of transferencias) {
    try {
      const resultado = await pixTransferService.consultarTransferencia(t.mpTransactionId!);
      const novoStatus = pixTransferService.mapearStatus(resultado.status);

      if (!novoStatus || novoStatus === t.status) continue;

      await prisma.transferencia.update({
        where: { id: t.id },
        data: {
          status: novoStatus as StatusTransferencia,
          mpStatus: resultado.status,
          mpResponse: resultado.rawResponse,
          tentativas: t.tentativas + 1,
          ...(novoStatus === 'APROVADA' ? { confirmadoEm: new Date() } : {}),
        },
      });

      console.log(`[TransferWorker] ${t.id}: ${t.status} → ${novoStatus} (MP: ${resultado.status})`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro desconhecido';
      console.error(`[TransferWorker] Erro ao processar ${t.id}: ${message}`);

      await prisma.transferencia
        .update({
          where: { id: t.id },
          data: { tentativas: t.tentativas + 1, erro: message },
        })
        .catch(() => {});
    }
  }
}

export function iniciarTransferWorker(intervalMs = 60_000): void {
  if (intervalId) return;
  intervalId = setInterval(async () => {
    try {
      await processarLote();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro desconhecido';
      console.error('[TransferWorker] Erro no loop:', message);
    }
  }, intervalMs);
  console.log(`⚡ Worker de transferências: ativo (${intervalMs}ms)`);
}

export function pararTransferWorker(): void {
  if (intervalId) {
    clearInterval(intervalId);
    intervalId = null;
  }
}
```

- [ ] **Step 2: Verificar compilação**

Run (dentro de `BackEnd/`): `npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 3: Commit**

```bash
git add BackEnd/src/workers/transfer-status.worker.ts
git commit -m "feat: create transfer status worker for polling MercadoPago"
```

---

## Task 3: Registrar worker no server.ts

**Files:**
- Modify: `BackEnd/src/server.ts`

O arquivo já tem 5 workers registrados. Padrão: import no topo + `iniciar` no bloco `else` + `parar` em ambos os handlers de shutdown (SIGINT e SIGTERM).

- [ ] **Step 1: Adicionar import do transfer worker**

Após a linha `import { iniciarWebhookWorker, pararWebhookWorker } from './workers/webhook.worker.js';`, adicionar:

```typescript
import { iniciarTransferWorker, pararTransferWorker } from './workers/transfer-status.worker.js';
```

- [ ] **Step 2: Iniciar worker no bloco `else` de workers ativos**

Dentro do bloco `} else {` (onde os outros workers são iniciados), após `iniciarNotificacoesWorker(...)`, adicionar:

```typescript
      iniciarTransferWorker(60_000);
```

- [ ] **Step 3: Parar worker nos handlers SIGINT e SIGTERM**

Em ambos os handlers, adicionar `pararTransferWorker();` junto aos outros `parar*()` calls, antes de `await disconnectDatabase()`.

- [ ] **Step 4: Verificar compilação**

Run (dentro de `BackEnd/`): `npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 5: Commit**

```bash
git add BackEnd/src/server.ts
git commit -m "feat: register transfer-status worker in server startup/shutdown"
```

---

## Task 4: Atualizar despesas.routes.ts — remover marcar-paga, adicionar /pagar e /verificar

**Files:**
- Modify: `BackEnd/src/modules/admin/despesas.routes.ts`

**Contexto importante:** O arquivo atual (já implementado) tem:
- GET `/`, GET `/:id`, POST `/`, PUT `/:id`, DELETE `/:id` — manter intactos
- `POST /:id/marcar-paga` — **REMOVER completamente** (bloco inteiro, incluindo o comentário acima)

Imports atuais: `crypto`, `CategoriaDespesa` do Prisma, `prisma` do database, `adminMiddleware`.
Adicionar: `pixTransferService` e `PixTransferError` do novo service.

- [ ] **Step 1: Adicionar import do pixTransferService**

Após `import { adminMiddleware } from '../../middlewares/auth.middleware.js';`, adicionar:

```typescript
import { pixTransferService, PixTransferError } from '../../services/pix-transfer.service.js';
```

- [ ] **Step 2: Remover o endpoint POST /:id/marcar-paga**

Apagar completamente o bloco que começa em `// POST /api/admin/despesas/:id/marcar-paga — Marcar despesa como paga manualmente` até o fechamento do `app.post(...)`. O arquivo deve terminar com a chave `}` da função `despesasRoutes`.

- [ ] **Step 3: Adicionar endpoint POST /:id/pagar**

No lugar do endpoint removido (antes do fechamento `}` de `despesasRoutes`), adicionar:

```typescript
  // POST /api/admin/despesas/:id/pagar — Executar transferência PIX via MercadoPago Payouts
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

      // Bloquear se já existe transferência ativa (sem duplicatas)
      if (
        despesa.transferencia &&
        ['PENDENTE', 'PROCESSANDO', 'APROVADA'].includes(despesa.transferencia.status)
      ) {
        return reply.status(400).send({
          error: `Transferência já existe com status: ${despesa.transferencia.status}`,
        });
      }

      // Limpar transferência anterior com falha para permitir nova tentativa
      if (despesa.transferencia) {
        await prisma.transferencia.delete({ where: { id: despesa.transferencia.id } });
      }

      const externalReference = `pix-desp-${despesa.id}-${Date.now()}`;

      // Criar registro PROCESSANDO (pre-mark para idempotência antes de chamar API externa)
      const transferencia = await prisma.transferencia.create({
        data: {
          despesaId: despesa.id,
          valorCentavos: despesa.valorCentavos,
          status: 'PROCESSANDO',
          externalReference,
          executadoPorId: request.usuario!.id,
          executadoEm: new Date(),
          tentativas: 1,
        },
      });

      try {
        const resultado = await pixTransferService.executarTransferencia({
          valorCentavos: despesa.valorCentavos,
          pixTipoChave: despesa.fornecedor.pixTipoChave,
          pixChave: despesa.fornecedor.pixChave,
          descricao: `ContaPassos: ${despesa.descricao}`,
          externalReference,
        });

        const statusMapeado = pixTransferService.mapearStatus(resultado.status) ?? 'PROCESSANDO';

        await prisma.transferencia.update({
          where: { id: transferencia.id },
          data: {
            mpTransactionId: resultado.transactionId,
            mpStatus: resultado.status,
            mpResponse: resultado.rawResponse,
            status: statusMapeado as any,
            ...(statusMapeado === 'APROVADA' ? { confirmadoEm: new Date() } : {}),
          },
        });

        await prisma.logAuditoria.create({
          data: {
            usuarioId: request.usuario!.id,
            tipo: 'PAGAMENTO',
            entidade: 'Transferencia',
            entidadeId: transferencia.id,
            descricao: `Transferência PIX executada: "${despesa.descricao}" — R$ ${(despesa.valorCentavos / 100).toFixed(2)} → ${despesa.fornecedor.nome}`,
            dadosDepois: resultado.rawResponse as any,
            ipAddress: request.ip,
            userAgent: request.headers['user-agent'],
          },
        });

        return reply.send({
          transferencia: {
            id: transferencia.id,
            status: statusMapeado,
            mpTransactionId: resultado.transactionId,
          },
        });
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Erro desconhecido na transferência';
        const apiResponse = err instanceof PixTransferError ? err.apiResponse : null;

        await prisma.transferencia.update({
          where: { id: transferencia.id },
          data: {
            status: 'FALHA',
            erro: message,
            mpResponse: apiResponse as any,
          },
        });

        await prisma.logAuditoria.create({
          data: {
            usuarioId: request.usuario!.id,
            tipo: 'PAGAMENTO',
            entidade: 'Transferencia',
            entidadeId: transferencia.id,
            descricao: `FALHA na transferência PIX: "${despesa.descricao}" — ${message}`,
            ipAddress: request.ip,
            userAgent: request.headers['user-agent'],
          },
        });

        return reply.status(502).send({
          error: 'Falha ao processar transferência PIX',
          detalhe: message,
        });
      }
    }
  );

  // POST /api/admin/despesas/:id/verificar — Re-consultar status da transferência no MercadoPago
  app.post<{ Params: { id: string } }>(
    '/:id/verificar',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      const despesa = await prisma.despesa.findUnique({
        where: { id: request.params.id },
        include: { transferencia: true },
      });

      if (!despesa) {
        return reply.status(404).send({ error: 'Despesa não encontrada' });
      }

      if (!despesa.transferencia?.mpTransactionId) {
        return reply
          .status(400)
          .send({ error: 'Despesa não possui transferência via MercadoPago para verificar' });
      }

      try {
        const resultado = await pixTransferService.consultarTransferencia(
          despesa.transferencia.mpTransactionId,
        );

        const statusMapeado = pixTransferService.mapearStatus(resultado.status);
        const statusMudou =
          statusMapeado !== null && statusMapeado !== despesa.transferencia.status;

        if (statusMudou) {
          await prisma.transferencia.update({
            where: { id: despesa.transferencia.id },
            data: {
              status: statusMapeado as any,
              mpStatus: resultado.status,
              mpResponse: resultado.rawResponse,
              ...(statusMapeado === 'APROVADA' ? { confirmadoEm: new Date() } : {}),
            },
          });
        }

        return reply.send({
          status: statusMapeado ?? despesa.transferencia.status,
          mpStatus: resultado.status,
          atualizado: statusMudou,
        });
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Erro ao consultar transferência';
        return reply.status(502).send({ error: message });
      }
    }
  );
```

- [ ] **Step 4: Verificar compilação**

Run (dentro de `BackEnd/`): `npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 5: Commit**

```bash
git add BackEnd/src/modules/admin/despesas.routes.ts
git commit -m "feat: replace marcar-paga with automated PIX transfer endpoints (pagar + verificar)"
```

---

## Task 5: Atualizar página global de despesas (frontend)

**Files:**
- Modify: `frontEnd/src/app/admin/despesas/page.tsx`

**O que mudar:** Remover todo o fluxo "Marcar Paga" (estados, função, modal) e substituir por "Pagar via PIX" + "Verificar Status".

- [ ] **Step 1: Atualizar imports do lucide-react**

Substituir o bloco de imports do lucide-react por:

```typescript
import {
  DollarSign,
  Plus,
  Loader2,
  AlertCircle,
  CheckCircle,
  Trash2,
  Users,
  Send,
  RefreshCw,
} from "lucide-react";
```

(`Send` e `RefreshCw` são novos; `CheckCircle` já existia e permanece no botão "Criar Despesa")

- [ ] **Step 2: Substituir estados do modal de pagamento**

Remover:
```typescript
  // Modal pagar
  const [modalPagar, setModalPagar] = useState<Despesa | null>(null);
  const [pagando, setPagando] = useState(false);
  const [erroPagar, setErroPagar] = useState<string | null>(null);
```

Adicionar no lugar:
```typescript
  // Modal pagar via PIX
  const [modalPagar, setModalPagar] = useState<Despesa | null>(null);
  const [pagando, setPagando] = useState(false);
  const [erroPagar, setErroPagar] = useState<string | null>(null);

  // Verificar status de transferência
  const [verificandoId, setVerificandoId] = useState<string | null>(null);
```

- [ ] **Step 3: Substituir a função handleMarcarPaga pela handlePagarPix**

Remover a função `handleMarcarPaga` e substituir por:

```typescript
  async function handlePagarPix() {
    if (!modalPagar) return;
    setPagando(true);
    setErroPagar(null);
    try {
      const res = await apiFetch(`/admin/despesas/${modalPagar.id}/pagar`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setErroPagar(data.error || data.detalhe || "Erro ao processar transferência PIX.");
        return;
      }
      setModalPagar(null);
      await fetchDespesas();
    } finally {
      setPagando(false);
    }
  }

  async function handleVerificarStatus(despesaId: string) {
    setVerificandoId(despesaId);
    try {
      const res = await apiFetch(`/admin/despesas/${despesaId}/verificar`, { method: "POST" });
      if (res.ok) {
        await fetchDespesas();
      }
    } finally {
      setVerificandoId(null);
    }
  }
```

- [ ] **Step 4: Substituir botões de ação na tabela**

No `<td>` da coluna de ações (onde tem `podePagar` e `podeDeletar`), substituir o conteúdo por:

```tsx
                        <div className="flex items-center gap-1.5 justify-end">
                          {podePagar && (
                            <button
                              onClick={() => { setModalPagar(d); setErroPagar(null); }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-[#ed7424] hover:bg-[#d4671f] rounded-lg transition-colors cursor-pointer"
                            >
                              <Send className="w-3 h-3" />
                              Pagar PIX
                            </button>
                          )}
                          {d.transferencia?.mpTransactionId &&
                            ["PENDENTE", "PROCESSANDO"].includes(d.transferencia.status) && (
                              <button
                                onClick={() => handleVerificarStatus(d.id)}
                                disabled={verificandoId === d.id}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                              >
                                <RefreshCw className={`w-3 h-3 ${verificandoId === d.id ? "animate-spin" : ""}`} />
                                Verificar
                              </button>
                            )}
                          {podeDeletar && (
                            <button
                              onClick={() => setModalDeletar(d)}
                              className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
```

- [ ] **Step 5: Substituir o modal "Marcar como Paga" pelo modal "Pagar via PIX"**

Localizar o bloco `{/* Modal Marcar como Paga */}` e substituí-lo inteiramente por:

```tsx
      {/* Modal Pagar via PIX */}
      {modalPagar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/60"
            onClick={() => !pagando && setModalPagar(null)}
          />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="bg-[#ed7424] px-6 py-5 flex items-start gap-4">
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                <Send className="w-5 h-5 text-white" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-white">Transferência PIX</h3>
                <p className="text-orange-50 text-sm mt-0.5">
                  O valor será transferido automaticamente via MercadoPago.
                </p>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <div className="flex justify-between">
                  <span className="text-xs text-slate-500 font-medium uppercase">Despesa</span>
                  <span className="text-sm font-medium text-slate-900">{modalPagar.descricao}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs text-slate-500 font-medium uppercase">Fornecedor</span>
                  <span className="text-sm font-medium text-slate-900">{modalPagar.fornecedor.nome}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs text-slate-500 font-medium uppercase">Tipo Chave</span>
                  <span className="text-sm text-slate-700">{modalPagar.fornecedor.pixTipoChave}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs text-slate-500 font-medium uppercase">Chave PIX</span>
                  <span className="text-sm font-mono text-slate-700">{modalPagar.fornecedor.pixChave}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-3">
                  <span className="text-xs text-slate-500 font-medium uppercase">Valor</span>
                  <span className="text-lg font-bold text-[#ed7424]">
                    {formatarPreco(modalPagar.valorCentavos)}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2 px-3 py-2.5 bg-amber-50 text-amber-800 rounded-xl text-xs border border-amber-100">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Esta ação irá transferir dinheiro da conta MercadoPago. Confira os dados antes de confirmar.
                </span>
              </div>

              {erroPagar && (
                <div className="flex items-center gap-2 px-4 py-3 bg-red-50 text-red-700 rounded-xl text-sm border border-red-100">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {erroPagar}
                </div>
              )}

              <div className="flex gap-3">
                <button
                  onClick={() => setModalPagar(null)}
                  disabled={pagando}
                  className="cursor-pointer flex-1 px-4 py-3 bg-slate-100 text-slate-700 font-semibold rounded-xl hover:bg-slate-200 transition-colors disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  onClick={handlePagarPix}
                  disabled={pagando}
                  className="cursor-pointer flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 bg-[#ed7424] text-white font-semibold rounded-xl hover:bg-[#d4671f] transition-colors disabled:opacity-60"
                >
                  {pagando ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Processando...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      Confirmar Transferência
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
```

- [ ] **Step 6: Verificar compilação**

Run (dentro de `frontEnd/`): `npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 7: Commit**

```bash
git add frontEnd/src/app/admin/despesas/page.tsx
git commit -m "feat: replace manual payment with PIX transfer flow on global despesas page"
```

---

## Task 6: Atualizar página de despesas do evento (frontend)

**Files:**
- Modify: `frontEnd/src/app/admin/eventos/[id]/despesas/page.tsx`

**Atenção:** Esta página é quase idêntica à Task 5, mas:
- `fetchDespesas` já filtra por `eventoId` — não alterar essa lógica
- As funções `handlePagarPix` e `handleVerificarStatus` são idênticas (usam ID da despesa, não do evento)

Aplicar exatamente os mesmos Steps 1–7 da Task 5 neste arquivo.

- [ ] **Step 1: Atualizar imports do lucide-react** (mesmo da Task 5 Step 1)
- [ ] **Step 2: Substituir estados do modal de pagamento** (mesmo da Task 5 Step 2)
- [ ] **Step 3: Substituir handleMarcarPaga por handlePagarPix + handleVerificarStatus** (mesmo da Task 5 Step 3)
- [ ] **Step 4: Substituir botões de ação na tabela** (mesmo da Task 5 Step 4)
- [ ] **Step 5: Substituir modal "Marcar como Paga" pelo modal "Pagar via PIX"** (mesmo da Task 5 Step 5)
- [ ] **Step 6: Verificar compilação**

Run (dentro de `frontEnd/`): `npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 7: Commit**

```bash
git add "frontEnd/src/app/admin/eventos/[id]/despesas/page.tsx"
git commit -m "feat: replace manual payment with PIX transfer flow on event despesas page"
```

---

## Task 7: Verificação Final

- [ ] **Step 1: Compilar backend completo**

Run (dentro de `BackEnd/`): `npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 2: Compilar frontend completo**

Run (dentro de `frontEnd/`): `npx tsc --noEmit`
Expected: 0 errors

- [ ] **Step 3: Confirmar que marcar-paga foi removido do backend**

Run: `grep -rn "marcar-paga" BackEnd/src/`
Expected: sem resultados (0 ocorrências)

- [ ] **Step 4: Confirmar que os novos endpoints existem**

Run: `grep -n "app\.post" BackEnd/src/modules/admin/despesas.routes.ts`
Expected: `POST /` (criar), `POST /:id/pagar`, `POST /:id/verificar`

- [ ] **Step 5: Confirmar que o worker está registrado**

Run: `grep -n "Transfer" BackEnd/src/server.ts`
Expected: `iniciarTransferWorker` e `pararTransferWorker` presentes

---

## Notas para o Implementador

### Sobre a Autorização MercadoPago
- O endpoint `POST /v1/transaction-intents/process` requer habilitação do produto **Payouts** na conta MP
- Sem habilitação: HTTP 403 com "Client not allowed" — a rota retornará erro 502 de forma graciosa
- **Quando a autorização chegar: zero alteração de código necessária**

### Sobre Idempotência
- `externalReference` único por tentativa: `pix-desp-{despesaId}-{timestamp}`
- `X-Idempotency-Key` enviado para o MP com o mesmo valor
- A rota `/pagar` bloqueia com 400 se já existe transferência PENDENTE/PROCESSANDO/APROVADA

### Sobre o Worker
- Só processa transferências com `mpTransactionId` (geradas via API)
- Intervalos: MIN_AGE_MS = 2min (evita race com criação), BATCH_SIZE = 10
