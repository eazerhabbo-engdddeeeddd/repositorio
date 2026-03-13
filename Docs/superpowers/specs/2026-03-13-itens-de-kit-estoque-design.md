# Spec: Página de Controle de Estoque — Itens de Kit

**Data:** 2026-03-13
**Escopo:** Evento específico — `/admin/eventos/[id]/itens-de-kit`

---

## Objetivo

Criar a página "Itens de Kit" no dashboard administrativo de evento. A página exibe e permite editar o estoque configurado de todos os kits do evento, mostrando ao lado de cada quantidade configurável o respectivo número de vendas realizadas.

---

## Arquitetura

### Backend — 3 endpoints novos em `BackEnd/src/modules/kits/kits.routes.ts`

**1. `GET /api/kits/evento/:eventoId/estoque`** (admin)
Retorna kits com itens, tamanhos e contagens de vendas derivadas de `InscricaoItemKit`.

Resposta:
```json
{
  "kits": [{
    "id": "...",
    "nome": "Kit de Páscoa",
    "quantidade": 1000,
    "quantidadeVendida": 847,
    "itens": [{
      "id": "...",
      "nome": "Camisa",
      "descricao": "100% Poliamida",
      "isOpcional": false,
      "preco": null,
      "quantidade": 1131,
      "quantidadeExtra": 10,
      "quantidadeVendida": 847,
      "valorArrecadado": 0,
      "temTamanhos": true,
      "tamanhos": [{
        "id": "...",
        "nome": "PP",
        "ordem": 0,
        "quantidade": 300,
        "quantidadeVendida": 42
      }]
    }]
  }]
}
```

- `quantidadeVendida` no kit = contagem distinta de `Inscricao` com `kitId = kit.id` e `status = 'CONFIRMADA'`
- `quantidadeVendida` no item = `count(InscricaoItemKit WHERE itemKitId = item.id)`
- `quantidadeVendida` no tamanho = `count(InscricaoItemKit WHERE itemKitId = item.id AND tamanho = tamanhoNome)`
- `valorArrecadado` = `quantidadeVendida * preco` (só quando `preco != null`)

**2. `PATCH /api/kits/item/:itemId/estoque`** (admin)
Atualiza `quantidade`, `quantidadeExtra` e quantidades dos tamanhos do item.

Body:
```json
{
  "quantidade": 1131,
  "quantidadeExtra": 10,
  "tamanhos": [{ "id": "...", "quantidade": 300 }]
}
```

Executa em transação: atualiza `ItemKit` + `upsert` de `TamanhoItem.quantidade`.
Invalida cache de relatório do evento.

**3. `PATCH /api/kits/:kitId/quantidade`** (admin)
Atualiza somente `Kit.quantidade` (limite de kits disponíveis).

Body: `{ "quantidade": 1000 }`
Invalida cache de relatório.

---

### Frontend — 1 página nova

**Arquivo:** `frontEnd/src/app/admin/eventos/[id]/itens-de-kit/page.tsx`

**Habilitar card:** `frontEnd/src/app/admin/eventos/[id]/page.tsx` — remover `disabled: true` e adicionar `href: \`/admin/eventos/${id}/itens-de-kit\``

---

## Layout da Página

```
← Nome do Evento
Itens de Kit — [Nome do Evento]

[Tab: Kit de Páscoa] [Tab: Kit VIP] ...

┌─────────────────────────────────────────────────────┐
│ RESUMO                                               │
│ [X itens]  [Y vendidos]  [R$ Z arrecadado]          │
│ Limite do kit: [1000]  Vendidos: 847  [💾]          │
├─────────────────────────────────────────────────────┤
│ ITENS MAIS VENDIDOS (gráfico de barras horizontal)  │
│ Camisa    ████████████████  847                     │
│ Medalha   ████████████████  847                     │
│ Copo      ██████████        612                     │
├─────────────────────────────────────────────────────┤
│ ESTOQUE DOS ITENS              [Salvar tudo]        │
│                                                      │
│ ▼ Camisa  [Incluído]                                │
│   Totais: [1131]  | Extras: [10]  | Vendidos: 847  💾 │
│   ─────────────────────────────────────────────     │
│   PP   Config:[300]  Vendidos: 42                   │
│   P    Config:[400]  Vendidos: 98                   │
│   M    Config:[350]  Vendidos: 120                  │
│   G    Config:[__0]  Vendidos: 0                    │
│                                                      │
│ ▼ Copo  [Incluído]                                  │
│   Totais: [1100]  | Extras: [0]  | Vendidos: 612  💾  │
│   (sem tamanhos)                                     │
└─────────────────────────────────────────────────────┘
```

---

## Comportamento de Save (3 modos)

| Modo | Trigger | Campos | Feedback |
|------|---------|--------|----------|
| Auto-save | `onBlur` em campo de item | Somente campos de item (quantidade, quantidadeExtra, tamanho.quantidade) | Spinner inline, sem toast. Em falha: reverte ao valor anterior + borda vermelha no campo |
| Por item | Botão 💾 ao lado do item | Todos os campos daquele item | Toast "Item salvo" |
| Global | Botão "Salvar tudo" | Todos os itens com dirty=true | Toast "Estoque atualizado" |

**Escopo do "Salvar tudo":** salva somente itens (`dirty` set). Não salva `kit.quantidade` — este campo só é salvo via seu próprio 💾 (`PATCH /api/kits/:kitId/quantidade`).

**Auto-save NÃO se aplica** ao campo `kit.quantidade`. Este campo só é salvo via 💾 dedicado.

**Resposta dos PATCHes:**
- Sucesso `200`: `{ "ok": true }`
- Erro `4xx/5xx`: `{ "error": "mensagem" }` → campo reverte ao valor anterior, exibe borda vermelha

---

## Estado local (React)

```typescript
type EstoqueState = {
  kits: KitEstoque[];
  tabAtiva: string;          // kitId
  dirty: Set<string>;        // itemIds com campos modificados (NÃO inclui kit.quantidade)
  saving: Set<string>;       // itemIds em loading
  fieldErrors: Record<string, string>; // itemId → mensagem de erro
}
```

- Ao editar qualquer campo de item → adiciona `itemId` ao `dirty`
- Auto-save no blur (somente campos de item) → PATCH, remove do `dirty` após sucesso; em falha reverte e registra em `fieldErrors`
- "Salvar tudo" → itera sobre `dirty`, dispara PATCHes em paralelo (somente itens)
- `kit.quantidade` tem estado local próprio, salvo somente via botão 💾 do kit

---

## Gráfico

- Implementação: **barras CSS nativas** (Recharts não está no projeto) — mesmo padrão do card "Vendas por Categoria" em `/admin/faturamento/[id]/page.tsx`
- Barras horizontais, ordenadas por `quantidadeVendida` decrescente
- Só mostra itens com `quantidadeVendida > 0` no gráfico
- Cor: `#ed7424`

## Tamanhos — Labels e campos

- Linha de tamanho exibe: `[nome]  Config: [input]  Vendidos: N`
- Label "Config" (não "Totais") para distinguir do campo item-level "Unidades totais"
- Tamanhos **não têm** campo "Extras" — somente Config (quantidade alocada) e Vendidos

---

## Verificação

Acessar `/admin/eventos/[id]/itens-de-kit` de um evento com kits configurados:
1. Tabs aparecem — uma por kit ativo
2. Resumo exibe totais corretos
3. Gráfico mostra barras por item mais vendido (somente itens com vendidos > 0)
4. Editar `quantidade` de um item → sair do campo → auto-save silencioso → campo sem erro
5. Simular falha de rede → campo reverte ao valor anterior + borda vermelha
6. Botão 💾 por item → toast "Item salvo"
7. Editar múltiplos itens → "Salvar tudo" → todos salvos, toast exibido
8. Editar `kit.quantidade` → "Salvar tudo" **não** salva o limite → só o 💾 do kit salva
9. Recarregar a página → todos os valores persistidos
10. Card "Itens de Kit" no dashboard do evento está habilitado e navega para a página
