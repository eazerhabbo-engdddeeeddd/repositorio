# Relatório de Prestação de Contas — Design Spec

**Data:** 2026-04-01  
**Status:** Aprovado

---

## Objetivo

Criar um relatório de prestação de contas por evento que consolida todas as inscrições confirmadas, faturamento bruto/líquido, taxa de gateway e quantidade de cada item do kit adquirido. O relatório é exportável como PDF com gráfico de pizza embutido.

---

## Escopo

- Somente inscrições com `status = CONFIRMADA`
- Inclui inscrições PDV, manuais e online
- Foco exclusivo em **receita** — sem seção de despesas
- Sem filtros de data — sempre mostra o evento completo

---

## Arquitetura

### Backend

**Novo arquivo:** `BackEnd/src/modules/eventos/prestacao-de-contas.routes.ts`

Único endpoint:
```
GET /admin/eventos/:id/prestacao-de-contas
Auth: ADMIN | DEV
```

Registrado em `BackEnd/src/app.ts` junto aos outros módulos de eventos.

**Queries Prisma executadas em paralelo (`Promise.all`):**
1. Dados do evento (`Evento`)
2. Inscrições confirmadas com categoria, pagamentos e itensKit
3. Agrupamento de itens do kit via `InscricaoItemKit` + `ItemKit`

### Frontend

| Arquivo | Papel |
|---|---|
| `frontEnd/src/app/admin/eventos/[id]/prestacao-de-contas/page.tsx` | Página principal do relatório |
| `frontEnd/src/app/admin/financeiro/prestacao-de-contas/page.tsx` | Seletor de evento → redireciona para acima |
| `frontEnd/src/app/admin/financeiro/page.tsx` | Adicionar card "Prestação de Contas" |

---

## Contrato da API

### Request
```
GET /admin/eventos/:id/prestacao-de-contas
Cookie: cp_access=<token>
```

### Response `200 OK`
```typescript
{
  evento: {
    id: string
    titulo: string
    dataEvento: string | null   // ISO
    cidade: string | null
    estado: string | null
  }
  geradoEm: string              // ISO timestamp do momento da geração

  resumo: {
    totalInscritos: number      // count(Inscricao where status=CONFIRMADA)
    totalFaturadoBruto: number  // sum(inscricao.valorFinal) onde valorFinal > 0
    totalFaturadoLiquido: number // sum(pagamento.valorLiquido) onde status=APROVADO
    totalTaxaGateway: number    // bruto − líquido (em centavos)
  }

  itensKit: Array<{
    nome: string
    isOpcional: boolean
    preco: number | null        // null = incluso no kit; valor em centavos = pago
    quantidade: number          // total de InscricaoItemKit para este item
    receitaTotal: number        // quantidade × preco (0 se incluso)
  }>

  inscritos: Array<{
    numero: number | null
    nomeAtleta: string
    cpf: string                 // mascarado: ***.***.***-XX (LGPD)
    categoriaNome: string
    valorFinal: number          // centavos; 0 para PDV/manual gratuito
    metodoPagamento: string | null  // null se valorFinal = 0
    confirmadaEm: string | null // ISO
    isPdv: boolean              // true se colaboradorPdvId !== null
  }>
}
```

### Erros
- `404` — evento não encontrado
- `401` — não autenticado
- `403` — usuário sem perfil ADMIN/DEV

---

## Layout da Página Web

### Header
- Nome do evento (título grande)
- Data + cidade/estado
- "Gerado em: DD/MM/YYYY HH:mm"
- Botão "Gerar PDF" (canto superior direito, desabilitado durante loading)

### Bloco 1 — Cards de Resumo (grid 2×2)
| Card | Dado | Cor |
|---|---|---|
| Inscrições Confirmadas | `totalInscritos` | azul |
| Faturado Bruto | `totalFaturadoBruto` em R$ | verde |
| Faturado Líquido | `totalFaturadoLiquido` em R$ | esmeralda |
| Taxa Gateway | `totalTaxaGateway` em R$ | âmbar |

### Bloco 2 — Itens do Kit
Dois painéis lado a lado (em mobile: empilhados):

**Painel esquerdo — Tabela de itens**
Colunas: Item | Tipo (Incluso/Opcional) | Qtd | Receita  
Itens pagos exibem receita em R$; inclusos exibem "—".  
Separadores visuais entre itens obrigatórios e opcionais.

**Painel direito — Gráfico de pizza**
Canvas 2D nativo (sem lib). Cada fatia = um item do kit.  
Legenda abaixo: cor + nome + quantidade.  
Exibido apenas se `itensKit.length > 0`.

### Bloco 3 — Lista Completa de Inscritos
Tabela com todas as inscrições confirmadas:

| # | Nome | CPF | Categoria | Valor Pago | Método | Confirmado em |
|---|---|---|---|---|---|---|

- Badge "PDV" cinza ao lado do nome quando `isPdv = true`
- Valor R$ 0,00 exibido normalmente para inscrições gratuitas
- Método exibido como "—" quando `metodoPagamento = null`
- Ordenação: por número de inscrição (`numero ASC`), nulos ao final

---

## Geração de PDF (jsPDF + autotable)

Mesmo padrão dos relatórios existentes (`financeiro/faturamento`).

**Sequência de páginas:**
1. Cabeçalho: nome do evento, data, cidade/estado, timestamp de geração
2. 4 KPIs em caixas lado a lado
3. Tabela de itens do kit
4. Gráfico de pizza: `canvas.toDataURL('image/png')` → `doc.addImage()`
5. Tabela completa de inscritos (todas as páginas necessárias)
6. Rodapé em todas as páginas: "Página X de Y" + nome do evento

**Orientação:** landscape A4 (igual ao relatório de faturamento existente).

---

## Página Seletora (`/admin/financeiro/prestacao-de-contas`)

- Dropdown de eventos (todos os eventos, sem filtro de status)
- Botão "Ver Relatório" → `router.push('/admin/eventos/${eventoId}/prestacao-de-contas')`
- Sem lógica adicional — apenas seleção e redirecionamento

---

## Adição ao Menu Financeiro

Em `frontEnd/src/app/admin/financeiro/page.tsx`, adicionar card:
```
href: "/admin/financeiro/prestacao-de-contas"
icon: FileText
titulo: "Prestação de Contas"
descricao: "Relatório completo de inscrições confirmadas, faturamento e itens de kit por evento."
badge: "Evento"
exportLabel: "Exportar PDF"
```

---

## Regras de Negócio

1. **Inscrições incluídas:** apenas `status = CONFIRMADA`
2. **Faturado bruto:** soma de `valorFinal` das inscrições confirmadas com `valorFinal > 0`
3. **Faturado líquido:** soma de `pagamento.valorLiquido` dos pagamentos `status = APROVADO` vinculados às inscrições confirmadas do evento
4. **Taxa gateway:** `totalFaturadoBruto − totalFaturadoLiquido`
5. **Itens do kit:** agrupados por `itemKitId`, contados via `InscricaoItemKit`; inclui itens obrigatórios e opcionais
6. **CPF mascarado** no retorno do endpoint (LGPD): `***.***.***-XX`
7. **PDV/manual:** `isPdv = colaboradorPdvId !== null`; valor exibido como R$ 0,00 quando `valorFinal = 0`

---

## O que está fora do escopo

- Filtros de data ou categoria
- Seção de despesas ou resultado líquido
- Exportação CSV
- Comparação entre eventos
- Inscrições com status diferente de CONFIRMADA
