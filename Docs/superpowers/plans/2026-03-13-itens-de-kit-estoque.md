# Itens de Kit — Controle de Estoque — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Criar a página `/admin/eventos/[id]/itens-de-kit` para visualizar e editar o estoque de todos os kits de um evento, com contagens de vendas ao lado de cada campo editável.

**Architecture:** 3 novos endpoints no backend (GET estoque, PATCH item, PATCH kit.quantidade) + 1 nova página React com tabs por kit, gráfico CSS, lista editável com 3 modos de save (auto/item/global).

**Tech Stack:** Fastify + Prisma (backend), Next.js 14 App Router + Tailwind CSS (frontend), `apiFetch` de `@/lib/api` para chamadas autenticadas, toast inline via `useState` (padrão do projeto).

**Spec:** `docs/superpowers/specs/2026-03-13-itens-de-kit-estoque-design.md`

---

## Chunk 1: Backend — 3 endpoints novos

### Arquivos modificados
- Modify: `BackEnd/src/modules/kits/kits.routes.ts` — adicionar 3 endpoints antes do fechamento `}` da função `kitsRoutes` (linha 616)

---

### Task 1: GET /api/kits/evento/:eventoId/estoque

- [ ] **Step 1: Adicionar endpoint GET estoque em `kits.routes.ts` antes do fechamento `}`**

Inserir antes da linha `}` final (linha 616):

```typescript
  // GET /api/kits/evento/:eventoId/estoque - Controle de estoque por evento (admin)
  app.get<{ Params: { eventoId: string } }>(
    '/evento/:eventoId/estoque',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      try {
        const { eventoId } = request.params;

        const kitsRaw = await prisma.kit.findMany({
          where: { eventoId, ativo: true },
          include: {
            itens: {
              include: {
                tamanhos: { orderBy: { ordem: 'asc' } },
              },
              orderBy: { ordem: 'asc' },
            },
          },
          orderBy: { ordem: 'asc' },
        });

        if (kitsRaw.length === 0) {
          return reply.send({ kits: [] });
        }

        // Contagem de inscrições confirmadas por kit
        const kitIds = kitsRaw.map((k) => k.id);
        const inscricoesPorKit = await prisma.inscricao.groupBy({
          by: ['kitId'],
          where: { kitId: { in: kitIds }, status: 'CONFIRMADA' },
          _count: { id: true },
        });

        // Contagem de InscricaoItemKit por item
        const itemIds = kitsRaw.flatMap((k) => k.itens.map((i) => i.id));
        const vendidosPorItem = await prisma.inscricaoItemKit.groupBy({
          by: ['itemKitId'],
          where: { itemKitId: { in: itemIds } },
          _count: { id: true },
        });

        // Contagem de InscricaoItemKit por item + tamanho
        const vendidosPorTamanho = await prisma.inscricaoItemKit.groupBy({
          by: ['itemKitId', 'tamanho'],
          where: { itemKitId: { in: itemIds }, tamanho: { not: null } },
          _count: { id: true },
        });

        const kits = kitsRaw.map((kit) => {
          const kitVendas = inscricoesPorKit.find((g) => g.kitId === kit.id);
          return {
            id: kit.id,
            nome: kit.nome,
            quantidade: kit.quantidade,
            quantidadeVendida: kitVendas?._count.id ?? 0,
            itens: kit.itens.map((item) => {
              const itemVendas = vendidosPorItem.find((g) => g.itemKitId === item.id);
              const quantidadeVendida = itemVendas?._count.id ?? 0;
              return {
                id: item.id,
                nome: item.nome,
                descricao: item.descricao,
                isOpcional: item.isOpcional,
                preco: item.preco,
                quantidade: item.quantidade,
                quantidadeExtra: item.quantidadeExtra,
                quantidadeVendida,
                valorArrecadado: item.preco ? quantidadeVendida * item.preco : 0,
                temTamanhos: item.temTamanhos,
                tamanhos: item.tamanhos.map((t) => {
                  const tVendas = vendidosPorTamanho.find(
                    (g) => g.itemKitId === item.id && g.tamanho === t.nome,
                  );
                  return {
                    id: t.id,
                    nome: t.nome,
                    ordem: t.ordem,
                    quantidade: t.quantidade,
                    quantidadeVendida: tVendas?._count.id ?? 0,
                  };
                }),
              };
            }),
          };
        });

        return reply.send({ kits });
      } catch (error) {
        console.error('Erro ao buscar estoque:', error);
        return reply.status(500).send({ error: 'Erro interno do servidor' });
      }
    },
  );
```

- [ ] **Step 2: Verificar manualmente no terminal**

```bash
curl -s -b "cp_access=<token>" http://localhost:3001/api/kits/evento/<eventoId>/estoque | jq .
```
Esperado: `{ kits: [...] }` com campos `quantidadeVendida` em cada nível.

---

### Task 2: PATCH /api/kits/item/:itemId/estoque

- [ ] **Step 3: Adicionar endpoint PATCH item estoque (após o GET estoque acima)**

```typescript
  // PATCH /api/kits/item/:itemId/estoque - Atualizar estoque de um item (admin)
  app.patch<{ Params: { itemId: string } }>(
    '/item/:itemId/estoque',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      try {
        const { itemId } = request.params;
        const body = z.object({
          quantidade: z.number().int().min(0).nullable().optional(),
          quantidadeExtra: z.number().int().min(0).optional(),
          tamanhos: z.array(z.object({
            id: z.string(),
            quantidade: z.number().int().min(0),
          })).optional().default([]),
        }).parse(request.body);

        const item = await prisma.itemKit.findUnique({
          where: { id: itemId },
          select: { id: true, kit: { select: { eventoId: true } } },
        });
        if (!item) {
          return reply.status(404).send({ error: 'Item não encontrado' });
        }

        await prisma.$transaction(async (tx) => {
          await tx.itemKit.update({
            where: { id: itemId },
            data: {
              ...(body.quantidade !== undefined && { quantidade: body.quantidade }),
              ...(body.quantidadeExtra !== undefined && { quantidadeExtra: body.quantidadeExtra }),
            },
          });
          for (const t of body.tamanhos) {
            await tx.tamanhoItem.upsert({
              where: { id: t.id },
              update: { quantidade: t.quantidade },
              create: { id: t.id, itemKitId: itemId, nome: '', ordem: 0, quantidade: t.quantidade },
            });
          }
        });

        invalidarCacheRelatorio(item.kit.eventoId);
        return reply.send({ ok: true });
      } catch (error) {
        if (error instanceof z.ZodError) {
          return reply.status(400).send({ error: 'Dados inválidos', details: error.errors });
        }
        console.error('Erro ao atualizar estoque do item:', error);
        return reply.status(500).send({ error: 'Erro interno do servidor' });
      }
    },
  );
```

- [ ] **Step 4: Verificar PATCH item**

```bash
curl -s -X PATCH -H "Content-Type: application/json" \
  -b "cp_access=<token>" \
  -d '{"quantidade":500,"quantidadeExtra":10,"tamanhos":[]}' \
  http://localhost:3001/api/kits/item/<itemId>/estoque
```
Esperado: `{ "ok": true }`

---

### Task 3: PATCH /api/kits/:kitId/quantidade

- [ ] **Step 5: Adicionar endpoint PATCH kit quantidade (após PATCH item)**

```typescript
  // PATCH /api/kits/:id/quantidade - Atualizar limite de kits (admin)
  app.patch<{ Params: { id: string } }>(
    '/:id/quantidade',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      try {
        const { id } = request.params;
        const { quantidade } = z.object({
          quantidade: z.number().int().positive().nullable(),
        }).parse(request.body);

        const kit = await prisma.kit.findUnique({
          where: { id },
          select: { id: true, eventoId: true },
        });
        if (!kit) {
          return reply.status(404).send({ error: 'Kit não encontrado' });
        }

        await prisma.kit.update({
          where: { id },
          data: { quantidade },
        });

        invalidarCacheRelatorio(kit.eventoId);
        return reply.send({ ok: true });
      } catch (error) {
        if (error instanceof z.ZodError) {
          return reply.status(400).send({ error: 'Dados inválidos' });
        }
        console.error('Erro ao atualizar quantidade do kit:', error);
        return reply.status(500).send({ error: 'Erro interno do servidor' });
      }
    },
  );
```

- [ ] **Step 6: Verificar PATCH kit**

```bash
curl -s -X PATCH -H "Content-Type: application/json" \
  -b "cp_access=<token>" \
  -d '{"quantidade":1200}' \
  http://localhost:3001/api/kits/<kitId>/quantidade
```
Esperado: `{ "ok": true }`

---

## Chunk 2: Frontend — Página e card

### Arquivos
- Modify: `frontEnd/src/app/admin/eventos/[id]/page.tsx` — habilitar card "Itens de Kit"
- Create: `frontEnd/src/app/admin/eventos/[id]/itens-de-kit/page.tsx` — nova página

---

### Task 4: Habilitar card no dashboard do evento

- [ ] **Step 7: Editar `frontEnd/src/app/admin/eventos/[id]/page.tsx`**

Localizar o bloco do card "Itens de Kit" (em torno da linha 181):
```typescript
    {
      label: "Itens de Kit",
      description: "Detalhamento de camisetas, copos, etc",
      icon: Shirt,
      disabled: true,
      color: "text-slate-400",
    },
```

Substituir por:
```typescript
    {
      label: "Itens de Kit",
      description: "Estoque e distribuição por tamanho",
      icon: Shirt,
      href: `/admin/eventos/${id}/itens-de-kit`,
      color: "text-orange-500",
    },
```

---

### Task 5: Criar a página de controle de estoque

- [ ] **Step 8: Criar `frontEnd/src/app/admin/eventos/[id]/itens-de-kit/page.tsx`**

Criar o arquivo com o seguinte conteúdo completo:

```tsx
'use client';

import { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, Save, Loader2, Package, AlertCircle, Check } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { apiFetch } from '@/lib/api';

// ── Tipos ──────────────────────────────────────────────────────────────────

interface TamanhoEstoque {
  id: string;
  nome: string;
  ordem: number;
  quantidade: number;
  quantidadeVendida: number;
}

interface ItemEstoque {
  id: string;
  nome: string;
  descricao: string | null;
  isOpcional: boolean;
  preco: number | null;
  quantidade: number | null;
  quantidadeExtra: number;
  quantidadeVendida: number;
  valorArrecadado: number;
  temTamanhos: boolean;
  tamanhos: TamanhoEstoque[];
}

interface KitEstoque {
  id: string;
  nome: string;
  quantidade: number | null;
  quantidadeVendida: number;
  itens: ItemEstoque[];
}

interface ItemEdit {
  quantidade: number | null;
  quantidadeExtra: number;
  tamanhos: { id: string; quantidade: number }[];
}

// ── Helpers ────────────────────────────────────────────────────────────────

function formatCurrency(centavos: number) {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function itemToEdit(item: ItemEstoque): ItemEdit {
  return {
    quantidade: item.quantidade,
    quantidadeExtra: item.quantidadeExtra,
    tamanhos: item.tamanhos.map((t) => ({ id: t.id, quantidade: t.quantidade })),
  };
}

// ── Componente ─────────────────────────────────────────────────────────────

export default function ItensDeKitPage() {
  const params = useParams();
  const eventoId = params.id as string;

  const [kits, setKits] = useState<KitEstoque[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [tabAtiva, setTabAtiva] = useState<string>('');
  const [eventoNome, setEventoNome] = useState('');

  // Edições locais
  const [edits, setEdits] = useState<Record<string, ItemEdit>>({});
  const [kitEdits, setKitEdits] = useState<Record<string, number | null>>({});
  const [dirty, setDirty] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState<Set<string>>(new Set());
  const [savingKits, setSavingKits] = useState<Set<string>>(new Set());
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [savedItems, setSavedItems] = useState<Set<string>>(new Set());
  const [toastMsg, setToastMsg] = useState('');

  // ── Fetch ────────────────────────────────────────────────────────────────

  const carregarDados = useCallback(async () => {
    setLoading(true);
    setErro(null);
    try {
      const [estoqueData, eventoData] = await Promise.all([
        apiFetch(`/kits/evento/${eventoId}/estoque`),
        apiFetch(`/eventos/${eventoId}`),
      ]);
      setKits(estoqueData.kits ?? []);
      setEventoNome(eventoData.evento?.titulo ?? '');
      if (estoqueData.kits?.length > 0) {
        setTabAtiva(estoqueData.kits[0].id);
      }
    } catch {
      setErro('Erro ao carregar dados de estoque.');
    } finally {
      setLoading(false);
    }
  }, [eventoId]);

  useEffect(() => { carregarDados(); }, [carregarDados]);

  // ── Helpers de edição ────────────────────────────────────────────────────

  function getEdit(item: ItemEstoque): ItemEdit {
    return edits[item.id] ?? itemToEdit(item);
  }

  function updateItemField(itemId: string, item: ItemEstoque, field: keyof Omit<ItemEdit, 'tamanhos'>, value: number | null) {
    setEdits((prev) => ({
      ...prev,
      [itemId]: { ...(prev[itemId] ?? itemToEdit(item)), [field]: value },
    }));
    setDirty((prev) => new Set([...prev, itemId]));
    setFieldErrors((prev) => { const n = { ...prev }; delete n[itemId]; return n; });
  }

  function updateTamanhoQtd(itemId: string, item: ItemEstoque, tamanhoId: string, value: number) {
    const edit = getEdit(item);
    const tamanhos = edit.tamanhos.map((t) =>
      t.id === tamanhoId ? { ...t, quantidade: Math.max(0, value) } : t,
    );
    setEdits((prev) => ({ ...prev, [itemId]: { ...edit, tamanhos } }));
    setDirty((prev) => new Set([...prev, itemId]));
    setFieldErrors((prev) => { const n = { ...prev }; delete n[itemId]; return n; });
  }

  // ── Save logic ───────────────────────────────────────────────────────────

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3000);
  };

  const markSaved = (itemId: string) => {
    setSavedItems((prev) => new Set([...prev, itemId]));
    setTimeout(() => setSavedItems((prev) => { const n = new Set(prev); n.delete(itemId); return n; }), 2000);
  };

  const saveItem = useCallback(async (item: ItemEstoque, showItemToast = true) => {
    const edit = edits[item.id] ?? itemToEdit(item);
    setSaving((prev) => new Set([...prev, item.id]));
    const prevEdit = itemToEdit(item); // para reverter em caso de erro
    try {
      await apiFetch(`/kits/item/${item.id}/estoque`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(edit),
      });
      // Atualizar estado servidor
      setKits((prev) => prev.map((kit) => ({
        ...kit,
        itens: kit.itens.map((i) => {
          if (i.id !== item.id) return i;
          return {
            ...i,
            quantidade: edit.quantidade,
            quantidadeExtra: edit.quantidadeExtra,
            tamanhos: i.tamanhos.map((t) => {
              const te = edit.tamanhos.find((x) => x.id === t.id);
              return te ? { ...t, quantidade: te.quantidade } : t;
            }),
          };
        }),
      })));
      setDirty((prev) => { const n = new Set(prev); n.delete(item.id); return n; });
      setFieldErrors((prev) => { const n = { ...prev }; delete n[item.id]; return n; });
      if (showItemToast) markSaved(item.id);
    } catch {
      // Reverter edição para o último valor salvo
      setEdits((prev) => ({ ...prev, [item.id]: prevEdit }));
      setFieldErrors((prev) => ({ ...prev, [item.id]: 'Erro ao salvar. Tente novamente.' }));
    } finally {
      setSaving((prev) => { const n = new Set(prev); n.delete(item.id); return n; });
    }
  }, [edits]);

  const saveAll = async () => {
    const kit = kits.find((k) => k.id === tabAtiva);
    if (!kit) return;
    const dirtyItems = kit.itens.filter((i) => dirty.has(i.id));
    if (dirtyItems.length === 0) return;
    await Promise.all(dirtyItems.map((i) => saveItem(i, false)));
    showToast('Estoque atualizado com sucesso!');
  };

  const saveKitQuantidade = async (kit: KitEstoque) => {
    const novaQtd = kitEdits[kit.id] !== undefined ? kitEdits[kit.id] : kit.quantidade;
    setSavingKits((prev) => new Set([...prev, kit.id]));
    try {
      await apiFetch(`/kits/${kit.id}/quantidade`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ quantidade: novaQtd }),
      });
      setKits((prev) => prev.map((k) => k.id === kit.id ? { ...k, quantidade: novaQtd ?? null } : k));
      setKitEdits((prev) => { const n = { ...prev }; delete n[kit.id]; return n; });
      showToast('Limite do kit atualizado!');
    } catch {
      alert('Erro ao salvar limite do kit. Tente novamente.');
    } finally {
      setSavingKits((prev) => { const n = new Set(prev); n.delete(kit.id); return n; });
    }
  };

  // ── Render ───────────────────────────────────────────────────────────────

  const kitAtivo = kits.find((k) => k.id === tabAtiva);
  const dirtyNoTab = kitAtivo ? kitAtivo.itens.filter((i) => dirty.has(i.id)).length : 0;

  const inputClass = "px-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424] transition-all w-24";
  const labelClass = "text-xs font-semibold text-slate-500 uppercase tracking-wide";

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#ed7424] animate-spin" />
      </div>
    );
  }

  if (erro) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-4">
        <AlertCircle className="w-10 h-10 text-red-400" />
        <p className="text-slate-600 font-medium">{erro}</p>
        <button onClick={carregarDados} className="px-4 py-2 bg-[#ed7424] text-white rounded-xl text-sm font-semibold">
          Tentar novamente
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">

        {/* Header */}
        <div>
          <Link
            href={`/admin/eventos/${eventoId}`}
            className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 transition-colors mb-3"
          >
            <ArrowLeft className="w-4 h-4" />
            {eventoNome || 'Voltar ao evento'}
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">Itens de Kit</h1>
          {eventoNome && <p className="text-sm text-slate-500 mt-0.5">{eventoNome}</p>}
        </div>

        {/* Sem kits */}
        {kits.length === 0 && (
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-12 flex flex-col items-center gap-4">
            <Package className="w-12 h-12 text-slate-300" />
            <p className="text-slate-500 font-medium">Nenhum kit configurado para este evento.</p>
            <Link
              href={`/admin/eventos/${eventoId}/editar`}
              className="text-sm font-semibold text-[#ed7424] hover:underline"
            >
              Configurar kits
            </Link>
          </div>
        )}

        {kits.length > 0 && (
          <>
            {/* Tabs por kit */}
            {kits.length > 1 && (
              <div className="flex gap-2 flex-wrap">
                {kits.map((kit) => (
                  <button
                    key={kit.id}
                    onClick={() => setTabAtiva(kit.id)}
                    className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
                      tabAtiva === kit.id
                        ? 'bg-[#ed7424] text-white shadow-sm'
                        : 'bg-white border border-slate-200 text-slate-600 hover:border-[#ed7424]/50'
                    }`}
                  >
                    {kit.nome}
                  </button>
                ))}
              </div>
            )}

            {kitAtivo && (
              <div className="space-y-4">

                {/* Resumo + Limite do kit */}
                <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
                  <div className="flex flex-wrap items-center gap-4 mb-4">
                    <div className="px-3 py-2 bg-slate-50 rounded-xl text-center">
                      <p className="text-xs text-slate-500 font-medium">Itens</p>
                      <p className="text-lg font-bold text-slate-800">{kitAtivo.itens.length}</p>
                    </div>
                    <div className="px-3 py-2 bg-emerald-50 rounded-xl text-center">
                      <p className="text-xs text-emerald-600 font-medium">Kits vendidos</p>
                      <p className="text-lg font-bold text-emerald-700">{kitAtivo.quantidadeVendida}</p>
                    </div>
                    {kitAtivo.itens.some((i) => i.preco) && (
                      <div className="px-3 py-2 bg-orange-50 rounded-xl text-center">
                        <p className="text-xs text-orange-600 font-medium">Arrecadado (itens pagos)</p>
                        <p className="text-lg font-bold text-orange-700">
                          {formatCurrency(kitAtivo.itens.reduce((s, i) => s + i.valorArrecadado, 0))}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Limite editável */}
                  <div className="flex items-center gap-3 pt-4 border-t border-slate-100">
                    <span className={labelClass}>Limite do kit</span>
                    <input
                      type="number"
                      min={1}
                      value={kitEdits[kitAtivo.id] !== undefined ? (kitEdits[kitAtivo.id] ?? '') : (kitAtivo.quantidade ?? '')}
                      placeholder="Sem limite"
                      onChange={(e) => setKitEdits((prev) => ({
                        ...prev,
                        [kitAtivo.id]: e.target.value ? parseInt(e.target.value) : null,
                      }))}
                      className={inputClass}
                    />
                    <span className="text-xs text-slate-400">Vendidos: <strong className="text-slate-700">{kitAtivo.quantidadeVendida}</strong></span>
                    <button
                      onClick={() => saveKitQuantidade(kitAtivo)}
                      disabled={savingKits.has(kitAtivo.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-50"
                    >
                      {savingKits.has(kitAtivo.id) ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                      Salvar
                    </button>
                  </div>
                </div>

                {/* Gráfico — itens mais vendidos */}
                {kitAtivo.itens.some((i) => i.quantidadeVendida > 0) && (
                  <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
                    <p className="text-xs font-bold text-slate-600 uppercase tracking-wider mb-4">Itens Mais Vendidos</p>
                    <div className="space-y-3">
                      {[...kitAtivo.itens]
                        .filter((i) => i.quantidadeVendida > 0)
                        .sort((a, b) => b.quantidadeVendida - a.quantidadeVendida)
                        .map((item) => {
                          const max = Math.max(...kitAtivo.itens.map((i) => i.quantidadeVendida));
                          const pct = max > 0 ? (item.quantidadeVendida / max) * 100 : 0;
                          return (
                            <div key={item.id} className="flex items-center gap-3">
                              <span className="text-sm text-slate-700 w-32 shrink-0 truncate">{item.nome}</span>
                              <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-[#ed7424] rounded-full transition-all"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="text-sm font-bold text-slate-700 w-10 text-right shrink-0">
                                {item.quantidadeVendida}
                              </span>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                )}

                {/* Lista de itens */}
                <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                    <p className="text-xs font-bold text-slate-600 uppercase tracking-wider">Estoque dos Itens</p>
                    <button
                      onClick={saveAll}
                      disabled={dirtyNoTab === 0}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#ed7424] hover:bg-[#de5a1a] disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold rounded-lg transition-colors"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Salvar tudo {dirtyNoTab > 0 && `(${dirtyNoTab})`}
                    </button>
                  </div>

                  <div className="divide-y divide-slate-50">
                    {kitAtivo.itens.map((item) => {
                      const edit = getEdit(item);
                      const isSaving = saving.has(item.id);
                      const hasError = !!fieldErrors[item.id];
                      const wasSaved = savedItems.has(item.id);
                      const isDirty = dirty.has(item.id);

                      return (
                        <div key={item.id} className="p-5 space-y-4">
                          {/* Item header */}
                          <div className="flex items-center justify-between gap-3 flex-wrap">
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-slate-800">{item.nome}</span>
                              {item.preco !== null && item.preco > 0 && (
                                <span className="px-2 py-0.5 bg-orange-50 border border-orange-100 text-orange-600 rounded-full text-xs font-semibold">
                                  Pago {formatCurrency(item.preco)}
                                </span>
                              )}
                              {item.isOpcional && (
                                <span className="px-2 py-0.5 bg-blue-50 border border-blue-100 text-blue-600 rounded-full text-xs font-semibold">
                                  Opcional
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-2">
                              {hasError && (
                                <span className="text-xs text-red-500 flex items-center gap-1">
                                  <AlertCircle className="w-3.5 h-3.5" />
                                  {fieldErrors[item.id]}
                                </span>
                              )}
                              {wasSaved && (
                                <span className="text-xs text-emerald-600 flex items-center gap-1">
                                  <Check className="w-3.5 h-3.5" />
                                  Salvo
                                </span>
                              )}
                              <button
                                onClick={() => saveItem(item)}
                                disabled={isSaving || !isDirty}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-900 disabled:bg-slate-100 disabled:text-slate-400 text-white text-xs font-semibold rounded-lg transition-colors"
                              >
                                {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                                Salvar
                              </button>
                            </div>
                          </div>

                          {/* Campos editáveis do item */}
                          <div className="flex flex-wrap items-center gap-4">
                            <div className="flex flex-col gap-1">
                              <label className={labelClass}>Unidades totais</label>
                              <input
                                type="number"
                                min={0}
                                value={edit.quantidade ?? ''}
                                placeholder="Sem limite"
                                onChange={(e) => updateItemField(item.id, item, 'quantidade', e.target.value ? parseInt(e.target.value) : null)}
                                onBlur={() => { if (dirty.has(item.id)) saveItem(item, false); }}
                                className={`${inputClass} ${hasError ? 'border-red-400 focus:border-red-400' : ''}`}
                              />
                            </div>
                            <div className="flex flex-col gap-1">
                              <label className={labelClass}>Unidades extras</label>
                              <input
                                type="number"
                                min={0}
                                value={edit.quantidadeExtra || ''}
                                placeholder="0"
                                onChange={(e) => updateItemField(item.id, item, 'quantidadeExtra', parseInt(e.target.value) || 0)}
                                onBlur={() => { if (dirty.has(item.id)) saveItem(item, false); }}
                                className={`${inputClass} ${hasError ? 'border-red-400 focus:border-red-400' : ''}`}
                              />
                            </div>
                            <div className="flex flex-col gap-1">
                              <label className={labelClass}>Vendidos</label>
                              <div className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg w-24 text-sm font-bold text-slate-700">
                                {item.quantidadeVendida}
                              </div>
                            </div>
                          </div>

                          {/* Tamanhos */}
                          {item.temTamanhos && item.tamanhos.length > 0 && (
                            <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 space-y-2">
                              <p className={labelClass}>Distribuição por Tamanho</p>
                              <div className="space-y-2 pt-1">
                                {item.tamanhos.map((t) => {
                                  const editTamanho = edit.tamanhos.find((x) => x.id === t.id);
                                  const qtdConfig = editTamanho?.quantidade ?? t.quantidade;
                                  return (
                                    <div key={t.id} className="flex items-center gap-3 flex-wrap">
                                      <span className="text-sm font-bold text-slate-700 w-10 shrink-0">{t.nome}</span>
                                      <div className="flex flex-col gap-0.5">
                                        <span className="text-[10px] text-slate-400 uppercase tracking-wide">Config</span>
                                        <input
                                          type="number"
                                          min={0}
                                          value={qtdConfig || 0}
                                          onChange={(e) => updateTamanhoQtd(item.id, item, t.id, Number(e.target.value))}
                                          onBlur={() => { if (dirty.has(item.id)) saveItem(item, false); }}
                                          className="w-20 px-2 py-1 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424]"
                                        />
                                      </div>
                                      <div className="flex flex-col gap-0.5">
                                        <span className="text-[10px] text-slate-400 uppercase tracking-wide">Vendidos</span>
                                        <div className="w-20 px-2 py-1 bg-slate-100 border border-slate-200 rounded-lg text-sm font-semibold text-slate-700">
                                          {t.quantidadeVendida}
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

              </div>
            )}
          </>
        )}
      </div>

      {/* Toast */}
      {toastMsg && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[200] bg-slate-900 text-white text-sm font-semibold px-5 py-3 rounded-2xl shadow-lg">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
```

- [ ] **Step 9: Verificar no navegador**

1. Acessar `/admin/eventos/<id>` → card "Itens de Kit" está habilitado e clicável
2. Clicar no card → navega para `/admin/eventos/<id>/itens-de-kit`
3. Tabs aparecem (uma por kit ativo)
4. Resumo mostra itens / kits vendidos / valor arrecadado
5. Gráfico aparece com barras proporcionais (somente itens com vendidos > 0)
6. Editar campo → sair → auto-save silencioso
7. Botão 💾 por item → indicador "Salvo ✓" por 2s
8. "Salvar tudo" com múltiplos itens dirty → toast "Estoque atualizado!"
9. Editar limite do kit → "Salvar tudo" não salva → só o 💾 do kit salva
10. Recarregar → valores persistidos
