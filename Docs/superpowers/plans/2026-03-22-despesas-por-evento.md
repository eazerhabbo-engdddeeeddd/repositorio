# Despesas por Evento + Pagamento Manual — Plano de Implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tornar despesas acessíveis dentro de cada evento (scoped) mantendo a visão global no sidebar, e trocar o pagamento automático PIX (que não funciona) por marcação manual de "pago".

**Architecture:** A página global `/admin/despesas` continua no sidebar mostrando TODAS as despesas. Uma nova página `/admin/eventos/[id]/despesas` mostra apenas despesas daquele evento, acessível via card no dashboard do evento. O backend já suporta filtro `?eventoId=` — basta usá-lo. O botão "Pagar" (API MercadoPago) é substituído por "Marcar como Paga" (registro manual direto no banco).

**Tech Stack:** Next.js 14 App Router, Fastify, Prisma, Tailwind CSS, apiFetch

---

## Mapa de Arquivos

| Ação | Arquivo | Responsabilidade |
|------|---------|-----------------|
| Modificar | `BackEnd/src/modules/admin/despesas.routes.ts` | Adicionar rota `POST /:id/marcar-paga` para pagamento manual |
| Modificar | `BackEnd/src/modules/eventos/eventos.routes.ts` | Adicionar stats de despesas no endpoint `/admin/:id/stats` |
| Criar | `frontEnd/src/app/admin/eventos/[id]/despesas/page.tsx` | Página de despesas scoped por evento |
| Modificar | `frontEnd/src/app/admin/eventos/[id]/page.tsx` | Adicionar card "Despesas" nos módulos administrativos |
| Modificar | `frontEnd/src/app/admin/despesas/page.tsx` | Trocar "Pagar" por "Marcar como Paga", remover "Verificar" |

---

### Task 1: Backend — Rota de pagamento manual

**Files:**
- Modify: `BackEnd/src/modules/admin/despesas.routes.ts:245-305`

- [ ] **Step 1: Adicionar rota `POST /:id/marcar-paga`**

Substituir a rota `/:id/pagar` (que chama MercadoPago) por uma rota que cria/atualiza a Transferencia diretamente com status APROVADA. Manter a rota antiga comentada ou removê-la por completo.

```typescript
// POST /api/admin/despesas/:id/marcar-paga — Marcar despesa como paga manualmente
app.post<{ Params: { id: string } }>(
  '/:id/marcar-paga',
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

    // Se já está marcada como paga, bloquear
    if (despesa.transferencia?.status === 'APROVADA') {
      return reply.status(400).send({ error: 'Despesa já está marcada como paga' });
    }

    // Se existe transferência anterior (FALHA/REJEITADA/etc), deletar
    if (despesa.transferencia) {
      await prisma.transferencia.delete({ where: { id: despesa.transferencia.id } });
    }

    // Criar transferência manual com status APROVADA
    const transferencia = await prisma.transferencia.create({
      data: {
        despesaId: despesa.id,
        valorCentavos: despesa.valorCentavos,
        status: 'APROVADA',
        externalReference: `manual-${crypto.randomUUID()}`,
        executadoPorId: request.usuario!.id,
        executadoEm: new Date(),
        confirmadoEm: new Date(),
        tentativas: 0,
      },
    });

    await prisma.logAuditoria.create({
      data: {
        usuarioId: request.usuario!.id,
        tipo: 'PAGAMENTO',
        entidade: 'Transferencia',
        entidadeId: transferencia.id,
        descricao: `Despesa "${despesa.descricao}" marcada como paga manualmente - R$ ${(despesa.valorCentavos / 100).toFixed(2)}`,
        dadosDepois: transferencia as any,
        ipAddress: request.ip,
        userAgent: request.headers['user-agent'],
      },
    });

    return reply.send({ transferencia });
  }
);
```

- [ ] **Step 2: Remover as rotas `/:id/pagar` e `/:id/verificar`**

Deletar completamente as rotas que chamam `pixTransferService.executarTransferenciaPix` e `pixTransferService.consultarTransferencia`. Elas serão reativadas quando um provedor de transferência PIX for escolhido.

- [ ] **Step 3: Adicionar import de crypto no topo do arquivo**

```typescript
import crypto from 'crypto';
```

Remover o import de `pixTransferService` que não será mais usado.

- [ ] **Step 4: Verificar compilação**

Run: `cd BackEnd && npx tsc --noEmit`
Expected: 0 erros

- [ ] **Step 5: Commit**

```bash
git add BackEnd/src/modules/admin/despesas.routes.ts
git commit -m "feat: replace PIX auto-transfer with manual payment marking"
```

---

### Task 2: Backend — Stats de despesas no dashboard do evento

**Files:**
- Modify: `BackEnd/src/modules/eventos/eventos.routes.ts` (rota `/admin/:id/stats`)

- [ ] **Step 1: Adicionar query de despesas no Promise.all do stats**

Dentro da rota `GET /admin/:id/stats`, adicionar uma query agregada de despesas no `Promise.all`:

```typescript
// Adicionar ao Promise.all existente:
prisma.despesa.aggregate({
  where: { eventoId: id },
  _sum: { valorCentavos: true },
  _count: true,
}),
prisma.despesa.count({
  where: {
    eventoId: id,
    transferencia: { status: 'APROVADA' },
  },
}),
```

- [ ] **Step 2: Adicionar despesas ao objeto de resposta**

Desestruturar os novos valores do Promise.all e adicionar ao retorno:

```typescript
despesas: {
  total: despesasAggregate._sum.valorCentavos ?? 0,
  quantidade: despesasAggregate._count,
  pagas: despesasPagas,
},
```

- [ ] **Step 3: Verificar compilação**

Run: `cd BackEnd && npx tsc --noEmit`
Expected: 0 erros

- [ ] **Step 4: Commit**

```bash
git add BackEnd/src/modules/eventos/eventos.routes.ts
git commit -m "feat: add despesas stats to event dashboard endpoint"
```

---

### Task 3: Frontend — Card "Despesas" no dashboard do evento

**Files:**
- Modify: `frontEnd/src/app/admin/eventos/[id]/page.tsx`

- [ ] **Step 1: Adicionar `Wallet` ao import de lucide-react**

```typescript
import { ..., Wallet } from "lucide-react";
```

- [ ] **Step 2: Atualizar interface `EventoStats` para incluir despesas**

```typescript
interface EventoStats {
  // ... campos existentes ...
  despesas: {
    total: number;
    quantidade: number;
    pagas: number;
  };
}
```

- [ ] **Step 3: Adicionar card "Despesas" ao array `navCards`**

Inserir entre "Relatórios" e "Controle de Vagas":

```typescript
{
  label: "Despesas",
  description: "Controle de gastos do evento",
  icon: Wallet,
  href: `/admin/eventos/${id}/despesas`,
  color: "text-amber-600",
},
```

- [ ] **Step 4: Verificar compilação**

Run: `cd frontEnd && npx next lint`
Expected: sem erros

- [ ] **Step 5: Commit**

```bash
git add frontEnd/src/app/admin/eventos/[id]/page.tsx
git commit -m "feat: add Despesas card to event admin dashboard"
```

---

### Task 4: Frontend — Página de despesas scoped por evento

**Files:**
- Create: `frontEnd/src/app/admin/eventos/[id]/despesas/page.tsx`

Esta página reutiliza a mesma lógica da página global (`/admin/despesas/page.tsx`) com estas diferenças:

1. **Header** com botão "Voltar" para o dashboard do evento (padrão dos outros módulos)
2. **Info card** do evento no topo (título, data, local) — mesmo padrão de faturamento
3. **Filtro `eventoId` fixo** — todas as chamadas à API passam `?eventoId={id}`
4. **Form "Nova Despesa"** sem campo de seleção de evento (preenche automaticamente o eventoId)
5. **Botão "Marcar como Paga"** em vez de "Pagar" (chama `POST /:id/marcar-paga`)
6. **Sem botão "Verificar"** (sem API externa)
7. **Link "Fornecedores"** mantido (vai para `/admin/despesas/fornecedores` — é global)
8. **KPIs**: Total, Pagas, Pendentes (mesmos 3 cards) — dados do filtro por evento

- [ ] **Step 1: Criar o arquivo da página**

Copiar a estrutura da página global, adaptar para receber `useParams().id` como eventoId fixo. O código completo está abaixo nas diferenças-chave:

**Header com voltar:**
```tsx
<Link href={`/admin/eventos/${id}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900 transition-colors">
  <ArrowLeft className="w-4 h-4" />
  Voltar para Evento
</Link>
```

**Fetch com eventoId:**
```tsx
const params = new URLSearchParams();
params.set("eventoId", id);
if (filtroCategoria) params.set("categoria", filtroCategoria);
const res = await apiFetch(`/admin/despesas?${params.toString()}`);
```

**Form sem campo evento:**
O campo `<select>` de evento é removido. No `handleCriarDespesa`, o `eventoId` é sempre o `id` da URL:
```tsx
body: JSON.stringify({
  descricao: formDescricao.trim(),
  valorCentavos: Math.round(valorNum * 100),
  fornecedorId: formFornecedorId,
  eventoId: id,  // fixo
  categoria: formCategoria,
  observacoes: formObservacoes.trim() || undefined,
}),
```

**Botão "Marcar como Paga" em vez de "Pagar":**
```tsx
{podePagar && (
  <button
    onClick={() => { setModalPagar(d); setErroPagar(null); }}
    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors cursor-pointer"
  >
    <CheckCircle className="w-3 h-3" />
    Marcar Paga
  </button>
)}
```

**Modal "Marcar como Paga" (substituindo modal de pagamento PIX):**
```tsx
// Header do modal
<div className="bg-emerald-600 px-6 py-5 flex items-start gap-4">
  <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center shrink-0">
    <CheckCircle className="w-5 h-5 text-white" />
  </div>
  <div className="flex-1">
    <h3 className="text-lg font-bold text-white">Confirmar Pagamento</h3>
    <p className="text-emerald-50 text-sm mt-0.5">Marcar esta despesa como paga manualmente.</p>
  </div>
</div>

// Botão de confirmação chama POST /admin/despesas/{id}/marcar-paga
async function handleMarcarPaga() {
  if (!modalPagar) return;
  setPagando(true);
  setErroPagar(null);
  try {
    const res = await apiFetch(`/admin/despesas/${modalPagar.id}/marcar-paga`, { method: "POST" });
    const data = await res.json();
    if (!res.ok) {
      setErroPagar(data.error || "Erro ao marcar como paga.");
      return;
    }
    setModalPagar(null);
    await fetchDespesas();
  } finally {
    setPagando(false);
  }
}
```

**Sem botão "Verificar"** — remover completamente a lógica de `handleVerificarStatus` e `verificandoId`.

- [ ] **Step 2: Verificar compilação**

Run: `cd frontEnd && npx tsc --noEmit`
Expected: 0 erros

- [ ] **Step 3: Commit**

```bash
git add frontEnd/src/app/admin/eventos/[id]/despesas/page.tsx
git commit -m "feat: add event-scoped expenses page"
```

---

### Task 5: Frontend — Atualizar página global de despesas

**Files:**
- Modify: `frontEnd/src/app/admin/despesas/page.tsx`

Mesmas mudanças de UX da página por evento, aplicadas à visão global:

- [ ] **Step 1: Trocar botão "Pagar" por "Marcar Paga"**

Substituir o botão laranja com ícone `Send` por botão emerald com ícone `CheckCircle`:

```tsx
{podePagar && (
  <button
    onClick={() => { setModalPagar(d); setErroPagar(null); }}
    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors cursor-pointer"
  >
    <CheckCircle className="w-3 h-3" />
    Marcar Paga
  </button>
)}
```

- [ ] **Step 2: Remover botão "Verificar" e estados relacionados**

Remover:
- Estado `verificandoId` e `setVerificandoId`
- Função `handleVerificarStatus`
- Botão "Verificar" na tabela
- Condição `podeVerificar`

- [ ] **Step 3: Atualizar modal de pagamento**

Trocar o modal laranja "Confirmar Pagamento PIX" pelo modal emerald "Confirmar Pagamento" manual:
- Header: `bg-emerald-600` em vez de `bg-[#ed7424]`
- Texto: "Marcar esta despesa como paga manualmente" em vez de "Esta ação irá transferir o valor via PIX"
- Ícone: `CheckCircle` em vez de `Send`
- Chamada: `POST /admin/despesas/${id}/marcar-paga` em vez de `POST /admin/despesas/${id}/pagar`

- [ ] **Step 4: Remover imports não usados**

Remover `Send` e `RefreshCw` dos imports de lucide-react (se não forem usados em outro lugar). Manter `CheckCircle`.

- [ ] **Step 5: Atualizar subtítulo da página**

```tsx
<p className="text-slate-500 mt-1">Gerencie despesas e fornecedores.</p>
```

Em vez de "Gerencie despesas e pague fornecedores via PIX."

- [ ] **Step 6: Verificar compilação**

Run: `cd frontEnd && npx tsc --noEmit`
Expected: 0 erros

- [ ] **Step 7: Commit**

```bash
git add frontEnd/src/app/admin/despesas/page.tsx
git commit -m "feat: replace PIX payment with manual payment marking on global expenses page"
```

---

### Task 6: Cleanup — Remover worker e service PIX não utilizados

**Files:**
- Modify: `BackEnd/src/server.ts` — remover `iniciarTransferWorker` e `pararTransferWorker`
- Delete: `BackEnd/src/workers/transfer-status.worker.ts`
- Delete: `BackEnd/src/services/pix-transfer.service.ts`

- [ ] **Step 1: Remover import e chamadas do worker em `server.ts`**

Remover:
```typescript
import { iniciarTransferWorker, pararTransferWorker } from './workers/transfer-status.worker.js';
// ...
iniciarTransferWorker(60_000);
// nos handlers SIGINT/SIGTERM:
pararTransferWorker();
```

- [ ] **Step 2: Deletar os arquivos**

```bash
rm BackEnd/src/workers/transfer-status.worker.ts
rm BackEnd/src/services/pix-transfer.service.ts
```

- [ ] **Step 3: Verificar compilação**

Run: `cd BackEnd && npx tsc --noEmit`
Expected: 0 erros

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "chore: remove unused PIX transfer service and worker"
```

---

### Task 7: Teste manual end-to-end

- [ ] **Step 1: Reiniciar backend** — `cd BackEnd && npm run dev`
- [ ] **Step 2: Acessar `/admin/despesas`** — verificar que lista todas as despesas, botão "Marcar Paga" aparece
- [ ] **Step 3: Clicar "Marcar Paga"** — confirmar modal emerald, clicar confirmar, status muda para "Paga"
- [ ] **Step 4: Acessar dashboard de um evento** — verificar card "Despesas" nos módulos administrativos
- [ ] **Step 5: Clicar no card "Despesas"** — verificar que abre página scoped com despesas do evento
- [ ] **Step 6: Criar despesa na página do evento** — verificar que não tem campo de seleção de evento
- [ ] **Step 7: Voltar à página global** — verificar que a despesa criada aparece com o nome do evento
- [ ] **Step 8: Compilação final**
  - Run: `cd BackEnd && npx tsc --noEmit` → 0 erros
  - Run: `cd frontEnd && npx tsc --noEmit` → 0 erros
