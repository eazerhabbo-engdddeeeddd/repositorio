# Design: Encerramento Automático de Inscrições

**Data:** 2026-04-29  
**Status:** Aprovado

---

## Contexto

O sistema não possuía regra automática para encerrar inscrições de eventos. Dois cenários precisavam ser cobertos:

1. A data/hora de encerramento das inscrições (`dataEncerramentoInscricoes`) é atingida
2. Todas as vagas de todas as categorias do evento são preenchidas

Em ambos os casos, o evento deve desaparecer da página principal e novas inscrições devem ser bloqueadas.

---

## Regras de Negócio

### Status unificado: `INSCRICOES_ENCERRADAS`

Ambos os gatilhos convergem para o mesmo status. O enum `StatusEvento` e o campo `dataEncerramentoInscricoes` já existem no schema — nenhuma migração de banco é necessária.

| Gatilho | Mecanismo | Latência |
|---|---|---|
| `dataEncerramentoInscricoes <= now()` | Worker (ciclo de 60s) | ≤ 60s |
| Todas as categorias sem vagas | `reservation.service.ts` (inline) | Imediato |

### Visibilidade pública

O endpoint `GET /eventos` já filtra apenas `PRE_VENDA`, `INSCRICOES_ABERTAS`, `ULTIMAS_UNIDADES`. Ao mudar para `INSCRICOES_ENCERRADAS`, o evento desaparece da home automaticamente — sem alteração no frontend.

### Encerramento é definitivo

Uma vez em `INSCRICOES_ENCERRADAS`, o sistema não reverte automaticamente. Reabertura é sempre decisão manual do admin (alterando o status via painel).

### Inscrições em andamento

Inscrições com status `RESERVADA` ou `PENDENTE_PAGAMENTO` no momento do encerramento **não são canceladas**. Elas seguem o timer de expiração normal já existente. Apenas novas inscrições são bloqueadas.

### Evento sem data de encerramento

Se `dataEncerramentoInscricoes` for `null`, o gatilho de data não se aplica. O encerramento ocorre apenas pelo esgotamento de vagas.

---

## Arquitetura Técnica

### Arquivos modificados

#### `BackEnd/src/workers/expiration.worker.ts`
Nova função `encerrarInscricoesPorData()` adicionada ao ciclo existente.

- Query: eventos com `dataEncerramentoInscricoes <= now()` E status em `['PRE_VENDA', 'INSCRICOES_ABERTAS', 'ULTIMAS_UNIDADES']`
- Para cada evento encontrado: `status → INSCRICOES_ENCERRADAS` + invalida cache `eventos:publicos` e `evento:slug:{slug}`
- Retorna contagem para o log do ciclo (padrão existente)
- Adicionada ao `executarCiclo()` e a `executarWorkerUmaVez()`

#### `BackEnd/src/services/reservation.service.ts`
Dois ajustes cirúrgicos:

1. `verificarEFecharCategoria`: troca `'INSCRICOES_ESGOTADAS'` → `'INSCRICOES_ENCERRADAS'`
2. `verificarEReaverturaCategoria`: remove a reversão automática de `INSCRICOES_ENCERRADAS` (era `INSCRICOES_ESGOTADAS`). Eventos encerrados não reabrem sozinhos.

#### `BackEnd/src/modules/inscricoes/inscricoes.routes.ts`
Após checagem de `statusPermitidos`, adiciona verificação inline de data:

```ts
if (evento.dataEncerramentoInscricoes && evento.dataEncerramentoInscricoes <= new Date()) {
  return reply.status(409).send({ error: 'Inscrições encerradas', code: 'INSCRICOES_ENCERRADAS' });
}
```

#### `BackEnd/src/modules/inscricoes/inscricoes-guest.routes.ts`
Mesma verificação inline de data que `inscricoes.routes.ts`.

#### `BackEnd/src/modules/pedidos/pedidos.routes.ts`
Mesma verificação inline de data que `inscricoes.routes.ts`.

### Arquivos NÃO modificados

- Schema Prisma — `dataEncerramentoInscricoes` e `INSCRICOES_ENCERRADAS` já existem
- Frontend — filtro público já exclui `INSCRICOES_ENCERRADAS`
- Admin status picker — `INSCRICOES_ENCERRADAS` não é selecionável manualmente (automático apenas)

---

## Edge Cases

| Cenário | Comportamento |
|---|---|
| Evento sem `dataEncerramentoInscricoes` | Worker ignora (`WHERE ... IS NOT NULL`) |
| Evento já em `INSCRICOES_ENCERRADAS` | Worker ignora (status não está no filtro) |
| Worker + confirmação simultâneos | Ambos setam `INSCRICOES_ENCERRADAS` — idempotente, sem conflito |
| Cancelamento de inscrição confirmada | Vaga volta, mas `INSCRICOES_ENCERRADAS` não é revertido |
| Cache stale após transição | Invalida `eventos:publicos` + `evento:slug:{slug}` imediatamente |

---

## Fluxo completo

```
[Tick do worker - a cada 60s]
  └─ encerrarInscricoesPorData()
       ├─ Busca eventos com dataEncerramentoInscricoes <= now() e status aberto
       └─ Para cada um:
            ├─ UPDATE status → INSCRICOES_ENCERRADAS
            ├─ DEL cache eventos:publicos
            └─ DEL cache evento:slug:{slug}

[Confirmação de inscrição]
  └─ reservation.service.verificarEFecharCategoria()
       ├─ Fecha categoria esgotada (ativo: false)
       └─ Se todas categorias fechadas:
            ├─ UPDATE status → INSCRICOES_ENCERRADAS
            ├─ DEL cache eventos:publicos
            └─ DEL cache evento:slug:{slug}

[POST /inscricoes ou /pedidos]
  ├─ Checa status in ['PRE_VENDA', 'INSCRICOES_ABERTAS', 'ULTIMAS_UNIDADES']
  └─ Checa dataEncerramentoInscricoes <= now()  ← nova validação
       └─ 409 INSCRICOES_ENCERRADAS se falhar
```
