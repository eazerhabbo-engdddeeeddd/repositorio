# Prestação de Contas — Backend Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create `GET /api/eventos/:id/prestacao-de-contas` — a single endpoint that returns all confirmed inscriptions, revenue summary, and kit item counts for a given event.

**Architecture:** One new Fastify route file (`prestacao-de-contas.routes.ts`) registered under the existing `/api/eventos` prefix in `app.ts`. All Prisma queries run in two round-trips (evento lookup + inscricoes + itensKit). No new schema changes needed — all data is already in existing tables.

**Tech Stack:** Fastify, Prisma (PostgreSQL), TypeScript, existing `adminMiddleware`

---

## File Map

| File | Action | Purpose |
|---|---|---|
| `BackEnd/src/modules/eventos/prestacao-de-contas.routes.ts` | **Create** | Route handler with all query logic |
| `BackEnd/src/app.ts` | **Modify** (lines 41-42 import block + line 151 register block) | Register new route |

---

### Task 1: Create the route file

**Files:**
- Create: `BackEnd/src/modules/eventos/prestacao-de-contas.routes.ts`

- [ ] **Step 1: Create the file with the complete implementation**

```typescript
import { FastifyInstance } from 'fastify';
import { prisma } from '../../config/database.js';
import { adminMiddleware } from '../../middlewares/auth.middleware.js';

function maskCpf(cpf: string): string {
  const digits = cpf.replace(/\D/g, '');
  if (digits.length !== 11) return cpf;
  return `***.***.***-${digits.slice(9)}`;
}

export async function prestacaoDeContasRoutes(app: FastifyInstance) {
  app.get(
    '/:id/prestacao-de-contas',
    { preHandler: adminMiddleware },
    async (request, reply) => {
      const { id } = request.params as { id: string };

      const evento = await prisma.evento.findUnique({
        where: { id },
        select: {
          id: true,
          titulo: true,
          dataEvento: true,
          cidade: true,
          estado: true,
        },
      });

      if (!evento) {
        return reply.status(404).send({ error: 'Evento não encontrado', statusCode: 404 });
      }

      const [inscricoes, itensKitRaw] = await Promise.all([
        prisma.inscricao.findMany({
          where: { eventoId: id, status: 'CONFIRMADA' },
          orderBy: [{ numero: 'asc' }],
          select: {
            id: true,
            numero: true,
            nomeAtleta: true,
            cpf: true,
            colaboradorPdvId: true,
            valorFinal: true,
            confirmadaEm: true,
            categoria: { select: { nome: true } },
            pagamentos: {
              where: { status: 'APROVADO' },
              select: { metodoPagamento: true, valorLiquido: true },
            },
          },
        }),
        prisma.itemKit.findMany({
          where: { kit: { eventoId: id } },
          select: {
            id: true,
            nome: true,
            isOpcional: true,
            preco: true,
            ordem: true,
            inscricoes: {
              where: { inscricao: { eventoId: id, status: 'CONFIRMADA' } },
              select: { id: true },
            },
          },
          orderBy: [{ isOpcional: 'asc' }, { ordem: 'asc' }],
        }),
      ]);

      // Kit items — only those with at least one confirmed selection
      const itensKit = itensKitRaw
        .filter((item) => item.inscricoes.length > 0)
        .map((item) => ({
          nome: item.nome,
          isOpcional: item.isOpcional,
          preco: item.preco ?? null,
          quantidade: item.inscricoes.length,
          receitaTotal: item.preco ? item.preco * item.inscricoes.length : 0,
        }));

      // Revenue summary
      const totalInscritos = inscricoes.length;
      const totalFaturadoBruto = inscricoes
        .filter((i) => i.valorFinal > 0)
        .reduce((sum, i) => sum + i.valorFinal, 0);
      const totalFaturadoLiquido = inscricoes
        .flatMap((i) => i.pagamentos)
        .reduce((sum, p) => sum + p.valorLiquido, 0);
      const totalTaxaGateway = totalFaturadoBruto - totalFaturadoLiquido;

      // Inscritos list — CPF masked for LGPD compliance
      const inscritos = inscricoes.map((i) => ({
        numero: i.numero ?? null,
        nomeAtleta: i.nomeAtleta,
        cpf: maskCpf(i.cpf),
        categoriaNome: i.categoria.nome,
        valorFinal: i.valorFinal,
        metodoPagamento: i.pagamentos[0]?.metodoPagamento ?? null,
        confirmadaEm: i.confirmadaEm?.toISOString() ?? null,
        isPdv: i.colaboradorPdvId !== null,
      }));

      return reply.send({
        evento: {
          id: evento.id,
          titulo: evento.titulo,
          dataEvento: evento.dataEvento?.toISOString() ?? null,
          cidade: evento.cidade,
          estado: evento.estado,
        },
        geradoEm: new Date().toISOString(),
        resumo: {
          totalInscritos,
          totalFaturadoBruto,
          totalFaturadoLiquido,
          totalTaxaGateway,
        },
        itensKit,
        inscritos,
      });
    },
  );
}
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
cd BackEnd && npx tsc --noEmit 2>&1 | head -20
```

Expected: no output (zero errors).

- [ ] **Step 3: Commit**

```bash
git add BackEnd/src/modules/eventos/prestacao-de-contas.routes.ts
git commit -m "feat: add prestacao-de-contas route for event accountability report"
```

---

### Task 2: Register the route in app.ts

**Files:**
- Modify: `BackEnd/src/app.ts`

- [ ] **Step 1: Add the import**

In `BackEnd/src/app.ts`, find the existing import block (around line 41):
```typescript
import { pedidosRoutes } from './modules/pedidos/pedidos.routes.js';
```

Add immediately after it:
```typescript
import { prestacaoDeContasRoutes } from './modules/eventos/prestacao-de-contas.routes.js';
```

- [ ] **Step 2: Register the route**

In `BackEnd/src/app.ts`, find (around line 151):
```typescript
app.register(pedidosRoutes, { prefix: '/api/pedidos' });
```

Add immediately after it:
```typescript
app.register(prestacaoDeContasRoutes, { prefix: '/api/eventos' });
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
cd BackEnd && npx tsc --noEmit 2>&1 | head -20
```

Expected: no output (zero errors).

- [ ] **Step 4: Commit**

```bash
git add BackEnd/src/app.ts
git commit -m "feat: register prestacaoDeContasRoutes in app.ts"
```

---

## Manual Test

After both tasks are done, test with curl (replace `<TOKEN>` and `<EVENT_ID>`):

```bash
curl -s -H "Authorization: Bearer <TOKEN>" \
  http://localhost:3001/api/eventos/<EVENT_ID>/prestacao-de-contas \
  | jq '{evento: .evento.titulo, totalInscritos: .resumo.totalInscritos, inscritos: (.inscritos | length)}'
```

Expected response shape:
```json
{
  "evento": "Nome do Evento",
  "totalInscritos": 42,
  "inscritos": 42
}
```

Also test 404:
```bash
curl -s -H "Authorization: Bearer <TOKEN>" \
  http://localhost:3001/api/eventos/id-que-nao-existe/prestacao-de-contas
```
Expected: `{"error":"Evento não encontrado","statusCode":404}`
