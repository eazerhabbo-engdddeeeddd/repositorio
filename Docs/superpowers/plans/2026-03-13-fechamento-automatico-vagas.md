# Fechamento Automático de Vagas — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fechar categoria automaticamente quando vagas esgotam, fechar evento quando todas as categorias esgotam, e reabrir ao cancelar inscrição confirmada.

**Architecture:** Dois novos métodos no `reservation.service.ts` (`verificarEFecharCategoria` / `verificarEReaverturaCategoria`), chamados nos 4 pontos de confirmação e 1 ponto de cancelamento já existentes. Sem worker polling — abordagem event-driven (imediato e sem latência).

**Tech Stack:** TypeScript, Prisma, PostgreSQL, Fastify

---

## Arquivos modificados

- `BackEnd/src/services/reservation.service.ts` — 2 novos métodos
- `BackEnd/src/workers/webhook.worker.ts` — chamar após confirmar (linha ~132) e após cancelar (linha ~206)
- `BackEnd/src/modules/pagamentos/pagamentos.routes.ts` — chamar após confirmar (linha ~285)
- `BackEnd/src/modules/inscricoes/inscricoes.routes.ts` — chamar após confirmar (linhas ~1093 e ~1417)

---

## Task 1: Novos métodos no ReservationService

**Files:**
- Modify: `BackEnd/src/services/reservation.service.ts`

- [ ] **Step 1: Adicionar import do cacheService no topo do arquivo**

Após a linha `import { prisma } from '../config/database.js';`, adicionar:
```typescript
import { cacheService } from './cache.service.js';
```

- [ ] **Step 2: Adicionar método `verificarEFecharCategoria` na classe `ReservationService`**

Adicionar após o método `cancelarInscricaoConfirmada` (antes do método `verificarDisponibilidade`):

```typescript
/**
 * Verifica se a categoria esgotou e, se sim, fecha-a (ativo: false).
 * Se todas as categorias do evento estiverem fechadas, marca evento como INSCRICOES_ESGOTADAS.
 * Deve ser chamado após confirmarInscricao.
 */
async verificarEFecharCategoria(categoriaId: string, eventoId: string): Promise<void> {
  try {
    const cat = await prisma.categoria.findUnique({
      where: { id: categoriaId },
      select: { vagasTotal: true, vagasConfirmadas: true, ativo: true },
    });

    // Sem limite ou já fechada: nada a fazer
    if (!cat || !cat.ativo || cat.vagasTotal == null) return;
    if (cat.vagasConfirmadas < cat.vagasTotal) return;

    // Fechar categoria
    await prisma.categoria.update({
      where: { id: categoriaId },
      data: { ativo: false },
    });
    console.log(`[Capacidade] Categoria ${categoriaId} esgotada — fechada automaticamente`);

    // Verificar se todas as categorias do evento estão fechadas
    const abertasCount = await prisma.categoria.count({
      where: { eventoId, ativo: true },
    });

    if (abertasCount === 0) {
      const evento = await prisma.evento.findUnique({
        where: { id: eventoId },
        select: { status: true, slug: true },
      });
      const statusQueAceitamInscricoes = ['INSCRICOES_ABERTAS', 'PRE_VENDA', 'ULTIMAS_UNIDADES'];
      if (evento && statusQueAceitamInscricoes.includes(evento.status)) {
        await prisma.evento.update({
          where: { id: eventoId },
          data: { status: 'INSCRICOES_ESGOTADAS' },
        });
        await cacheService.del('eventos:publicos').catch(() => {});
        if (evento.slug) {
          await cacheService.del(`evento:slug:${evento.slug}`).catch(() => {});
        }
        console.log(`[Capacidade] Evento ${eventoId} — todas as categorias esgotadas → INSCRICOES_ESGOTADAS`);
      }
    }
  } catch (error) {
    // Fire-and-forget: não interrompe o fluxo principal
    console.error('[Capacidade] Erro em verificarEFecharCategoria:', error);
  }
}
```

- [ ] **Step 3: Adicionar método `verificarEReaverturaCategoria` na classe `ReservationService`**

Adicionar logo após `verificarEFecharCategoria`:

```typescript
/**
 * Verifica se a categoria pode ser reaberta após um cancelamento de inscrição confirmada.
 * Se o evento estava INSCRICOES_ESGOTADAS e ao menos uma categoria foi reaberta, volta para INSCRICOES_ABERTAS.
 * Deve ser chamado após cancelarInscricaoConfirmada.
 */
async verificarEReaverturaCategoria(categoriaId: string, eventoId: string): Promise<void> {
  try {
    const cat = await prisma.categoria.findUnique({
      where: { id: categoriaId },
      select: { vagasTotal: true, vagasConfirmadas: true, ativo: true },
    });

    if (!cat) return;

    // Só reabre se estava fechada E agora tem vaga
    const temVaga = cat.vagasTotal == null || cat.vagasConfirmadas < cat.vagasTotal;
    if (cat.ativo || !temVaga) return;

    // Reabrir categoria
    await prisma.categoria.update({
      where: { id: categoriaId },
      data: { ativo: true },
    });
    console.log(`[Capacidade] Categoria ${categoriaId} reaberta automaticamente`);

    // Se o evento estava esgotado, reabrir
    const evento = await prisma.evento.findUnique({
      where: { id: eventoId },
      select: { status: true, slug: true },
    });
    if (evento && evento.status === 'INSCRICOES_ESGOTADAS') {
      await prisma.evento.update({
        where: { id: eventoId },
        data: { status: 'INSCRICOES_ABERTAS' },
      });
      await cacheService.del('eventos:publicos').catch(() => {});
      if (evento.slug) {
        await cacheService.del(`evento:slug:${evento.slug}`).catch(() => {});
      }
      console.log(`[Capacidade] Evento ${eventoId} reaberto → INSCRICOES_ABERTAS`);
    }
  } catch (error) {
    // Fire-and-forget: não interrompe o fluxo principal
    console.error('[Capacidade] Erro em verificarEReaverturaCategoria:', error);
  }
}
```

---

## Task 2: Instrumentar webhook.worker.ts

**Files:**
- Modify: `BackEnd/src/workers/webhook.worker.ts`

**Contexto:** Após o bloco de aprovação (linha ~132, logo após `invalidarCacheRelatorio`), e após o bloco de reembolso (linha ~206, após `cancelarInscricaoConfirmada`).

- [ ] **Step 1: Após confirmação de pagamento (aprovação)**

No bloco `if (mpStatus === 'approved' && ...)`, após a linha:
```typescript
invalidarCacheRelatorio(pagamento.inscricao.eventoId);
```

Adicionar:
```typescript
// Verificar se categoria/evento deve ser fechado por esgotamento
reservationService.verificarEFecharCategoria(
  pagamento.inscricao.categoriaId,
  pagamento.inscricao.eventoId
).catch(err => console.error('[WebhookWorker] Erro ao verificar fechamento:', err));
```

- [ ] **Step 2: Após cancelamento de inscrição confirmada (reembolso/chargeback)**

No bloco `else if (['refunded', 'charged_back'].includes(mpStatus))`, após a linha:
```typescript
await reservationService.cancelarInscricaoConfirmada(pagamento.inscricao.categoriaId);
```

Adicionar:
```typescript
// Verificar se categoria/evento pode ser reaberto
reservationService.verificarEReaverturaCategoria(
  pagamento.inscricao.categoriaId,
  pagamento.inscricao.eventoId
).catch(err => console.error('[WebhookWorker] Erro ao verificar reabertura:', err));
```

---

## Task 3: Instrumentar pagamentos.routes.ts

**Files:**
- Modify: `BackEnd/src/modules/pagamentos/pagamentos.routes.ts`

**Contexto:** No bloco de pagamento com cartão aprovado (linha ~285), após `invalidarCacheRelatorio`.

- [ ] **Step 1: Adicionar chamada após confirmarInscricao no pagamento de cartão**

Após a linha:
```typescript
await reservationService.confirmarInscricao(inscricao.categoriaId);
invalidarCacheRelatorio(inscricao.eventoId);
```

Adicionar:
```typescript
// Verificar se categoria/evento deve ser fechado por esgotamento
reservationService.verificarEFecharCategoria(
  inscricao.categoriaId,
  inscricao.eventoId
).catch(err => console.error('[Pagamentos] Erro ao verificar fechamento:', err));
```

---

## Task 4: Instrumentar inscricoes.routes.ts (inscrições gratuitas)

**Files:**
- Modify: `BackEnd/src/modules/inscricoes/inscricoes.routes.ts`

**Contexto:** Há 2 locais onde inscrições gratuitas são confirmadas diretamente (linhas ~1093 e ~1417). Em ambos, logo após `reservationService.confirmarInscricao(body.categoriaId)`.

- [ ] **Step 1: Buscar os dois pontos exatos no arquivo**

Buscar `confirmarInscricao(body.categoriaId)` no arquivo para localizar as linhas exatas.

- [ ] **Step 2: Adicionar após a primeira ocorrência (inscrição gratuita logada)**

Após `await reservationService.confirmarInscricao(body.categoriaId);` (primeira ocorrência):
```typescript
// Verificar se categoria/evento deve ser fechado por esgotamento
reservationService.verificarEFecharCategoria(
  body.categoriaId,
  body.eventoId  // ou a variável com eventoId disponível no escopo
).catch(err => console.error('[Inscricoes] Erro ao verificar fechamento:', err));
```

> **Nota:** Confirmar o nome exato da variável com o `eventoId` no escopo local antes de escrever o código.

- [ ] **Step 3: Adicionar após a segunda ocorrência (inscrição gratuita PDV/admin)**

Mesma adição após a segunda `await reservationService.confirmarInscricao(body.categoriaId);`.

---

## Task 5: Verificação manual

- [ ] **Step 1: Teste de fechamento**

1. Configure uma categoria com `vagasTotal = 1`
2. Crie uma inscrição e confirme o pagamento
3. Verifique no banco: `SELECT ativo FROM categorias WHERE id = '...'` → deve ser `false`
4. Verifique o evento: `SELECT status FROM eventos WHERE id = '...'` → deve ser `INSCRICOES_ESGOTADAS` (se for única categoria)
5. Acesse a página pública — o evento não deve mais aparecer

- [ ] **Step 2: Teste de reabertura**

1. Com a categoria fechada do passo anterior, emita um reembolso (ou simule o webhook `refunded`)
2. Verifique: `ativo = true` na categoria, `status = 'INSCRICOES_ABERTAS'` no evento
3. Evento reaparece na página pública

- [ ] **Step 3: Teste de categoria ilimitada**

1. Configure uma categoria sem `vagasTotal` (null)
2. Confirme inscrições — categoria deve permanecer `ativo: true` (nunca fecha automaticamente)
