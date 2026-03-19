# Design: Multi-Inscrição com Carrinho (Pedido)

**Data:** 2026-03-18
**Status:** Aprovado pelo usuário — revisão técnica aplicada

---

## Objetivo

Permitir que qualquer pessoa (logada ou não) inscreva múltiplos participantes em um evento numa única compra. O comprador seleciona categorias e vincula cada ingresso a um beneficiário (si mesmo ou terceiro), monta um carrinho persistente e paga tudo em uma única transação.

---

## Decisões de Design

| Questão | Decisão |
|---|---|
| Pagamento | Uma única transação cobre todos os ingressos do carrinho |
| Login obrigatório | Não — guest pode comprar; logado tem atalho de auto-preenchimento |
| Limite de ingressos por carrinho | Sem limite |
| Cupom | Um cupom por pedido, aplicado sobre o valor total |
| Persistência do carrinho | Backend (`Pedido`) — sobrevive a refresh, expira pelo mesmo TTL das reservas |
| Identificação do comprador | Não obrigatória — apenas os dados dos beneficiários são necessários |
| Formulário beneficiário | Nome + Email + CPF + Data de nascimento + Telefone + Sexo + Cidade + Estado |
| Infraestrutura de pagamento | Preservada e adaptada (PIX/Cartão/3DS/webhook/polling) |
| Fila de espera | Preservada e independente |

---

## Schema do Banco (Prisma)

### Novo modelo `Pedido`

```prisma
model Pedido {
  id            String       @id @default(cuid())
  eventoId      String       @map("evento_id")
  compradorId   String?      @map("comprador_id")   // nullable: guest ou usuário logado
  status        StatusPedido @default(RASCUNHO)
  expiraEm      DateTime?    @map("expira_em")       // mesmo TTL de TEMPO_RESERVA_MINUTOS
  cupomId       String?      @map("cupom_id")
  valorBruto    Int          @default(0) @map("valor_bruto")
  valorDesconto Int          @default(0) @map("valor_desconto")
  valorFinal    Int          @default(0) @map("valor_final")
  criadoEm      DateTime     @default(now()) @map("criado_em")

  evento     Evento      @relation(fields: [eventoId], references: [id])
  comprador  Usuario?    @relation(fields: [compradorId], references: [id])
  cupom      Cupom?      @relation(fields: [cupomId], references: [id])
  inscricoes Inscricao[]
  pagamento  Pagamento?

  @@index([status, expiraEm])
  @@map("pedidos")
}

enum StatusPedido {
  RASCUNHO
  AGUARDANDO_PAGAMENTO
  CONFIRMADO
  EXPIRADO
  CANCELADO
}
```

### Alterações em modelos existentes

**`Inscricao`** — campo nullable (backward compat):
```prisma
pedidoId  String?  @map("pedido_id")
pedido    Pedido?  @relation(fields: [pedidoId], references: [id])
```
> `reservaExpiraEm` deve ser `null` para inscrições criadas dentro de um Pedido — a expiração é gerenciada pelo Pedido, não pela inscrição individualmente. O worker de expiração de inscrições deve filtrar `reservaExpiraEm IS NOT NULL` para evitar conflito.

**`Pagamento`** — `inscricaoId` torna-se nullable:
```prisma
inscricaoId  String?  @unique @map("inscricao_id")   // era NOT NULL; nullable para suportar pedido
pedidoId     String?  @unique @map("pedido_id")
inscricao    Inscricao? @relation(...)
pedido       Pedido?   @relation(fields: [pedidoId], references: [id])
```
> Todas as referências a `pagamento.inscricao` no código existente devem ser auditadas para tratar `null`. Um `Pagamento` terá ou `inscricaoId` (fluxo legado) ou `pedidoId` (novo fluxo), nunca ambos ou nenhum.

---

## Formulário de Beneficiário

O formulário de beneficiário (para "Para mim" não logado e "Para outra pessoa") coleta:

| Campo | Obrigatório | Notas |
|---|---|---|
| Nome completo | Sim | |
| Email | Sim | |
| CPF | Sim | Validação matemática + ban check |
| Data de nascimento | Sim | Validação de idade mínima 18 anos e restrições da categoria |
| Telefone | Sim | |
| Sexo | Sim | Dropdown: Masculino / Feminino / Prefiro não informar |
| Cidade | Sim | |
| Estado | Sim | |

Esses campos alimentam diretamente os campos NOT-NULL de `Inscricao`.

---

## Fluxo Frontend

### Página: `/eventos/[slug]/inscricao` (reescrita)

A página opera em 3 fases distintas.

---

### Fase 1 — Montagem do Carrinho (repetível)

**Step 1A — Selecionar Categoria**
- Grid de categorias disponíveis com preço, distância e vagas restantes
- Ao selecionar, avança para Step 1B

**Step 1B — Para quem é este ingresso?**

Dois cards lado a lado:

- **"Para mim"**
  - Se **logado**: exibe card com nome/avatar da conta + botão "Usar esta conta". Se já tem inscrição ativa no evento, botão desabilitado com mensagem explicativa.
  - Se **não logado**: formulário completo de beneficiário (tabela acima)
- **"Para outra pessoa"**: formulário completo de beneficiário (tabela acima)

Validações em ambos os casos:
- CPF matematicamente válido
- CPF não banido
- Se CPF existe no banco com email diferente → erro "CPF já cadastrado com outro email"
- Idade mínima 18 anos e restrições de categoria (idoso 60+ exclusive)
- Duplicata: `(eventoId, categoriaId, usuarioId)` com status ativo (`RESERVADA`, `CONFIRMADA`, `PENDENTE_PAGAMENTO`, `AGUARDANDO_CONFIRMACAO`) — `EXPIRADA` e `CANCELADA` não bloqueiam re-inscrição

**Step 1C — Kit & Extras** (condicional — só se o evento tiver kit)
- Seleção de kit, tamanhos e itens opcionais — igual à UI atual

**Botão: "Adicionar ao carrinho"**
- Chama `POST /pedidos/:id/adicionar-inscricao`
- Reserva vaga atomicamente
- Volta para Step 1A para adicionar mais ingressos
- Mini-badge no topo mostra contador de ingressos no carrinho

**Botão: "Ir para pagamento (N ingressos)"** — disponível após pelo menos 1 item no carrinho

---

### Fase 2 — Checkout

- Lista resumida dos ingressos no carrinho (nome do beneficiário, categoria, kit, preço)
- Accordion "ver detalhes" por ingresso
- Campo de cupom com botão "Aplicar"
- Breakdown de preços: subtotal, desconto, total
- Seleção de método de pagamento: PIX | Cartão de Crédito
- Botão "Finalizar compra" → chama `POST /pedidos/:id/checkout`

---

### Fase 3 — Pagamento + Confirmação

- **PIX**: QR code + código copia-e-cola, timer 30min, polling a cada 5s, opção retry de email
- **Cartão**: tokenização + modal 3DS se necessário
- **Confirmado**: lista de todos os ingressos confirmados (um card por beneficiário)

---

### Persistência do Carrinho

- `pedidoId` salvo em cookie `cp_pedido_{eventoSlug}` com atributos `HttpOnly; Secure; SameSite=Lax`, expiração = `pedido.expiraEm`
- No load da página, verifica se existe pedido ativo (não expirado) e restaura o estado via `GET /pedidos/:pedidoId`
- Se expirado, exibe mensagem e redireciona para a página do evento
- Timer visível no topo mostrando tempo restante

---

## Backend — Novos Endpoints

### Módulo: `pedidos.routes.ts` (novo arquivo)

**Autorização:** todas as rotas mutantes validam que o cookie `cp_pedido_{eventoSlug}` corresponde ao `pedidoId` da URL. Se o usuário estiver logado, adicionalmente valida `pedido.compradorId == usuario.id` (se `compradorId` estiver definido). Rate limiting padrão do servidor.

```
POST /pedidos/iniciar
  body: { eventoId }
  auth: opcional (compradorId preenchido se logado)
  → cria Pedido RASCUNHO com expiraEm = now() + TEMPO_RESERVA_MINUTOS
  → devolve { pedidoId, expiraEm }
  → frontend salva pedidoId em cookie HttpOnly

GET /pedidos/:pedidoId
  auth: requer cookie cp_pedido_{slug} ou usuário logado com compradorId
  → devolve pedido com inscricoes[], totais, status, expiraEm

POST /pedidos/:pedidoId/adicionar-inscricao
  body: {
    categoriaId,
    beneficiario: { nome, email, cpf, dataNascimento, telefone, sexo, cidade, estado },
    kitId?,
    extrasSelecao?,
    kitSelecoes?
  }
  → valida propriedade do pedido (cookie)
  → valida pedido não expirado e status RASCUNHO
  → valida CPF/email (regras completas)
  → valida unicidade (eventoId, categoriaId, usuarioId) antes do insert
  → busca ou cria Usuario do beneficiário
  → se conta nova: armazena flag "precisa definir senha" — magic link gerado APENAS no email pós-pagamento
  → cria Inscricao (RESERVADA, reservaExpiraEm = NULL — gerenciado pelo Pedido)
  → vagasReservadasAtivas++ em transação atômica
  → recalcula valorBruto/valorFinal do Pedido em mesma transação
  → devolve pedido atualizado

DELETE /pedidos/:pedidoId/inscricoes/:inscricaoId
  → valida propriedade do pedido (cookie)
  → em transação atômica:
    - Inscricao status → CANCELADA, canceladaEm = now()
    - vagasReservadasAtivas-- na Categoria
    - se kitId: Kit.quantidadeUsada--
    - remove InscricaoItemKit associados
    - recalcula totais do Pedido
  → devolve pedido atualizado

POST /pedidos/:pedidoId/cupom
  body: { codigo }
  → valida propriedade do pedido (cookie)
  → valida cupom (janela de tempo, quantidadeMaxima, valor mínimo, primeiraCompra se aplicável)
  → NÃO incrementa quantidadeUsada aqui — incremento ocorre no checkout
  → aplica desconto no valorDesconto/valorFinal do Pedido
  → devolve pedido atualizado

DELETE /pedidos/:pedidoId/cupom
  → remove cupomId do Pedido, recalcula valorFinal
  → devolve pedido atualizado

POST /pedidos/:pedidoId/checkout
  body: { metodoPagamento: "PIX" | "CARTAO_CREDITO", tokenCartao? }
  → valida propriedade do pedido (cookie)
  → valida pedido não expirado e com ≥ 1 inscrição em RESERVADA
  → em transação atômica:
    - Pedido status → AGUARDANDO_PAGAMENTO
    - Se cupomId: cupom.quantidadeUsada++ (incremento definitivo aqui)
    - Cria Pagamento (inscricaoId = NULL, pedidoId = pedido.id, valor = pedido.valorFinal)
  → se PIX: gera QR via Mercado Pago com valor total
  → se Cartão: processa via payment.service.ts com valor total + tokenCartao
  → devolve { pagamentoId, pixQr?, pixCodigo?, status }
  → frontend navega para Fase 3 (polling de pagamento)
```

---

## Backend — Alterações em Módulos Existentes

### `webhook.worker.ts` — Worker de Webhook (arquivo correto)

Quando `pagamento.pedidoId != null` (novo fluxo):
1. Busca `pedido` com `inscricoes[]` via `pedidoId`
2. Em transação atômica:
   - Todas as `Inscricao[]` → `status: CONFIRMADA`, `confirmadaEm = now()`
   - Atribui `numeroPeito` a cada uma via `numero-peito.service.ts`
   - `Pedido.status → CONFIRMADO`
3. Para cada beneficiário, envia email:
   - **Conta existente**: email de confirmação de inscrição padrão
   - **Conta nova** (sem senha definida): gera magic link **neste momento** (token 32 bytes, SHA-256, 30min, uso único) e envia email de inscrição com link de definição de senha embutido

Quando `pagamento.inscricaoId != null` (fluxo legado — backward compat): comportamento atual preservado sem alteração.

### `expiration.worker.ts` — Worker de Expiração

**Expiração de inscrições individuais (existente):** adicionar filtro `reservaExpiraEm: { not: null }` para ignorar inscrições gerenciadas por Pedido.

**Nova varredura de Pedido:**
```ts
// Pedidos expirados: RASCUNHO ou AGUARDANDO_PAGAMENTO com expiraEm < now()
const pedidosExpirados = await prisma.pedido.findMany({
  where: {
    status: { in: ['RASCUNHO', 'AGUARDANDO_PAGAMENTO'] },
    expiraEm: { lt: new Date() },
  },
  include: { inscricoes: { where: { status: { in: ['RESERVADA', 'PENDENTE_PAGAMENTO'] } } } },
});
for (const pedido of pedidosExpirados) {
  await prisma.$transaction([
    // Expira todas as inscrições ativas do pedido
    prisma.inscricao.updateMany({
      where: { pedidoId: pedido.id, status: { in: ['RESERVADA', 'PENDENTE_PAGAMENTO'] } },
      data: { status: 'EXPIRADA' },
    }),
    // Libera vagas (uma atualização por categoria envolvida)
    ...liberarVagasPorCategoria(pedido.inscricoes),
    // Expira o pedido
    prisma.pedido.update({ where: { id: pedido.id }, data: { status: 'EXPIRADO' } }),
  ]);
}
```

### `pagamentos.routes.ts` — Faturamento Admin

Os endpoints de relatório de faturamento (`/admin/faturamento/:eventoId`) atualmente traversam `Evento → Inscricao → Pagamento`. Com `Pagamento.inscricaoId` nullable, as queries de inscrição não encontrarão mais os pagamentos de pedido. Solução:

- O webhook de confirmação (ver `webhook.worker.ts` acima) propaga `valorFinal` a cada `Inscricao` já confirmada — esse campo já existe no modelo e já é preenchido hoje. Assim os relatórios de faturamento existentes continuam funcionando via `Inscricao.valorFinal` sem alteração.
- Para a tabela de transações (que exibe `Pagamento` diretamente), adicionar join via `pedidoId`:
  ```ts
  // Buscar pagamentos: inscricaoId OU pedidoId do evento
  const transacoes = await prisma.pagamento.findMany({
    where: {
      OR: [
        { inscricao: { eventoId } },
        { pedido: { eventoId } },
      ],
    },
    ...
  });
  ```

---

## Backward Compatibility

- `Inscricao.pedidoId` nullable: inscrições antigas sem pedido continuam funcionando
- `Pagamento.inscricaoId` nullable: webhook legado verifica `inscricaoId != null`; novo fluxo verifica `pedidoId != null`
- Worker de expiração de inscrições: filtro `reservaExpiraEm IS NOT NULL` protege inscrições de pedido
- Admin modules de inscritos: sem alteração — inscrições existem como registros individuais

---

## Arquivos Afetados

| Arquivo | Tipo de mudança |
|---|---|
| `BackEnd/prisma/schema.prisma` | Novo modelo `Pedido`; `Inscricao.pedidoId` nullable; `Pagamento.inscricaoId` nullable + `pedidoId` |
| `BackEnd/src/modules/pedidos/pedidos.routes.ts` | **Novo arquivo** — todos os endpoints de carrinho |
| `BackEnd/src/app.ts` | Registrar novo módulo `pedidos` |
| `BackEnd/src/workers/webhook.worker.ts` | Branch `pedidoId != null` — confirmar múltiplas inscrições + emails |
| `BackEnd/src/workers/expiration.worker.ts` | Filtro `reservaExpiraEm IS NOT NULL` + varredura de Pedido |
| `BackEnd/src/modules/pagamentos/pagamentos.routes.ts` | Query faturamento: join via `pedido.eventoId` |
| `frontEnd/src/app/eventos/[slug]/inscricao/page.tsx` | Reescrita completa |
