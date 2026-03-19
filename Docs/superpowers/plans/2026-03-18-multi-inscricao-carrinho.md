# Multi-Inscrição com Carrinho (Pedido) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permitir que qualquer pessoa inscreva múltiplos participantes em um evento numa única transação via um carrinho persistente (`Pedido`).

**Architecture:** Novo modelo `Pedido` agrupa múltiplas `Inscricao` sob um único `Pagamento`. Backend: 7 novos endpoints em `pedidos.routes.ts`. Frontend: reescrita da página `/eventos/[slug]/inscricao` em 3 fases (montagem do carrinho → checkout → pagamento/confirmação). Workers e faturamento adaptados para suportar os dois fluxos em paralelo (backward compat total).

**Tech Stack:** Fastify + TypeScript + Prisma (PostgreSQL), Next.js 14 App Router + Tailwind CSS, Mercado Pago SDK, Zod validation, `apiFetch` de `@/lib/api`.

**Spec:** `docs/superpowers/specs/2026-03-18-multi-inscricao-carrinho-design.md`

**Decisão de segurança — cookie do carrinho:**
O cookie `cp_pedido_{eventoSlug}` é definido pelo backend em `POST /iniciar` com `Secure; SameSite=Lax` mas **sem** `HttpOnly` (para que o frontend possa lê-lo via `document.cookie` e restaurar o estado após refresh). Essa cookie é a autorização de ownership: cada rota mutante valida que `request.cookies['cp_pedido_X']` === `pedidoId` na URL, impedindo que terceiros manipulem carrinhos alheios apenas conhecendo um UUID.

---

## Mapa de Arquivos

| Arquivo | Operação |
|---|---|
| `BackEnd/prisma/schema.prisma` | Modificar — Pedido model, Inscricao.pedidoId, Pagamento nullable |
| `BackEnd/src/modules/pedidos/pedidos.routes.ts` | Criar — todos os endpoints de carrinho |
| `BackEnd/src/app.ts` | Modificar — registrar módulo pedidos |
| `BackEnd/src/workers/webhook.worker.ts` | Modificar — branch pedidoId |
| `BackEnd/src/workers/expiration.worker.ts` | Modificar — filtro + expiração de Pedido |
| `BackEnd/src/modules/pagamentos/pagamentos.routes.ts` | Modificar — query faturamento |
| `frontEnd/src/app/eventos/[slug]/inscricao/page.tsx` | Reescrever — 3 fases do carrinho |

---

## Task 1: Schema — Modelo Pedido + Alterações em Inscricao e Pagamento

**Files:**
- Modify: `BackEnd/prisma/schema.prisma`

- [ ] **Step 1.1: Adicionar enum StatusPedido e modelo Pedido ao schema**

Localizar a seção após `enum StatusInscricao` e adicionar antes de `enum StatusPagamento`:

```prisma
enum StatusPedido {
  RASCUNHO
  AGUARDANDO_PAGAMENTO
  CONFIRMADO
  EXPIRADO
  CANCELADO
}

model Pedido {
  id            String       @id @default(cuid())
  eventoId      String       @map("evento_id")
  compradorId   String?      @map("comprador_id")
  status        StatusPedido @default(RASCUNHO)
  expiraEm      DateTime?    @map("expira_em")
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
```

- [ ] **Step 1.2: Adicionar pedidoId nullable ao modelo Inscricao**

No modelo `Inscricao`, após a linha `colaboradorPdvId    String?   @map("colaborador_pdv_id")`, adicionar:

```prisma
  pedidoId            String?            @map("pedido_id")
```

E na seção de relações de `Inscricao`, após `colaboradorPdv      ColaboradorPdv?    @relation(...)`, adicionar:

```prisma
  pedido              Pedido?            @relation(fields: [pedidoId], references: [id])
```

E adicionar índice (após os existentes de `Inscricao`):

```prisma
  @@index([pedidoId])
```

- [ ] **Step 1.3: Tornar Pagamento.inscricaoId nullable e adicionar pedidoId**

No modelo `Pagamento`, alterar:
```prisma
// ANTES:
  inscricaoId          String          @map("inscricao_id")
// DEPOIS:
  inscricaoId          String?         @map("inscricao_id")
  pedidoId             String?         @unique @map("pedido_id")
```

Na seção de relações de `Pagamento`, alterar:
```prisma
// ANTES:
  inscricao            Inscricao       @relation(fields: [inscricaoId], references: [id], onDelete: Cascade)
// DEPOIS:
  inscricao            Inscricao?      @relation(fields: [inscricaoId], references: [id], onDelete: Cascade)
  pedido               Pedido?         @relation(fields: [pedidoId], references: [id])
```

- [ ] **Step 1.4: Adicionar relações inversas em Evento, Usuario e Cupom**

Em `model Evento`, na seção de relações, adicionar:
```prisma
  pedidos              Pedido[]
```

Em `model Usuario`, na seção de relações, adicionar:
```prisma
  pedidos              Pedido[]
```

Em `model Cupom`, na seção de relações, adicionar:
```prisma
  pedidos              Pedido[]
```

- [ ] **Step 1.5: Aplicar schema ao banco e gerar cliente Prisma**

```bash
cd BackEnd && npx prisma db push && npx prisma generate
```

Expected: `Your database is now in sync with your Prisma schema.` e `Generated Prisma Client`.

- [ ] **Step 1.6: Commit**

```bash
git add BackEnd/prisma/schema.prisma
git commit -m "feat: add Pedido model and update Inscricao/Pagamento for multi-inscription cart"
```

---

## Task 2: Backend — `pedidos.routes.ts` (novo módulo)

**Files:**
- Create: `BackEnd/src/modules/pedidos/pedidos.routes.ts`

- [ ] **Step 2.1: Criar arquivo com helpers e schemas Zod**

Criar `BackEnd/src/modules/pedidos/pedidos.routes.ts`:

```typescript
import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { reservationService } from '../../services/reservation.service.js';
import { paymentService } from '../../services/payment.service.js';
import { optionalAuthMiddleware } from '../../middlewares/auth.middleware.js';
import { isCpfBanned } from '../../services/cpf-ban.service.js';
import { calcularTotais } from '../../services/preco.service.js';
import { env } from '../../config/env.js';

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Cookie name para o carrinho deste evento */
function nomeCookiePedido(eventoSlug: string): string {
  return `cp_pedido_${eventoSlug}`;
}

/**
 * Verifica que o cookie do carrinho coincide com o pedidoId da URL.
 * Retorna false e envia 403 se inválido.
 */
async function validarCookiePedido(
  request: any,
  reply: any,
  pedidoId: string
): Promise<boolean> {
  // Buscar slug do evento a partir do pedido
  const pedidoSlug = await prisma.pedido.findUnique({
    where: { id: pedidoId },
    select: { evento: { select: { slug: true } } },
  });
  if (!pedidoSlug) {
    await reply.status(404).send({ error: 'Pedido não encontrado', statusCode: 404 });
    return false;
  }
  const cookieName = nomeCookiePedido(pedidoSlug.evento.slug);
  const cookieVal = request.cookies[cookieName];
  if (cookieVal !== pedidoId) {
    await reply.status(403).send({ error: 'Acesso negado ao carrinho', statusCode: 403 });
    return false;
  }
  return true;
}

function validarCPF(cpf: string): boolean {
  const c = cpf.replace(/\D/g, '');
  if (c.length !== 11 || /^(\d)\1+$/.test(c)) return false;
  let soma = 0;
  for (let i = 0; i < 9; i++) soma += parseInt(c[i]) * (10 - i);
  let r = (soma * 10) % 11;
  if (r === 10 || r === 11) r = 0;
  if (r !== parseInt(c[9])) return false;
  soma = 0;
  for (let i = 0; i < 10; i++) soma += parseInt(c[i]) * (11 - i);
  r = (soma * 10) % 11;
  if (r === 10 || r === 11) r = 0;
  return r === parseInt(c[10]);
}

function calcularIdade(dataNascimento: Date): number {
  const hoje = new Date();
  let idade = hoje.getFullYear() - dataNascimento.getFullYear();
  if (
    hoje.getMonth() < dataNascimento.getMonth() ||
    (hoje.getMonth() === dataNascimento.getMonth() && hoje.getDate() < dataNascimento.getDate())
  ) idade--;
  return idade;
}

// Recalcula e persiste valorBruto/valorDesconto/valorFinal do Pedido com base nas inscrições ativas
async function recalcularTotaisPedido(pedidoId: string, tx?: any): Promise<void> {
  const db = tx ?? prisma;
  const pedido = await db.pedido.findUnique({
    where: { id: pedidoId },
    include: {
      inscricoes: {
        where: { status: { notIn: ['CANCELADA', 'EXPIRADA'] } },
        select: { valorInscricao: true, valorDesconto: true, valorExtras: true, valorFinal: true },
      },
      cupom: { select: { tipo: true, valor: true } },
    },
  });
  if (!pedido) return;

  const valorBruto = pedido.inscricoes.reduce((s: number, i: any) => s + i.valorInscricao + i.valorExtras, 0);

  let valorDesconto = 0;
  if (pedido.cupom) {
    valorDesconto = pedido.cupom.tipo === 'PORCENTAGEM'
      ? Math.floor(valorBruto * (pedido.cupom.valor / 100))
      : pedido.cupom.valor;
  }

  const valorFinal = Math.max(0, valorBruto - valorDesconto);

  await db.pedido.update({
    where: { id: pedidoId },
    data: { valorBruto, valorDesconto, valorFinal },
  });
}

// ─── Schemas Zod ─────────────────────────────────────────────────────────────

const beneficiarioSchema = z.object({
  nome: z.string().min(3, 'Nome deve ter pelo menos 3 caracteres'),
  email: z.string().email('Email inválido'),
  cpf: z.string().length(11, 'CPF deve ter 11 dígitos'),
  dataNascimento: z.string().transform((s) => new Date(s)),
  telefone: z.string().min(10, 'Telefone inválido'),
  sexo: z.enum(['M', 'F', 'NAO_INFORMAR']),
  cidade: z.string().min(2),
  estado: z.string().length(2),
});

const adicionarInscricaoSchema = z.object({
  categoriaId: z.string().min(1),
  beneficiario: beneficiarioSchema,
  kitId: z.string().optional(),
  kitSelecoes: z.record(z.string()).optional(), // itemKitId → tamanho
  extrasSelecao: z.array(z.object({ itemId: z.string(), tamanho: z.string().optional() })).optional().default([]),
});

const checkoutSchema = z.object({
  metodoPagamento: z.enum(['PIX', 'CARTAO_CREDITO']),
  tokenCartao: z.string().optional(),
  parcelas: z.number().min(1).max(12).default(1),
});
```

- [ ] **Step 2.2: Implementar POST /pedidos/iniciar**

Continuando no mesmo arquivo, adicionar a função de rotas:

```typescript
export async function pedidosRoutes(app: FastifyInstance) {

  /**
   * POST /api/pedidos/iniciar
   * Cria um Pedido RASCUNHO para o evento. Auth opcional (preenche compradorId se logado).
   */
  app.post(
    '/iniciar',
    { preHandler: [optionalAuthMiddleware], config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const { eventoId } = z.object({ eventoId: z.string().min(1) }).parse(request.body);
      const usuarioId = (request as any).usuario?.id ?? null;

      const evento = await prisma.evento.findUnique({ where: { id: eventoId }, select: { id: true, status: true } });
      if (!evento) return reply.status(404).send({ error: 'Evento não encontrado', statusCode: 404 });

      const statusPermitidos = ['PRE_VENDA', 'INSCRICOES_ABERTAS', 'ULTIMAS_UNIDADES'];
      if (!statusPermitidos.includes(evento.status)) {
        return reply.status(400).send({ error: 'Evento não está aberto para inscrições', statusCode: 400 });
      }

      const expiraEm = new Date(Date.now() + env.TEMPO_RESERVA_MINUTOS * 60_000);

      const pedido = await prisma.pedido.create({
        data: {
          eventoId,
          compradorId: usuarioId,
          expiraEm,
        },
        include: { evento: { select: { slug: true } } },
      });

      // Definir cookie de ownership.
      // Nota de segurança: httpOnly: false (desvio intencional da spec original) permite que o
      // frontend leia o pedidoId via document.cookie para restaurar o carrinho após refresh.
      // CSRF é mitigado por SameSite=Lax. O risco XSS é aceito: o cookie é um ID opaco que
      // só é válido para acessar o próprio carrinho do usuário — sem privilegios elevados.
      const cookieName = nomeCookiePedido(pedido.evento.slug);
      reply.setCookie(cookieName, pedido.id, {
        httpOnly: false,
        secure: env.COOKIE_SECURE,
        sameSite: 'lax',
        path: '/',
        expires: expiraEm,
      });

      return reply.status(201).send({ pedidoId: pedido.id, expiraEm: pedido.expiraEm, eventoSlug: pedido.evento.slug });
    }
  );
```

- [ ] **Step 2.3: Implementar GET /pedidos/:pedidoId**

```typescript
  /**
   * GET /api/pedidos/:pedidoId
   * Retorna pedido com inscrições, totais e status.
   */
  app.get(
    '/:pedidoId',
    { preHandler: [optionalAuthMiddleware] },
    async (request, reply) => {
      const { pedidoId } = request.params as { pedidoId: string };
      const usuarioId = (request as any).usuario?.id ?? null;

      const pedido = await prisma.pedido.findUnique({
        where: { id: pedidoId },
        include: {
          inscricoes: {
            where: { status: { notIn: ['CANCELADA', 'EXPIRADA'] } },
            select: {
              id: true, nomeAtleta: true, email: true, cpf: true,
              categoriaId: true, valorInscricao: true, valorDesconto: true,
              valorExtras: true, valorFinal: true, status: true,
              kitId: true, tamanhoKit: true,
              categoria: { select: { id: true, nome: true, distancia: true } },
            },
          },
          pagamento: { select: { id: true, status: true, metodoPagamento: true, pixQrCode: true, pixQrCodeBase64: true, pixCopiaECola: true, pixExpiresEm: true, valor: true } },
        },
      });

      if (!pedido) return reply.status(404).send({ error: 'Pedido não encontrado', statusCode: 404 });

      // Validar propriedade: cookie para guests, compradorId para logados
      if (usuarioId) {
        if (pedido.compradorId && pedido.compradorId !== usuarioId) {
          return reply.status(403).send({ error: 'Acesso negado', statusCode: 403 });
        }
      } else {
        // Guest: exigir cookie cp_pedido_{slug}
        if (!await validarCookiePedido(request, reply, pedidoId)) return;
      }

      if (pedido.status === 'EXPIRADO' || (pedido.expiraEm && pedido.expiraEm < new Date() && pedido.status === 'RASCUNHO')) {
        return reply.status(410).send({ error: 'Pedido expirado', statusCode: 410 });
      }

      return reply.send(pedido);
    }
  );
```

- [ ] **Step 2.4: Implementar POST /pedidos/:pedidoId/adicionar-inscricao**

```typescript
  /**
   * POST /api/pedidos/:pedidoId/adicionar-inscricao
   * Valida beneficiário, reserva vaga e adiciona inscrição ao pedido.
   */
  app.post(
    '/:pedidoId/adicionar-inscricao',
    { preHandler: [optionalAuthMiddleware], config: { rateLimit: { max: 20, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const { pedidoId } = request.params as { pedidoId: string };
      const body = adicionarInscricaoSchema.parse(request.body);
      const usuarioId = (request as any).usuario?.id ?? null;

      // ── Validar ownership via cookie ──────────────────────────────────────
      if (!await validarCookiePedido(request, reply, pedidoId)) return;

      // ── Validar pedido ────────────────────────────────────────────────────
      const pedido = await prisma.pedido.findUnique({
        where: { id: pedidoId },
        include: { evento: { select: { id: true, status: true, idadeMinima: true, permiteIdoso: true, titulo: true } } },
      });
      if (!pedido) return reply.status(404).send({ error: 'Pedido não encontrado', statusCode: 404 });
      if (pedido.status !== 'RASCUNHO') {
        return reply.status(400).send({ error: 'Pedido não está em rascunho', statusCode: 400 });
      }
      if (pedido.expiraEm && pedido.expiraEm < new Date()) {
        return reply.status(400).send({ error: 'Pedido expirado', code: 'PEDIDO_EXPIRADO', statusCode: 400 });
      }

      // ── Validar CPF ───────────────────────────────────────────────────────
      const cpfLimpo = body.beneficiario.cpf.replace(/\D/g, '');
      if (!validarCPF(cpfLimpo)) {
        return reply.status(400).send({ error: 'CPF inválido', statusCode: 400 });
      }
      if (await isCpfBanned(cpfLimpo)) {
        return reply.status(403).send({ error: 'Não foi possível prosseguir com a inscrição.', statusCode: 403 });
      }

      // ── Validar idade ─────────────────────────────────────────────────────
      const idade = calcularIdade(body.beneficiario.dataNascimento);
      const idadeMinEvento = pedido.evento.idadeMinima ?? 18;
      if (idade < idadeMinEvento) {
        return reply.status(400).send({ error: `Idade mínima para este evento é ${idadeMinEvento} anos.`, statusCode: 400 });
      }

      // ── Validar categoria ─────────────────────────────────────────────────
      const categoria = await prisma.categoria.findFirst({
        where: { id: body.categoriaId, eventoId: pedido.eventoId, ativo: true },
      });
      if (!categoria) return reply.status(404).send({ error: 'Categoria não encontrada ou inativa', statusCode: 404 });
      if (categoria.idadeMinima && idade < categoria.idadeMinima) {
        return reply.status(400).send({ error: `Esta categoria exige idade mínima de ${categoria.idadeMinima} anos.`, statusCode: 400 });
      }
      if (categoria.idadeMaxima && idade > categoria.idadeMaxima) {
        return reply.status(400).send({ error: `Esta categoria exige idade máxima de ${categoria.idadeMaxima} anos.`, statusCode: 400 });
      }

      // ── Resolver/criar usuário do beneficiário ────────────────────────────
      let benefUsuario = await prisma.usuario.findUnique({
        where: { email: body.beneficiario.email },
        select: { id: true, cpf: true, status: true, senha: true },
      });

      let contaNova = false;
      if (!benefUsuario) {
        const cpfExiste = await prisma.usuario.findUnique({ where: { cpf: cpfLimpo } });
        if (cpfExiste) {
          return reply.status(409).send({
            error: 'CPF já cadastrado com outro email.',
            code: 'CPF_DUPLICADO',
            statusCode: 409,
          });
        }
        benefUsuario = await prisma.usuario.create({
          data: {
            email: body.beneficiario.email,
            nome: body.beneficiario.nome,
            cpf: cpfLimpo,
            telefone: body.beneficiario.telefone,
            dataNascimento: body.beneficiario.dataNascimento,
            sexo: body.beneficiario.sexo === 'NAO_INFORMAR' ? null : body.beneficiario.sexo,
            cidade: body.beneficiario.cidade,
            estado: body.beneficiario.estado.toUpperCase(),
            status: 'ATIVO',
            tipo: 'ATLETA',
          },
          select: { id: true, cpf: true, status: true, senha: true },
        });
        contaNova = true;
      } else {
        if (benefUsuario.cpf !== cpfLimpo) {
          return reply.status(409).send({ error: 'CPF não corresponde ao cadastrado para este email.', code: 'CPF_DIVERGENTE', statusCode: 409 });
        }
        if (benefUsuario.status !== 'ATIVO') {
          return reply.status(403).send({ error: 'Conta bloqueada. Entre em contato com o suporte.', statusCode: 403 });
        }
      }

      const benefUsuarioId = benefUsuario.id;

      // ── Verificar duplicata no evento/categoria ───────────────────────────
      const inscricaoExistente = await prisma.inscricao.findFirst({
        where: {
          usuarioId: benefUsuarioId,
          eventoId: pedido.eventoId,
          categoriaId: body.categoriaId,
          status: { in: ['RESERVADA', 'PENDENTE_PAGAMENTO', 'AGUARDANDO_CONFIRMACAO', 'CONFIRMADA'] },
        },
      });
      if (inscricaoExistente) {
        return reply.status(409).send({
          error: 'Este participante já possui inscrição ativa nesta categoria.',
          code: 'INSCRICAO_DUPLICADA',
          statusCode: 409,
        });
      }

      // ── Validar disponibilidade ───────────────────────────────────────────
      const disponibilidade = await reservationService.verificarDisponibilidade(body.categoriaId);
      if (!disponibilidade.disponivel) {
        return reply.status(400).send({ error: 'Categoria sem vagas disponíveis', statusCode: 400 });
      }

      // ── Validar kit ───────────────────────────────────────────────────────
      let kitId: string | null = null;
      if (body.kitId) {
        const kit = await prisma.kit.findFirst({
          where: { id: body.kitId, eventoId: pedido.eventoId },
          select: { id: true, quantidade: true, quantidadeUsada: true },
        });
        if (!kit) return reply.status(404).send({ error: 'Kit não encontrado.', statusCode: 404 });
        if (kit.quantidade !== null && kit.quantidadeUsada >= kit.quantidade) {
          return reply.status(400).send({ error: 'Kit esgotado.', statusCode: 400 });
        }
        kitId = kit.id;
      }

      // ── Calcular extras ───────────────────────────────────────────────────
      let valorExtras = 0;
      const extrasComDetalhes: { itemId: string; nome: string; tamanho?: string; preco: number }[] = [];
      for (const extra of body.extrasSelecao) {
        const item = await prisma.itemKit.findUnique({ where: { id: extra.itemId } });
        if (!item) continue;
        const preco = item.preco ?? 0;
        extrasComDetalhes.push({ itemId: item.id, nome: item.nome, tamanho: extra.tamanho, preco });
        valorExtras += preco;
      }

      // ── Reservar vaga atomicamente ────────────────────────────────────────
      const vagaReservada = await reservationService.reservarVagaAtomica(body.categoriaId);
      if (!vagaReservada) {
        return reply.status(400).send({ error: 'Não foi possível reservar vaga. Tente novamente.', statusCode: 400 });
      }

      // ── Criar inscrição + atualizar pedido em transação ───────────────────
      try {
        await prisma.$transaction(async (tx) => {
          // Limpar inscrições inativas anteriores (libera unique constraint)
          await tx.inscricao.deleteMany({
            where: {
              usuarioId: benefUsuarioId,
              eventoId: pedido.eventoId,
              categoriaId: body.categoriaId,
              status: { in: ['CANCELADA', 'EXPIRADA', 'REEMBOLSADA'] },
            },
          });

          const valorInscricao = categoria.valor;
          const { valorFinal } = calcularTotais({ valorInscricao, valorDesconto: 0, valorExtras });

          const novaInscricao = await tx.inscricao.create({
            data: {
              usuarioId: benefUsuarioId,
              eventoId: pedido.eventoId,
              categoriaId: body.categoriaId,
              pedidoId,
              nomeAtleta: body.beneficiario.nome,
              cpf: cpfLimpo,
              email: body.beneficiario.email,
              telefone: body.beneficiario.telefone,
              dataNascimento: body.beneficiario.dataNascimento,
              sexo: body.beneficiario.sexo === 'NAO_INFORMAR' ? 'NAO_INFORMAR' : body.beneficiario.sexo,
              cidade: body.beneficiario.cidade,
              estado: body.beneficiario.estado.toUpperCase(),
              kitId,
              tamanhoKit: body.kitSelecoes ? null : null, // tamanho vem do kitSelecoes por item
              valorInscricao,
              valorDesconto: 0,
              valorExtras,
              extrasJson: extrasComDetalhes.length > 0 ? extrasComDetalhes : undefined,
              valorFinal,
              valorTaxaServico: 0,
              status: 'RESERVADA',
              reservaExpiraEm: null, // gerenciado pelo Pedido
            },
          });

          // Kit obrigatório
          if (kitId) {
            await tx.kit.update({ where: { id: kitId }, data: { quantidadeUsada: { increment: 1 } } });
            const itensObrigatorios = await tx.itemKit.findMany({
              where: { kitId, isOpcional: false },
              select: { id: true, temTamanhos: true },
            });
            for (const item of itensObrigatorios) {
              const tamanho = body.kitSelecoes?.[item.id] ?? null;
              await tx.inscricaoItemKit.upsert({
                where: { inscricaoId_itemKitId: { inscricaoId: novaInscricao.id, itemKitId: item.id } },
                create: { inscricaoId: novaInscricao.id, itemKitId: item.id, tamanho: item.temTamanhos ? tamanho : null },
                update: {},
              });
            }
          }

          // Extras opcionais
          for (const extra of extrasComDetalhes) {
            await tx.inscricaoItemKit.upsert({
              where: { inscricaoId_itemKitId: { inscricaoId: novaInscricao.id, itemKitId: extra.itemId } },
              create: { inscricaoId: novaInscricao.id, itemKitId: extra.itemId, tamanho: extra.tamanho ?? null },
              update: {},
            });
            await tx.itemKit.updateMany({ where: { id: extra.itemId }, data: { quantidadeUsada: { increment: 1 } } });
          }

          // Associar compradorId se usuário logado e pedido ainda não tem comprador
          if (usuarioId && !pedido.compradorId) {
            await tx.pedido.update({ where: { id: pedidoId }, data: { compradorId: usuarioId } });
          }

          // Recalcular totais dentro da transação para garantir consistência
          await recalcularTotaisPedido(pedidoId, tx);
        }, { maxWait: 30000, timeout: 30000 });
      } catch (err: any) {
        // Best-effort: liberar vaga reservada; ignora falha para não esconder o erro original
        await reservationService.liberarVagaReservada(body.categoriaId).catch(() => {});
        if (err?.code === 'P2002') {
          return reply.status(409).send({ error: 'Inscrição duplicada.', code: 'INSCRICAO_DUPLICADA', statusCode: 409 });
        }
        throw err;
      }

      // Retornar pedido atualizado
      const pedidoAtualizado = await prisma.pedido.findUnique({
        where: { id: pedidoId },
        include: {
          inscricoes: {
            where: { status: { notIn: ['CANCELADA', 'EXPIRADA'] } },
            select: { id: true, nomeAtleta: true, categoriaId: true, valorFinal: true, status: true, categoria: { select: { nome: true, distancia: true } } },
          },
        },
      });

      return reply.status(201).send(pedidoAtualizado);
    }
  );
```

- [ ] **Step 2.5: Implementar DELETE /pedidos/:pedidoId/inscricoes/:inscricaoId**

```typescript
  /**
   * DELETE /api/pedidos/:pedidoId/inscricoes/:inscricaoId
   * Remove inscrição do carrinho, libera vaga e kit.
   */
  app.delete(
    '/:pedidoId/inscricoes/:inscricaoId',
    { preHandler: [optionalAuthMiddleware] },
    async (request, reply) => {
      const { pedidoId, inscricaoId } = request.params as { pedidoId: string; inscricaoId: string };
      const usuarioId = (request as any).usuario?.id ?? null;

      if (!await validarCookiePedido(request, reply, pedidoId)) return;

      const pedido = await prisma.pedido.findUnique({ where: { id: pedidoId }, select: { compradorId: true, status: true } });
      if (!pedido) return reply.status(404).send({ error: 'Pedido não encontrado', statusCode: 404 });
      if (pedido.status !== 'RASCUNHO') {
        return reply.status(400).send({ error: 'Pedido não está em rascunho', statusCode: 400 });
      }

      const inscricao = await prisma.inscricao.findFirst({
        where: { id: inscricaoId, pedidoId },
        select: { id: true, categoriaId: true, kitId: true, status: true },
      });
      if (!inscricao) return reply.status(404).send({ error: 'Inscrição não encontrada no pedido', statusCode: 404 });
      if (!['RESERVADA', 'PENDENTE_PAGAMENTO'].includes(inscricao.status)) {
        return reply.status(400).send({ error: 'Inscrição não pode ser removida', statusCode: 400 });
      }

      await prisma.$transaction(async (tx) => {
        await tx.inscricao.update({
          where: { id: inscricaoId },
          data: { status: 'CANCELADA', canceladaEm: new Date() },
        });
        await reservationService.liberarVagaReservada(inscricao.categoriaId, tx);
        if (inscricao.kitId) {
          await tx.kit.update({ where: { id: inscricao.kitId }, data: { quantidadeUsada: { decrement: 1 } } });
        }
        await tx.inscricaoItemKit.deleteMany({ where: { inscricaoId } });
        await recalcularTotaisPedido(pedidoId, tx);
      });

      const pedidoAtualizado = await prisma.pedido.findUnique({
        where: { id: pedidoId },
        include: {
          inscricoes: {
            where: { status: { notIn: ['CANCELADA', 'EXPIRADA'] } },
            select: { id: true, nomeAtleta: true, categoriaId: true, valorFinal: true, status: true, categoria: { select: { nome: true, distancia: true } } },
          },
        },
      });

      return reply.send(pedidoAtualizado);
    }
  );
```

- [ ] **Step 2.6: Implementar POST/DELETE /pedidos/:pedidoId/cupom**

```typescript
  /**
   * POST /api/pedidos/:pedidoId/cupom
   * Aplica cupom ao pedido (NÃO incrementa quantidadeUsada aqui).
   */
  app.post(
    '/:pedidoId/cupom',
    { preHandler: [optionalAuthMiddleware] },
    async (request, reply) => {
      const { pedidoId } = request.params as { pedidoId: string };
      const { codigo } = z.object({ codigo: z.string().min(1) }).parse(request.body);
      const usuarioId = (request as any).usuario?.id ?? null;

      if (!await validarCookiePedido(request, reply, pedidoId)) return;

      const pedido = await prisma.pedido.findUnique({
        where: { id: pedidoId },
        select: { compradorId: true, status: true, expiraEm: true, eventoId: true, valorBruto: true },
      });
      if (!pedido) return reply.status(404).send({ error: 'Pedido não encontrado', statusCode: 404 });
      if (pedido.status !== 'RASCUNHO') {
        return reply.status(400).send({ error: 'Pedido não está em rascunho', statusCode: 400 });
      }

      const agora = new Date();
      const cupom = await prisma.cupom.findFirst({
        where: {
          codigo: codigo.toUpperCase(),
          ativo: true,
          OR: [{ eventoId: pedido.eventoId }, { eventoId: null }],
        },
      });

      if (!cupom) return reply.status(404).send({ error: 'Cupom inválido ou não encontrado', statusCode: 404 });

      const fimDoDia = new Date(cupom.dataFim);
      fimDoDia.setUTCHours(23, 59, 59, 999);
      if (agora < cupom.dataInicio || agora > fimDoDia) {
        return reply.status(400).send({ error: 'Cupom fora do período de validade', statusCode: 400 });
      }
      if (cupom.quantidadeTotal && cupom.quantidadeUsada >= cupom.quantidadeTotal) {
        return reply.status(400).send({ error: 'Cupom esgotado', statusCode: 400 });
      }
      if (cupom.valorMinimo && pedido.valorBruto < cupom.valorMinimo) {
        return reply.status(400).send({ error: `Valor mínimo para este cupom é R$ ${(cupom.valorMinimo / 100).toFixed(2)}`, statusCode: 400 });
      }
      if (cupom.primeiraCompra && pedido.compradorId) {
        // Verificar se o comprador já teve algum pedido CONFIRMADO antes
        const comprasAnteriores = await prisma.pedido.count({
          where: { compradorId: pedido.compradorId, status: 'CONFIRMADO' },
        });
        if (comprasAnteriores > 0) {
          return reply.status(400).send({ error: 'Este cupom é válido apenas para a primeira compra', statusCode: 400 });
        }
      }

      await prisma.pedido.update({ where: { id: pedidoId }, data: { cupomId: cupom.id } });
      await recalcularTotaisPedido(pedidoId);

      const pedidoAtualizado = await prisma.pedido.findUnique({ where: { id: pedidoId } });
      return reply.send(pedidoAtualizado);
    }
  );

  /**
   * DELETE /api/pedidos/:pedidoId/cupom
   * Remove cupom do pedido.
   */
  app.delete(
    '/:pedidoId/cupom',
    { preHandler: [optionalAuthMiddleware] },
    async (request, reply) => {
      const { pedidoId } = request.params as { pedidoId: string };

      if (!await validarCookiePedido(request, reply, pedidoId)) return;

      const pedido = await prisma.pedido.findUnique({ where: { id: pedidoId }, select: { compradorId: true, status: true } });
      if (!pedido) return reply.status(404).send({ error: 'Pedido não encontrado', statusCode: 404 });
      if (pedido.status !== 'RASCUNHO') {
        return reply.status(400).send({ error: 'Pedido não está em rascunho', statusCode: 400 });
      }

      await prisma.pedido.update({ where: { id: pedidoId }, data: { cupomId: null } });
      await recalcularTotaisPedido(pedidoId);

      const pedidoAtualizado = await prisma.pedido.findUnique({ where: { id: pedidoId } });
      return reply.send(pedidoAtualizado);
    }
  );
```

- [ ] **Step 2.7: Implementar POST /pedidos/:pedidoId/checkout**

```typescript
  /**
   * POST /api/pedidos/:pedidoId/checkout
   * Confirma o pedido e cria o pagamento (PIX ou Cartão).
   */
  app.post(
    '/:pedidoId/checkout',
    { preHandler: [optionalAuthMiddleware], config: { rateLimit: { max: 5, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const { pedidoId } = request.params as { pedidoId: string };
      const body = checkoutSchema.parse(request.body);

      if (!await validarCookiePedido(request, reply, pedidoId)) return;

      const pedido = await prisma.pedido.findUnique({
        where: { id: pedidoId },
        include: {
          inscricoes: {
            where: { status: 'RESERVADA' },
            select: { id: true, nomeAtleta: true, email: true, cpf: true, categoriaId: true, valorFinal: true },
          },
          evento: { select: { titulo: true, slug: true } },
          cupom: { select: { id: true, quantidadeUsada: true } },
        },
      });

      if (!pedido) return reply.status(404).send({ error: 'Pedido não encontrado', statusCode: 404 });
      if (pedido.status !== 'RASCUNHO') {
        return reply.status(400).send({ error: 'Pedido já foi processado', statusCode: 400 });
      }
      if (!pedido.expiraEm || pedido.expiraEm < new Date()) {
        return reply.status(400).send({ error: 'Pedido expirado', code: 'PEDIDO_EXPIRADO', statusCode: 400 });
      }
      if (pedido.inscricoes.length === 0) {
        return reply.status(400).send({ error: 'Pedido não tem inscrições', statusCode: 400 });
      }

      // Para PIX: estender expiraEm para 30 minutos para coincidir com o QR
      const pixExpiraEm = new Date(Date.now() + 30 * 60_000);
      const primeiroBenef = pedido.inscricoes[0];

      // Transação atômica: status → AGUARDANDO_PAGAMENTO + cupom++
      await prisma.$transaction(async (tx) => {
        await tx.pedido.update({
          where: { id: pedidoId },
          data: {
            status: 'AGUARDANDO_PAGAMENTO',
            expiraEm: body.metodoPagamento === 'PIX' ? pixExpiraEm : pedido.expiraEm,
          },
        });
        if (pedido.cupom) {
          await tx.cupom.update({
            where: { id: pedido.cupom.id },
            data: { quantidadeUsada: { increment: 1 } },
          });
        }
      });

      const descricao = `${pedido.evento.titulo} — ${pedido.inscricoes.length} ingresso(s)`;

      // ── PIX ───────────────────────────────────────────────────────────────
      if (body.metodoPagamento === 'PIX') {
        let pixResult;
        let pixFalhou = false;
        for (let tentativa = 1; tentativa <= 3; tentativa++) {
          try {
            pixResult = await paymentService.criarPagamentoPix({
              inscricaoId: pedidoId, // pedidoId usado como external_reference no MP (webhook usa mercadopagoId para lookup, não external_reference)
              valorCentavos: pedido.valorFinal,
              email: primeiroBenef.email,
              cpf: primeiroBenef.cpf,
              nomeCompleto: primeiroBenef.nomeAtleta,
              descricao,
              vencimento: pixExpiraEm,
            });
            break;
          } catch {
            if (tentativa === 3) pixFalhou = true;
            else await new Promise(r => setTimeout(r, 2000));
          }
        }

        if (pixFalhou || !pixResult) {
          // Reverter para RASCUNHO (e reverter cupom)
          await prisma.$transaction(async (tx) => {
            await tx.pedido.update({ where: { id: pedidoId }, data: { status: 'RASCUNHO', expiraEm: pedido.expiraEm } });
            if (pedido.cupom) {
              await tx.cupom.update({ where: { id: pedido.cupom.id }, data: { quantidadeUsada: { decrement: 1 } } });
            }
          });
          return reply.status(500).send({ error: 'Não foi possível gerar o PIX. Tente novamente.', code: 'PIX_FALHOU', statusCode: 500 });
        }

        const pagamento = await prisma.pagamento.create({
          data: {
            pedidoId,
            mercadopagoId: pixResult.mercadopagoId,
            valor: pedido.valorFinal,
            valorLiquido: pedido.valorFinal,
            metodoPagamento: 'PIX',
            status: 'PENDENTE',
            pixQrCode: pixResult.qrCode,
            pixQrCodeBase64: pixResult.qrCodeBase64,
            pixCopiaECola: pixResult.copiaECola,
            pixExpiresEm: pixResult.vencimento,
            expiresEm: pixResult.vencimento,
          },
        });

        return reply.status(201).send({
          pagamentoId: pagamento.id,
          status: pagamento.status,
          expiraEm: pixExpiraEm,
          pix: {
            qrCode: pagamento.pixQrCode,
            qrCodeBase64: pagamento.pixQrCodeBase64,
            copiaECola: pagamento.pixCopiaECola,
            vencimento: pagamento.pixExpiresEm,
            valorCentavos: pagamento.valor,
          },
        });
      }

      // ── Cartão ────────────────────────────────────────────────────────────
      if (body.metodoPagamento === 'CARTAO_CREDITO') {
        if (!body.tokenCartao) {
          return reply.status(400).send({ error: 'tokenCartao é obrigatório para cartão de crédito', statusCode: 400 });
        }

        const cartaoResult = await paymentService.criarPagamentoCartao({
          inscricaoId: pedidoId,
          valorCentavos: pedido.valorFinal,
          email: primeiroBenef.email,
          cpf: primeiroBenef.cpf,
          nomeCompleto: primeiroBenef.nomeAtleta,
          token: body.tokenCartao,
          parcelas: body.parcelas,
          descricao,
        });

        const pagamento = await prisma.pagamento.create({
          data: {
            pedidoId,
            mercadopagoId: cartaoResult.mercadopagoId,
            valor: pedido.valorFinal,
            valorLiquido: pedido.valorFinal,
            metodoPagamento: 'CARTAO_CREDITO',
            status: cartaoResult.aprovado ? 'APROVADO' : (cartaoResult.pendingChallenge ? 'PROCESSANDO' : 'RECUSADO'),
            cartaoUltimosDigitos: cartaoResult.cartaoUltimosDigitos,
            cartaoBandeira: cartaoResult.cartaoBandeira,
          },
        });

        return reply.status(201).send({
          pagamentoId: pagamento.id,
          status: pagamento.status,
          aprovado: cartaoResult.aprovado,
          pendingChallenge: cartaoResult.pendingChallenge,
          externalResourceUrl: cartaoResult.externalResourceUrl,
          creq: cartaoResult.creq,
        });
      }

      return reply.status(400).send({ error: 'Método de pagamento inválido', statusCode: 400 });
    }
  );

} // fim pedidosRoutes
```

- [ ] **Step 2.8: Verificar compilação TypeScript**

```bash
cd BackEnd && npx tsc --noEmit 2>&1 | head -30
```

Expected: sem erros (ou apenas erros pré-existentes não relacionados ao novo arquivo).

- [ ] **Step 2.9: Commit**

```bash
git add BackEnd/src/modules/pedidos/pedidos.routes.ts
git commit -m "feat: add pedidos.routes.ts with cart and checkout endpoints"
```

---

## Task 3: Registrar Módulo Pedidos em `app.ts`

**Files:**
- Modify: `BackEnd/src/app.ts`

- [ ] **Step 3.1: Adicionar import e registro da rota**

Em `BackEnd/src/app.ts`, adicionar import junto aos demais módulos:

```typescript
import { pedidosRoutes } from './modules/pedidos/pedidos.routes.js';
```

Adicionar registro das rotas após `app.register(enriquecimentoRoutes, ...)`:

```typescript
app.register(pedidosRoutes, { prefix: '/api/pedidos' });
```

- [ ] **Step 3.2: Verificar compilação**

```bash
cd BackEnd && npx tsc --noEmit 2>&1 | head -20
```

- [ ] **Step 3.3: Commit**

```bash
git add BackEnd/src/app.ts
git commit -m "feat: register pedidos module in app"
```

---

## Task 4: `webhook.worker.ts` — Branch para Pedido

**Files:**
- Modify: `BackEnd/src/workers/webhook.worker.ts`

- [ ] **Step 4.1: Atualizar include do findUnique para incluir pedido**

No início da função `processarJob`, o `prisma.pagamento.findUnique` atualmente inclui apenas `inscricao`. Modificar para incluir também `pedido`:

```typescript
const pagamento = await prisma.pagamento.findUnique({
  where: { mercadopagoId: job.mercadopagoId },
  include: {
    inscricao: {
      select: {
        id: true, categoriaId: true, eventoId: true, status: true,
        email: true, nomeAtleta: true, usuarioId: true,
        evento: { select: { titulo: true } },
      },
    },
    pedido: {
      include: {
        inscricoes: {
          where: { status: { in: ['RESERVADA', 'PENDENTE_PAGAMENTO', 'AGUARDANDO_CONFIRMACAO'] } },
          select: {
            id: true, categoriaId: true, eventoId: true,
            email: true, nomeAtleta: true, usuarioId: true,
          },
        },
        evento: { select: { id: true, titulo: true } },
      },
    },
  },
});
```

- [ ] **Step 4.2: Adicionar branch pedidoId na aprovação (before a linha `if (mpStatus === 'approved' && ...)`)**

No início do bloco de processamento (após o check de null do pagamento), adicionar a branch do pedido ANTES do bloco de aprovação legado existente:

```typescript
// ── NOVO FLUXO: Pedido com múltiplas inscrições ────────────────────────────
if (pagamento.pedidoId && pagamento.pedido) {
  // Hoist pedido para que fique disponível em todos os branches (approved, cancelled, rejected)
  const pedido = pagamento.pedido;
  if (mpStatus === 'approved') {
    console.log(`[WebhookWorker] Confirmando Pedido ${pedido.id} com ${pedido.inscricoes.length} inscrição(ões)`);

    await prisma.$transaction(async (tx) => {
      await tx.pagamento.update({
        where: { id: pagamento.id },
        data: { status: 'APROVADO', gatewayStatus: mpStatus, pagamentoEm: job.payload?.dateApproved ? new Date(job.payload.dateApproved) : new Date(), webhookProcessadoEm: new Date() },
      });

      for (const inscricao of pedido.inscricoes) {
        await tx.inscricao.update({
          where: { id: inscricao.id },
          data: { status: 'CONFIRMADA', confirmadaEm: new Date() },
        });
        await reservationService.confirmarInscricao(inscricao.categoriaId, tx);
      }

      await tx.pedido.update({ where: { id: pedido.id }, data: { status: 'CONFIRMADO' } });
    });

    invalidarCacheRelatorio(pedido.evento.id);

    // Número de peito e emails por inscrição
    for (const inscricao of pedido.inscricoes) {
      const numeroPeito = await numeroPeitoService.gerarNumero(inscricao.id, pedido.evento.id).catch(() => null);

      // Verificar se conta nova (sem senha)
      const usuario = await prisma.usuario.findUnique({
        where: { id: inscricao.usuarioId },
        select: { senha: true },
      });
      const contaNova = !usuario?.senha;

      const dedupeKey = `${contaNova ? 'INSCRICAO_CONFIRMADA_NOVA_CONTA' : 'INSCRICAO_CONFIRMADA'}:${inscricao.id}`;
      const jobExiste = await prisma.emailJob.findUnique({ where: { dedupeKey } });
      if (!jobExiste) {
        if (contaNova) {
          const linkDefinirSenha = await criarTokenMagicLink(
            inscricao.usuarioId,
            `/atleta/inscricoes/${inscricao.id}`
          );
          await prisma.emailJob.create({
            data: {
              type: 'INSCRICAO_CONFIRMADA_NOVA_CONTA',
              to: inscricao.email,
              dedupeKey,
              payloadJson: {
                nome: inscricao.nomeAtleta,
                nomeEvento: pedido.evento.titulo,
                numeroPeito,
                linkDefinirSenha,
              },
            },
          });
        } else {
          const linkAcesso = await criarTokenMagicLink(inscricao.usuarioId, `/atleta/inscricoes/${inscricao.id}`);
          await prisma.emailJob.create({
            data: {
              type: 'INSCRICAO_CONFIRMADA',
              to: inscricao.email,
              dedupeKey,
              payloadJson: {
                nome: inscricao.nomeAtleta,
                nomeEvento: pedido.evento.titulo,
                numeroPeito,
                linkAcesso,
              },
            },
          });
        }
      }
    }
  } else if (['cancelled', 'rejected'].includes(mpStatus)) {
    // Reverter pedido e inscrições
    await prisma.$transaction(async (tx) => {
      await tx.pagamento.update({ where: { id: pagamento.id }, data: { status: mpStatus === 'cancelled' ? 'CANCELADO' : 'RECUSADO', gatewayStatus: mpStatus, webhookProcessadoEm: new Date() } });
      for (const inscricao of pedido.inscricoes) {
        await tx.inscricao.update({ where: { id: inscricao.id }, data: { status: 'CANCELADA', canceladaEm: new Date() } });
        await reservationService.liberarVagaReservada(inscricao.categoriaId, tx);
      }
      await tx.pedido.update({ where: { id: pagamento.pedido!.id }, data: { status: 'CANCELADO' } });
    });
  }
}
// ── FLUXO LEGADO: inscrição individual ────────────────────────────────────
else if (pagamento.inscricaoId && pagamento.inscricao) {
  // ... (código existente sem alteração) ...
```

**Importante:** envolver o bloco legado existente em `else if (pagamento.inscricaoId && pagamento.inscricao)` e adicionar verificação de null:

Alterar:
```typescript
if (mpStatus === 'approved' && ['RESERVADA', 'PENDENTE_PAGAMENTO', 'AGUARDANDO_CONFIRMACAO'].includes(pagamento.inscricao.status)) {
```
Para:
```typescript
if (mpStatus === 'approved' && pagamento.inscricao && ['RESERVADA', 'PENDENTE_PAGAMENTO', 'AGUARDANDO_CONFIRMACAO'].includes(pagamento.inscricao.status)) {
```

E os outros blocos `else if` devem checar `pagamento.inscricao` antes de acessar `.status`.

- [ ] **Step 4.3: Atualizar WebhookLog para aceitar pedidoId nulo**

No `prisma.webhookLog.create` ao final do processamento, o `inscricaoId` pode ser null agora:

```typescript
prisma.webhookLog.create({
  data: {
    externalId: job.mercadopagoId,
    eventType: 'payment',
    mpStatus,
    durationMs: Date.now() - startedAt,
    isDuplicate: false,
    result: 'processed',
    pagamentoId: pagamento.id,
    inscricaoId: pagamento.inscricaoId ?? null,  // pode ser null para pedido
  },
}).catch(() => {});
```

- [ ] **Step 4.4: Verificar compilação**

```bash
cd BackEnd && npx tsc --noEmit 2>&1 | head -30
```

- [ ] **Step 4.5: Commit**

```bash
git add BackEnd/src/workers/webhook.worker.ts
git commit -m "feat: webhook.worker — add pedido confirmation branch"
```

---

## Task 5: `expiration.worker.ts` — Expiração de Pedido + Filtro de Inscrições

**Files:**
- Modify: `BackEnd/src/workers/expiration.worker.ts`

- [ ] **Step 5.1: Adicionar filtro `reservaExpiraEm: { not: null }` em `expirarReservas()`**

Localizar a query `prisma.inscricao.findMany` dentro de `expirarReservas()` e adicionar o filtro:

```typescript
// ANTES:
const inscricoesExpiradas = await prisma.inscricao.findMany({
  where: {
    status: { in: ['RESERVADA', 'PENDENTE_PAGAMENTO'] },
    reservaExpiraEm: { lt: new Date() }
  },

// DEPOIS:
const inscricoesExpiradas = await prisma.inscricao.findMany({
  where: {
    status: { in: ['RESERVADA', 'PENDENTE_PAGAMENTO'] },
    reservaExpiraEm: { not: null, lt: new Date() },  // ignora inscrições de Pedido (reservaExpiraEm = null)
  },
```

- [ ] **Step 5.2: Adicionar `expirarPagamentosPix()` proteção para pedidos**

Em `expirarPagamentosPix()`, a query que cancela inscrições por PIX expirado usa `pagamentos: { some: ... }`. Inscrições de Pedido não têm pagamentos diretos, então isso não as afeta. Sem alteração necessária aqui.

- [ ] **Step 5.3: Adicionar nova função `expirarPedidos()`**

Adicionar após a função `expirarOfertasFila()`:

```typescript
/**
 * Expirar Pedidos em RASCUNHO ou AGUARDANDO_PAGAMENTO com expiraEm < now().
 * Cancela todas as inscrições ativas do pedido e libera vagas.
 */
async function expirarPedidos(): Promise<number> {
  try {
    const pedidosExpirados = await prisma.pedido.findMany({
      where: {
        status: { in: ['RASCUNHO', 'AGUARDANDO_PAGAMENTO'] },
        expiraEm: { lt: new Date() },
      },
      include: {
        inscricoes: {
          where: { status: { in: ['RESERVADA', 'PENDENTE_PAGAMENTO'] } },
          select: { id: true, categoriaId: true, kitId: true },
        },
        pagamento: { select: { id: true, status: true } },
      },
    });

    if (pedidosExpirados.length === 0) return 0;

    console.log(`[Worker] Expirando ${pedidosExpirados.length} pedido(s)`);

    for (const pedido of pedidosExpirados) {
      try {
        await prisma.$transaction(async (tx) => {
          // Expirar inscrições ativas do pedido
          if (pedido.inscricoes.length > 0) {
            await tx.inscricao.updateMany({
              where: { pedidoId: pedido.id, status: { in: ['RESERVADA', 'PENDENTE_PAGAMENTO'] } },
              data: { status: 'EXPIRADA' },
            });

            // Liberar vagas por categoria (uma atualização por categoria única)
            const categorias = [...new Set(pedido.inscricoes.map(i => i.categoriaId))];
            for (const categoriaId of categorias) {
              const count = pedido.inscricoes.filter(i => i.categoriaId === categoriaId).length;
              await tx.categoria.update({
                where: { id: categoriaId },
                data: { vagasReservadasAtivas: { decrement: count } },
              });
            }

            // Reverter kits
            const kitsUsados = pedido.inscricoes.filter(i => i.kitId).map(i => i.kitId!);
            for (const kitId of kitsUsados) {
              await tx.kit.update({ where: { id: kitId }, data: { quantidadeUsada: { decrement: 1 } } });
            }
          }

          // Expirar pagamento pendente (se houver)
          if (pedido.pagamento && ['PENDENTE', 'PROCESSANDO'].includes(pedido.pagamento.status)) {
            await tx.pagamento.update({
              where: { id: pedido.pagamento.id },
              data: { status: 'EXPIRADO' },
            });
          }

          // Marcar pedido como EXPIRADO
          await tx.pedido.update({ where: { id: pedido.id }, data: { status: 'EXPIRADO' } });
        });

        console.log(`[Worker] Pedido expirado: ${pedido.id} (${pedido.inscricoes.length} inscrições canceladas)`);
      } catch (error) {
        console.error(`[Worker] Erro ao expirar pedido ${pedido.id}:`, error);
      }
    }

    return pedidosExpirados.length;
  } catch (error) {
    console.error('[Worker] Erro ao expirar pedidos:', error);
    return 0;
  }
}
```

- [ ] **Step 5.4: Adicionar `expirarPedidos()` ao ciclo de execução**

Em `executarCiclo()`, adicionar chamada após `expirarOfertasFila()`:

```typescript
const reservasExpiradas = await expirarReservas();
const pixExpirados = await expirarPagamentosPix();
const pagamentosSincronizados = await sincronizarPagamentosConfirmados();
const ofertasExpiradas = await expirarOfertasFila();
const pedidosExpirados = await expirarPedidos();  // NOVO
const logsRemovidos = await limparLogsAntigos();
```

Atualizar o log de sumário:
```typescript
if (reservasExpiradas > 0 || pixExpirados > 0 || pagamentosSincronizados > 0 || ofertasExpiradas > 0 || pedidosExpirados > 0) {
  console.log(`[Worker] Ciclo concluido: ${reservasExpiradas} reservas, ${pixExpirados} PIX, ${pagamentosSincronizados} pagamentos, ${ofertasExpiradas} ofertas, ${pedidosExpirados} pedidos expirados`);
}

const totalItems = reservasExpiradas + pixExpirados + pagamentosSincronizados + ofertasExpiradas + pedidosExpirados + logsRemovidos;
```

E o retorno de `executarWorkerUmaVez()` (se necessário manter backward compat):

```typescript
export async function executarWorkerUmaVez(): Promise<{
  reservasExpiradas: number;
  pixExpirados: number;
  pagamentosSincronizados: number;
  ofertasExpiradas: number;
  pedidosExpirados: number;
}> {
  return {
    reservasExpiradas: await expirarReservas(),
    pixExpirados: await expirarPagamentosPix(),
    pagamentosSincronizados: await sincronizarPagamentosConfirmados(),
    ofertasExpiradas: await expirarOfertasFila(),
    pedidosExpirados: await expirarPedidos(),
  };
}
```

- [ ] **Step 5.5: Verificar compilação**

```bash
cd BackEnd && npx tsc --noEmit 2>&1 | head -20
```

- [ ] **Step 5.6: Commit**

```bash
git add BackEnd/src/workers/expiration.worker.ts
git commit -m "feat: expiration.worker — add pedido expiration + filter inscricao with null reservaExpiraEm"
```

---

## Task 6: `pagamentos.routes.ts` — Atualizar Query de Faturamento

**Files:**
- Modify: `BackEnd/src/modules/pagamentos/pagamentos.routes.ts`

- [ ] **Step 6.1: Localizar a query de faturamento**

Encontrar no arquivo o endpoint `/admin/faturamento/:eventoId` e a query que busca pagamentos por evento. Atualmente deve fazer algo como:
```typescript
const todos = await prisma.pagamento.findMany({
  where: { inscricao: { eventoId } },
  ...
});
```

- [ ] **Step 6.2: Adicionar join via pedido para incluir pagamentos de Pedido**

Alterar a cláusula `where` para usar OR:

```typescript
const todos = await prisma.pagamento.findMany({
  where: {
    OR: [
      { inscricao: { eventoId } },
      { pedido: { eventoId } },
    ],
  },
  // ... (demais parâmetros sem alteração)
});
```

- [ ] **Step 6.3: Verificar que o campo `inscricao` agora é nullable no select**

Se o código faz `pagamento.inscricao.nomeAtleta` ou similar, adicionar null-check:

```typescript
// Antes: pagamento.inscricao.nomeAtleta
// Depois: pagamento.inscricao?.nomeAtleta ?? pagamento.pedido?.inscricoes?.[0]?.nomeAtleta ?? 'Pedido'
```

- [ ] **Step 6.4: Verificar compilação**

```bash
cd BackEnd && npx tsc --noEmit 2>&1 | head -30
```

- [ ] **Step 6.5: Commit**

```bash
git add BackEnd/src/modules/pagamentos/pagamentos.routes.ts
git commit -m "fix: pagamentos faturamento — include pedido payments via OR query"
```

---

## Task 7: Frontend — Reescrita de `/eventos/[slug]/inscricao/page.tsx`

**Files:**
- Rewrite: `frontEnd/src/app/eventos/[slug]/inscricao/page.tsx`

A página opera em 3 fases (Fase 1: montagem do carrinho → Fase 2: checkout → Fase 3: pagamento/confirmação). `pedidoId` é mantido no cookie `cp_pedido_{eventoSlug}` (definido pelo servidor, lido via `document.cookie`) para sobreviver a refresh.

- [ ] **Step 7.1: Criar tipos e estrutura base da página**

Substituir completamente o conteúdo de `frontEnd/src/app/eventos/[slug]/inscricao/page.tsx`:

```tsx
"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch, API_BASE } from "@/lib/api";
import {
  ArrowLeft, ArrowRight, Plus, Trash2, ShoppingCart,
  User, Users, CreditCard, CheckCircle, XCircle, Loader2,
  Clock, Tag, Copy, QrCode, AlertCircle, ChevronDown, ChevronUp,
  Trophy,
} from "lucide-react";
import { CartaoForm } from "@/components/pagamento/CartaoForm";
import Tds3Modal from "@/components/pagamento/Tds3Modal";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Categoria {
  id: string;
  nome: string;
  distancia: string;
  tipo: string;
  valor: number;
  vagasTotal: number | null;
  vagasOcupadas: number;
  vagasReservadasAtivas: number;
  idadeMinima: number | null;
  idadeMaxima: number | null;
}

interface Evento {
  id: string;
  titulo: string;
  slug: string;
  status: string;
  possuiKit: boolean;
  idadeMinima: number;
  permiteIdoso: boolean;
  categorias: Categoria[];
}

interface BeneficiarioForm {
  nome: string;
  email: string;
  cpf: string;
  dataNascimento: string;
  telefone: string;
  sexo: string;
  cidade: string;
  estado: string;
}

interface PedidoInscricao {
  id: string;
  nomeAtleta: string;
  email: string;
  categoriaId: string;
  valorFinal: number;
  status: string;
  categoria: { nome: string; distancia: string };
}

interface Pedido {
  id: string;
  status: string;
  expiraEm: string;
  valorBruto: number;
  valorDesconto: number;
  valorFinal: number;
  cupomId: string | null;
  inscricoes: PedidoInscricao[];
  pagamento?: {
    id: string;
    status: string;
    metodoPagamento: string;
    pixQrCode: string | null;
    pixQrCodeBase64: string | null;
    pixCopiaECola: string | null;
    pixExpiresEm: string | null;
    valor: number;
  } | null;
}

interface UsuarioLogado {
  id: string;
  nome: string;
  email: string;
  cpf: string;
  // Campos adicionais para pre-preenchimento do formulário de beneficiário
  dataNascimento?: string;
  telefone?: string;
  cidade?: string;
  estado?: string;
  sexo?: string;
}

// ─── Cookie helpers (client-side) ────────────────────────────────────────────

function getCookiePedido(eventoSlug: string): string | null {
  if (typeof document === 'undefined') return null;
  const name = `cp_pedido_${eventoSlug}=`;
  const parts = document.cookie.split(';');
  for (const part of parts) {
    const c = part.trim();
    if (c.startsWith(name)) return c.substring(name.length);
  }
  return null;
}

function clearCookiePedido(eventoSlug: string): void {
  if (typeof document === 'undefined') return;
  document.cookie = `cp_pedido_${eventoSlug}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatarPreco(centavos: number): string {
  return `R$ ${(centavos / 100).toFixed(2).replace('.', ',')}`;
}

function formatarCPF(cpf: string): string {
  const c = cpf.replace(/\D/g, '').slice(0, 11);
  return c.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
}

function calcularTempoRestante(expiraEm: string): { minutos: number; segundos: number; expirado: boolean } {
  const diff = new Date(expiraEm).getTime() - Date.now();
  if (diff <= 0) return { minutos: 0, segundos: 0, expirado: true };
  const minutos = Math.floor(diff / 60000);
  const segundos = Math.floor((diff % 60000) / 1000);
  return { minutos, segundos, expirado: false };
}

const ESTADOS_BR = [
  'AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'
];
```

- [ ] **Step 7.2: Implementar componente principal — estado e inicialização**

Continuando no mesmo arquivo:

```tsx
function InscricaoContent() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;

  // Fases: "carrinho" | "checkout" | "pagamento" | "confirmado"
  const [fase, setFase] = useState<"carrinho" | "checkout" | "pagamento" | "confirmado">("carrinho");

  // Sub-steps do carrinho: "categoria" | "beneficiario" | "kit"
  const [step, setStep] = useState<"categoria" | "beneficiario" | "kit">("categoria");

  const [evento, setEvento] = useState<Evento | null>(null);
  const [usuario, setUsuario] = useState<UsuarioLogado | null>(null);
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [categoriaSelec, setCategoriaSelec] = useState<Categoria | null>(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erroForm, setErroForm] = useState<string | null>(null);

  // Beneficiário form
  const [tipoDestino, setTipoDestino] = useState<"eu" | "outro" | null>(null);
  const [formBenef, setFormBenef] = useState<BeneficiarioForm>({
    nome: '', email: '', cpf: '', dataNascimento: '', telefone: '', sexo: '', cidade: '', estado: '',
  });

  // Kit
  const [kitsDisponiveis, setKitsDisponiveis] = useState<any[]>([]);
  const [kitSelecionado, setKitSelecionado] = useState<string | null>(null);
  const [kitSelecoes, setKitSelecoes] = useState<Record<string, string>>({});
  const [extrasSelecao, setExtrasSelecao] = useState<{ itemId: string; tamanho?: string }[]>([]);

  // Checkout
  const [cupomCodigo, setCupomCodigo] = useState('');
  const [aplicandoCupom, setAplicandoCupom] = useState(false);
  const [metodoPag, setMetodoPag] = useState<'PIX' | 'CARTAO_CREDITO'>('PIX');
  const [tokenCartao, setTokenCartao] = useState('');
  const [parcelas, setParcelas] = useState(1);
  const [checkout3dsUrl, setCheckout3dsUrl] = useState<string | null>(null);
  const [checkout3dsCreq, setCheckout3dsCreq] = useState<string | null>(null);
  const [pagamentoId, setPagamentoId] = useState<string | null>(null);

  // Timer
  const [tempoRestante, setTempoRestante] = useState<{ minutos: number; segundos: number; expirado: boolean } | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const pollingRef = useRef<NodeJS.Timeout | null>(null);

  // ── Carregar evento e restaurar pedido ────────────────────────────────────
  const carregarEvento = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/eventos/slug/${slug}`);
      if (!res.ok) throw new Error('Evento não encontrado');
      const data = await res.json();
      setEvento(data.evento ?? data);
    } catch {
      setErro('Evento não encontrado.');
    }
  }, [slug]);

  const carregarUsuario = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/me`, { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        // /auth/me retorna o objeto completo do usuário — capturar todos os campos para pré-preenchimento
        setUsuario(data.usuario ?? data);
      }
    } catch {
      // não logado — ok
    }
  }, []);

  const carregarPedido = useCallback(async (pedidoId: string) => {
    const res = await apiFetch(`/pedidos/${pedidoId}`);
    if (!res.ok) {
      if (res.status === 410 || res.status === 404) {
        clearCookiePedido(slug);
        return null;
      }
      return null;
    }
    const data: Pedido = await res.json();
    if (data.status === 'CONFIRMADO') {
      setPedido(data);
      setFase('confirmado');
    } else if (data.status === 'AGUARDANDO_PAGAMENTO' && data.pagamento) {
      setPedido(data);
      setPagamentoId(data.pagamento.id);
      setFase('pagamento');
    } else {
      setPedido(data);
    }
    return data;
  }, [slug]);

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      await Promise.all([carregarEvento(), carregarUsuario()]);
      // Restaurar pedido a partir do cookie (set pelo servidor em POST /pedidos/iniciar)
      const savedId = getCookiePedido(slug);
      if (savedId) {
        await carregarPedido(savedId);
      }
      setLoading(false);
    };
    init();
  }, [carregarEvento, carregarUsuario, carregarPedido, slug]);

  // ── Timer ─────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!pedido?.expiraEm) return;
    const tick = () => {
      const t = calcularTempoRestante(pedido.expiraEm);
      setTempoRestante(t);
      if (t.expirado) {
        clearCookiePedido(slug);
        setPedido(null);
        setFase('carrinho');
        setStep('categoria');
        setErro('Seu carrinho expirou. Comece novamente.');
      }
    };
    tick();
    timerRef.current = setInterval(tick, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [pedido?.expiraEm, slug]);

  // ── Cleanup polling ───────────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, []);
```

- [ ] **Step 7.3: Implementar ações do carrinho (iniciar, adicionar, remover)**

Continuando no componente:

```tsx
  // ── Ações ─────────────────────────────────────────────────────────────────

  const iniciarPedido = async (): Promise<Pedido | null> => {
    if (!evento) return null;
    const res = await apiFetch('/pedidos/iniciar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventoId: evento.id }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErroForm(data.error ?? 'Erro ao iniciar pedido');
      return null;
    }
    // O servidor define o cookie cp_pedido_{eventoSlug} automaticamente na resposta
    // Buscar pedido completo
    return await carregarPedido(data.pedidoId);
  };

  const adicionarInscricao = async () => {
    if (!categoriaSelec) return;
    setSalvando(true);
    setErroForm(null);
    try {
      let pedidoAtual = pedido;
      if (!pedidoAtual) {
        pedidoAtual = await iniciarPedido();
        if (!pedidoAtual) return;
      }

      // Para usuário logado, usar dados do perfil completo (todos os campos NOT-NULL de Inscricao)
      const beneficiario = tipoDestino === 'eu' && usuario
        ? {
            nome: usuario.nome,
            email: usuario.email,
            cpf: usuario.cpf.replace(/\D/g, ''),
            dataNascimento: usuario.dataNascimento ?? formBenef.dataNascimento,
            telefone: usuario.telefone ?? formBenef.telefone,
            sexo: usuario.sexo ?? formBenef.sexo ?? 'NAO_INFORMAR',
            cidade: usuario.cidade ?? formBenef.cidade,
            estado: usuario.estado ?? formBenef.estado,
          }
        : {
            nome: formBenef.nome,
            email: formBenef.email,
            cpf: formBenef.cpf.replace(/\D/g, ''),
            dataNascimento: formBenef.dataNascimento,
            telefone: formBenef.telefone,
            sexo: formBenef.sexo,
            cidade: formBenef.cidade,
            estado: formBenef.estado,
          };

      const res = await apiFetch(`/pedidos/${pedidoAtual.id}/adicionar-inscricao`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          categoriaId: categoriaSelec.id,
          beneficiario,
          kitId: kitSelecionado ?? undefined,
          kitSelecoes: Object.keys(kitSelecoes).length > 0 ? kitSelecoes : undefined,
          extrasSelecao,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErroForm(data.error ?? 'Erro ao adicionar inscrição');
        return;
      }

      setPedido(data);
      // Reset form e voltar para seleção de categoria
      setCategoriaSelec(null);
      setTipoDestino(null);
      setFormBenef({ nome: '', email: '', cpf: '', dataNascimento: '', telefone: '', sexo: '', cidade: '', estado: '' });
      setKitSelecionado(null);
      setKitSelecoes({});
      setExtrasSelecao([]);
      setStep('categoria');
    } finally {
      setSalvando(false);
    }
  };

  const removerInscricao = async (inscricaoId: string) => {
    if (!pedido) return;
    setSalvando(true);
    try {
      const res = await apiFetch(`/pedidos/${pedido.id}/inscricoes/${inscricaoId}`, { method: 'DELETE' });
      if (res.ok) {
        const data: Pedido = await res.json();
        setPedido(data);
      }
    } finally {
      setSalvando(false);
    }
  };

  const aplicarCupom = async () => {
    if (!pedido || !cupomCodigo.trim()) return;
    setAplicandoCupom(true);
    try {
      const res = await apiFetch(`/pedidos/${pedido.id}/cupom`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo: cupomCodigo.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErroForm(data.error ?? 'Cupom inválido');
        return;
      }
      setPedido(data);
      setCupomCodigo('');
    } finally {
      setAplicandoCupom(false);
    }
  };

  const removerCupom = async () => {
    if (!pedido) return;
    const res = await apiFetch(`/pedidos/${pedido.id}/cupom`, { method: 'DELETE' });
    if (res.ok) {
      const data: Pedido = await res.json();
      setPedido(data);
    }
  };

  const finalizarCompra = async () => {
    if (!pedido) return;
    setSalvando(true);
    setErroForm(null);
    try {
      const res = await apiFetch(`/pedidos/${pedido.id}/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          metodoPagamento: metodoPag,
          tokenCartao: metodoPag === 'CARTAO_CREDITO' ? tokenCartao : undefined,
          parcelas: metodoPag === 'CARTAO_CREDITO' ? parcelas : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErroForm(data.error ?? 'Erro ao processar pagamento');
        return;
      }

      setPagamentoId(data.pagamentoId);

      if (metodoPag === 'PIX') {
        // Atualizar pedido com info de pagamento
        await carregarPedido(pedido.id);
        setFase('pagamento');
        iniciarPollingPix(pedido.id);
      } else {
        // Cartão
        if (data.aprovado) {
          await carregarPedido(pedido.id);
          setFase('confirmado');
          clearCookiePedido(slug);
        } else if (data.pendingChallenge && data.externalResourceUrl) {
          setCheckout3dsUrl(data.externalResourceUrl);
          setCheckout3dsCreq(data.creq ?? null);
        } else {
          setErroForm('Pagamento recusado. Verifique os dados do cartão e tente novamente.');
        }
      }
    } finally {
      setSalvando(false);
    }
  };

  const iniciarPollingPix = (pedidoId: string) => {
    if (pollingRef.current) clearInterval(pollingRef.current);
    pollingRef.current = setInterval(async () => {
      const res = await apiFetch(`/pedidos/${pedidoId}`);
      if (!res.ok) return;
      const data: Pedido = await res.json();
      if (data.status === 'CONFIRMADO') {
        clearInterval(pollingRef.current!);
        setPedido(data);
        setFase('confirmado');
        clearCookiePedido(slug);
      }
    }, 5000);
  };
```

- [ ] **Step 7.4: Implementar renderização — Fase 1 (Carrinho)**

Continuando no componente:

```tsx
  // ── Render helpers ────────────────────────────────────────────────────────

  const inscricoesAtivas = pedido?.inscricoes.filter(i => !['CANCELADA', 'EXPIRADA'].includes(i.status)) ?? [];

  const renderTimer = () => {
    if (!tempoRestante || !pedido) return null;
    const { minutos, segundos } = tempoRestante;
    const urgente = minutos < 2;
    return (
      <div className={`flex items-center gap-2 text-sm font-bold px-3 py-1.5 rounded-full ${urgente ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-700'}`}>
        <Clock className="w-4 h-4" />
        {String(minutos).padStart(2, '0')}:{String(segundos).padStart(2, '0')}
      </div>
    );
  };

  const renderFase1Categoria = () => (
    <div className="space-y-4">
      <h2 className="text-xl font-extrabold text-slate-900">Selecione uma categoria</h2>
      {evento?.categorias.filter(c => {
        const vagas = c.vagasTotal;
        const ocupadas = c.vagasOcupadas + c.vagasReservadasAtivas;
        return vagas === null || ocupadas < vagas;
      }).map(cat => (
        <button
          key={cat.id}
          onClick={() => { setCategoriaSelec(cat); setStep('beneficiario'); setErroForm(null); }}
          className="w-full text-left bg-white border border-slate-200 hover:border-[#ed7424] hover:shadow-md transition-all rounded-2xl p-5 group"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="font-extrabold text-slate-900 text-lg">{cat.nome}</p>
              <p className="text-sm text-slate-500">{cat.distancia}</p>
            </div>
            <div className="text-right">
              <p className="text-xl font-black text-[#ed7424]">{formatarPreco(cat.valor)}</p>
              {cat.vagasTotal && (
                <p className="text-xs text-slate-400">{cat.vagasTotal - cat.vagasOcupadas - cat.vagasReservadasAtivas} vagas</p>
              )}
            </div>
          </div>
        </button>
      ))}
    </div>
  );

  const renderFase1Beneficiario = () => (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <button onClick={() => { setStep('categoria'); setCategoriaSelec(null); }} className="p-2 hover:bg-slate-100 rounded-xl transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Para quem é este ingresso?</h2>
          <p className="text-sm text-slate-500">{categoriaSelec?.nome} — {formatarPreco(categoriaSelec?.valor ?? 0)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Para mim */}
        <button
          onClick={() => setTipoDestino('eu')}
          className={`rounded-2xl border-2 p-5 text-left transition-all ${tipoDestino === 'eu' ? 'border-[#ed7424] bg-orange-50' : 'border-slate-200 hover:border-slate-300'}`}
        >
          <User className="w-6 h-6 mb-2 text-[#ed7424]" />
          <p className="font-extrabold text-slate-900">Para mim</p>
          {usuario ? <p className="text-sm text-slate-500 mt-1">{usuario.nome}</p> : <p className="text-sm text-slate-400 mt-1">Preencher meus dados</p>}
        </button>

        {/* Para outra pessoa */}
        <button
          onClick={() => setTipoDestino('outro')}
          className={`rounded-2xl border-2 p-5 text-left transition-all ${tipoDestino === 'outro' ? 'border-[#ed7424] bg-orange-50' : 'border-slate-200 hover:border-slate-300'}`}
        >
          <Users className="w-6 h-6 mb-2 text-slate-500" />
          <p className="font-extrabold text-slate-900">Para outra pessoa</p>
          <p className="text-sm text-slate-400 mt-1">Preencher dados do participante</p>
        </button>
      </div>

      {/* Formulário beneficiário */}
      {tipoDestino && (
        <div className="space-y-4 bg-slate-50 rounded-2xl p-5">
          {tipoDestino === 'eu' && usuario ? (
            <div className="space-y-3">
              <div className="p-4 bg-white rounded-xl border border-slate-200">
                <p className="font-bold text-slate-900">{usuario.nome}</p>
                <p className="text-sm text-slate-500">{usuario.email}</p>
                <p className="text-sm text-slate-500">CPF: {formatarCPF(usuario.cpf)}</p>
              </div>
              {/* Se perfil incompleto (campos NOT-NULL ausentes), solicitar os que faltam */}
              {(!usuario.dataNascimento || !usuario.telefone || !usuario.cidade || !usuario.estado) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-amber-50 border border-amber-200 rounded-xl p-4">
                  <p className="sm:col-span-2 text-xs font-bold text-amber-700">Complete seu perfil para continuar:</p>
                  {!usuario.dataNascimento && (
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1">Data de nascimento</label>
                      <input type="date" value={formBenef.dataNascimento} onChange={e => setFormBenef(prev => ({ ...prev, dataNascimento: e.target.value }))} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424]" />
                    </div>
                  )}
                  {!usuario.telefone && (
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1">Telefone</label>
                      <input type="tel" placeholder="(00) 00000-0000" value={formBenef.telefone} onChange={e => setFormBenef(prev => ({ ...prev, telefone: e.target.value }))} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424]" />
                    </div>
                  )}
                  {!usuario.cidade && (
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1">Cidade</label>
                      <input type="text" value={formBenef.cidade} onChange={e => setFormBenef(prev => ({ ...prev, cidade: e.target.value }))} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424]" />
                    </div>
                  )}
                  {!usuario.estado && (
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1">Estado</label>
                      <select value={formBenef.estado} onChange={e => setFormBenef(prev => ({ ...prev, estado: e.target.value }))} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424]"><option value="">UF</option>{ESTADOS_BR.map(uf => <option key={uf} value={uf}>{uf}</option>)}</select>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { key: 'nome', label: 'Nome completo', type: 'text', full: true },
                { key: 'email', label: 'Email', type: 'email', full: true },
                { key: 'cpf', label: 'CPF', type: 'text', placeholder: '000.000.000-00' },
                { key: 'dataNascimento', label: 'Data de nascimento', type: 'date' },
                { key: 'telefone', label: 'Telefone', type: 'tel', placeholder: '(00) 00000-0000' },
                { key: 'cidade', label: 'Cidade', type: 'text' },
              ].map(({ key, label, type, full, placeholder }) => (
                <div key={key} className={full ? 'sm:col-span-2' : ''}>
                  <label className="block text-xs font-bold text-slate-500 mb-1">{label}</label>
                  <input
                    type={type}
                    placeholder={placeholder}
                    value={(formBenef as any)[key]}
                    onChange={e => setFormBenef(prev => ({ ...prev, [key]: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424]"
                  />
                </div>
              ))}
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Sexo</label>
                <select
                  value={formBenef.sexo}
                  onChange={e => setFormBenef(prev => ({ ...prev, sexo: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424]"
                >
                  <option value="">Selecionar</option>
                  <option value="M">Masculino</option>
                  <option value="F">Feminino</option>
                  <option value="NAO_INFORMAR">Prefiro não informar</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Estado</label>
                <select
                  value={formBenef.estado}
                  onChange={e => setFormBenef(prev => ({ ...prev, estado: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424]"
                >
                  <option value="">UF</option>
                  {ESTADOS_BR.map(uf => <option key={uf} value={uf}>{uf}</option>)}
                </select>
              </div>
            </div>
          )}
        </div>
      )}

      {erroForm && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl p-3 text-sm text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {erroForm}
        </div>
      )}

      <div className="flex gap-3">
        {evento?.possuiKit ? (
          <button
            onClick={async () => {
              if (!tipoDestino) { setErroForm('Selecione para quem é o ingresso'); return; }
              setErroForm(null);
              // Buscar kits disponíveis para a categoria selecionada
              try {
                const res = await apiFetch(`/kits?categoriaId=${categoriaSelec?.id}`);
                if (res.ok) {
                  const kits = await res.json();
                  setKitsDisponiveis(kits);
                }
              } catch {}
              setStep('kit');
            }}
            disabled={!tipoDestino}
            className="flex-1 flex items-center justify-center gap-2 bg-[#ed7424] hover:bg-[#de5a1a] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-2xl py-3 transition-colors"
          >
            Próximo: Kit <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            onClick={adicionarInscricao}
            disabled={!tipoDestino || salvando}
            className="flex-1 flex items-center justify-center gap-2 bg-[#ed7424] hover:bg-[#de5a1a] disabled:opacity-50 text-white font-bold rounded-2xl py-3 transition-colors"
          >
            {salvando ? <Loader2 className="w-5 h-5 animate-spin" /> : <><Plus className="w-4 h-4" /> Adicionar ao carrinho</>}
          </button>
        )}
      </div>
    </div>
  );

  const renderFase1Kit = () => (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <button onClick={() => setStep('beneficiario')} className="p-2 hover:bg-slate-100 rounded-xl">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="text-xl font-extrabold text-slate-900">Selecione seu Kit</h2>
      </div>

      {kitsDisponiveis.length === 0 && (
        <p className="text-slate-500 text-sm">Nenhum kit disponível para esta categoria.</p>
      )}

      {kitsDisponiveis.map((kit: any) => (
        <button
          key={kit.id}
          onClick={() => setKitSelecionado(kit.id === kitSelecionado ? null : kit.id)}
          className={`w-full text-left rounded-2xl border-2 p-4 transition-all ${kitSelecionado === kit.id ? 'border-[#ed7424] bg-orange-50' : 'border-slate-200'}`}
        >
          <p className="font-bold text-slate-900">{kit.nome}</p>
          {kit.descricao && <p className="text-sm text-slate-500">{kit.descricao}</p>}
        </button>
      ))}

      {erroForm && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl p-3 text-sm text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {erroForm}
        </div>
      )}

      <button
        onClick={adicionarInscricao}
        disabled={salvando}
        className="w-full flex items-center justify-center gap-2 bg-[#ed7424] hover:bg-[#de5a1a] disabled:opacity-50 text-white font-bold rounded-2xl py-3 transition-colors"
      >
        {salvando ? <Loader2 className="w-5 h-5 animate-spin" /> : <><Plus className="w-4 h-4" /> Adicionar ao carrinho</>}
      </button>
    </div>
  );
```

- [ ] **Step 7.5: Implementar renderização — Fase 2 (Checkout)**

```tsx
  const renderFase2Checkout = () => (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <button onClick={() => setFase('carrinho')} className="p-2 hover:bg-slate-100 rounded-xl">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="text-2xl font-extrabold text-slate-900">Finalizar compra</h2>
      </div>

      {/* Lista de ingressos */}
      <div className="space-y-3">
        <h3 className="font-bold text-slate-700">Ingressos ({inscricoesAtivas.length})</h3>
        {inscricoesAtivas.map(insc => (
          <div key={insc.id} className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between">
            <div>
              <p className="font-bold text-slate-900">{insc.nomeAtleta}</p>
              <p className="text-sm text-slate-500">{insc.categoria.nome} — {insc.categoria.distancia}</p>
            </div>
            <p className="font-black text-slate-900">{formatarPreco(insc.valorFinal)}</p>
          </div>
        ))}
      </div>

      {/* Cupom */}
      <div className="bg-slate-50 rounded-2xl p-4 space-y-3">
        <p className="font-bold text-slate-700 text-sm">Cupom de desconto</p>
        {pedido?.cupomId ? (
          <div className="flex items-center justify-between bg-green-50 border border-green-200 rounded-xl px-3 py-2">
            <p className="text-sm font-bold text-green-700">Cupom aplicado! −{formatarPreco(pedido.valorDesconto)}</p>
            <button onClick={removerCupom} className="text-green-600 hover:text-red-600 transition-colors">
              <XCircle className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Código do cupom"
              value={cupomCodigo}
              onChange={e => setCupomCodigo(e.target.value.toUpperCase())}
              className="flex-1 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424]"
            />
            <button
              onClick={aplicarCupom}
              disabled={aplicandoCupom || !cupomCodigo.trim()}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-sm font-bold rounded-xl transition-colors"
            >
              {aplicandoCupom ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Aplicar'}
            </button>
          </div>
        )}
      </div>

      {/* Totais */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
        <div className="flex justify-between text-sm text-slate-600">
          <span>Subtotal</span>
          <span>{formatarPreco(pedido?.valorBruto ?? 0)}</span>
        </div>
        {(pedido?.valorDesconto ?? 0) > 0 && (
          <div className="flex justify-between text-sm text-green-600 font-bold">
            <span>Desconto</span>
            <span>−{formatarPreco(pedido?.valorDesconto ?? 0)}</span>
          </div>
        )}
        <div className="border-t border-slate-100 pt-2 flex justify-between font-black text-slate-900 text-lg">
          <span>Total</span>
          <span>{formatarPreco(pedido?.valorFinal ?? 0)}</span>
        </div>
      </div>

      {/* Método de pagamento */}
      <div className="space-y-3">
        <p className="font-bold text-slate-700">Forma de pagamento</p>
        <div className="grid grid-cols-2 gap-3">
          {(['PIX', 'CARTAO_CREDITO'] as const).map(m => (
            <button
              key={m}
              onClick={() => setMetodoPag(m)}
              className={`rounded-2xl border-2 p-4 font-bold transition-all ${metodoPag === m ? 'border-[#ed7424] bg-orange-50 text-[#ed7424]' : 'border-slate-200 text-slate-600'}`}
            >
              {m === 'PIX' ? 'PIX' : 'Cartão de crédito'}
            </button>
          ))}
        </div>
        {metodoPag === 'CARTAO_CREDITO' && (
          <CartaoForm
            onToken={setTokenCartao}
            onParcelas={setParcelas}
            valor={pedido?.valorFinal ?? 0}
          />
        )}
      </div>

      {erroForm && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl p-3 text-sm text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {erroForm}
        </div>
      )}

      <button
        onClick={finalizarCompra}
        disabled={salvando}
        className="w-full flex items-center justify-center gap-2 bg-[#ed7424] hover:bg-[#de5a1a] disabled:opacity-50 text-white font-extrabold rounded-2xl py-4 text-lg transition-colors shadow-lg shadow-orange-500/25"
      >
        {salvando ? <Loader2 className="w-5 h-5 animate-spin" /> : <>Finalizar compra ({inscricoesAtivas.length} ingresso{inscricoesAtivas.length !== 1 ? 's' : ''})</>}
      </button>
    </div>
  );
```

- [ ] **Step 7.6: Implementar renderização — Fase 3 (Pagamento) e Fase Confirmado**

```tsx
  const renderFase3Pagamento = () => {
    const pag = pedido?.pagamento;
    if (!pag) return null;

    if (pag.metodoPagamento === 'PIX') {
      return (
        <div className="space-y-6">
          <div className="text-center">
            <div className="w-16 h-16 bg-orange-50 rounded-full flex items-center justify-center mx-auto mb-4">
              <QrCode className="w-8 h-8 text-[#ed7424]" />
            </div>
            <h2 className="text-2xl font-extrabold text-slate-900">Pague com PIX</h2>
            <p className="text-slate-500 mt-1">{formatarPreco(pag.valor)}</p>
          </div>

          {pag.pixQrCodeBase64 && (
            <div className="flex justify-center">
              <img
                src={`data:image/png;base64,${pag.pixQrCodeBase64}`}
                alt="QR Code PIX"
                className="w-48 h-48 rounded-2xl border border-slate-200 p-2"
              />
            </div>
          )}

          {pag.pixCopiaECola && (
            <div className="bg-slate-50 rounded-2xl p-4">
              <p className="text-xs font-bold text-slate-500 mb-2">Copia e Cola</p>
              <div className="flex items-center gap-2">
                <p className="text-xs text-slate-700 break-all flex-1 font-mono">{pag.pixCopiaECola.slice(0, 40)}...</p>
                <button
                  onClick={() => navigator.clipboard.writeText(pag.pixCopiaECola!)}
                  className="shrink-0 p-2 hover:bg-slate-200 rounded-xl transition-colors"
                >
                  <Copy className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {tempoRestante && !tempoRestante.expirado && (
            <div className="flex items-center justify-center gap-2 text-amber-700 bg-amber-50 rounded-xl p-3 text-sm font-bold">
              <Clock className="w-4 h-4" />
              Expira em {String(tempoRestante.minutos).padStart(2, '0')}:{String(tempoRestante.segundos).padStart(2, '0')}
            </div>
          )}

          <p className="text-center text-slate-400 text-sm">Aguardando confirmação do pagamento...</p>
        </div>
      );
    }

    // Cartão 3DS
    if (checkout3dsUrl) {
      return (
        <Tds3Modal
          url={checkout3dsUrl}
          creq={checkout3dsCreq ?? undefined}
          onClose={() => setCheckout3dsUrl(null)}
          onSuccess={async () => {
            setCheckout3dsUrl(null);
            await carregarPedido(pedido!.id);
            setFase('confirmado');
            clearCookiePedido(slug);
          }}
        />
      );
    }

    return null;
  };

  const renderConfirmado = () => (
    <div className="space-y-6 text-center">
      <div className="w-20 h-20 bg-green-50 rounded-full flex items-center justify-center mx-auto">
        <CheckCircle className="w-10 h-10 text-green-500" />
      </div>
      <div>
        <h2 className="text-2xl font-extrabold text-slate-900">Inscrição confirmada!</h2>
        <p className="text-slate-500 mt-2">Os e-mails de confirmação foram enviados para cada participante.</p>
      </div>

      <div className="space-y-3 text-left">
        {pedido?.inscricoes.map(insc => (
          <div key={insc.id} className="bg-white border border-green-200 rounded-2xl p-4">
            <div className="flex items-center gap-3">
              <Trophy className="w-5 h-5 text-[#ed7424]" />
              <div>
                <p className="font-bold text-slate-900">{insc.nomeAtleta}</p>
                <p className="text-sm text-slate-500">{insc.categoria.nome} — {insc.categoria.distancia}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Link
        href={`/eventos/${slug}`}
        className="inline-flex items-center gap-2 bg-[#ed7424] hover:bg-[#de5a1a] text-white font-bold rounded-2xl px-6 py-3 transition-colors"
      >
        Voltar ao evento
      </Link>
    </div>
  );

  // ── Render principal ─────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-[#ed7424] animate-spin" />
      </div>
    );
  }

  if (erro && !pedido) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <AlertCircle className="w-12 h-12 text-red-500" />
        <p className="text-slate-700 font-semibold">{erro}</p>
        <Link href={`/eventos/${slug}`} className="text-[#ed7424] font-bold hover:underline">
          Voltar ao evento
        </Link>
      </div>
    );
  }

  if (!evento) return null;

  return (
    <div className="min-h-screen bg-slate-50/50">
      <div className="max-w-lg mx-auto px-4 py-8 space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <Link
            href={`/eventos/${slug}`}
            className="flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            {evento.titulo}
          </Link>
          {pedido && renderTimer()}
        </div>

        {/* Badge carrinho */}
        {inscricoesAtivas.length > 0 && fase === 'carrinho' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-700">
                <ShoppingCart className="w-4 h-4 text-[#ed7424]" />
                Carrinho ({inscricoesAtivas.length})
              </div>
              <button
                onClick={() => setFase('checkout')}
                className="flex items-center gap-1.5 bg-[#ed7424] hover:bg-[#de5a1a] text-white text-sm font-bold px-4 py-2 rounded-xl transition-colors"
              >
                Ir para pagamento <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            <div className="space-y-2">
              {inscricoesAtivas.map(insc => (
                <div key={insc.id} className="flex items-center justify-between text-sm">
                  <span className="text-slate-700">{insc.nomeAtleta} — {insc.categoria.nome}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold">{formatarPreco(insc.valorFinal)}</span>
                    <button
                      onClick={() => removerInscricao(insc.id)}
                      className="text-slate-400 hover:text-red-500 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Conteúdo da fase */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6">
          {fase === 'carrinho' && step === 'categoria' && renderFase1Categoria()}
          {fase === 'carrinho' && step === 'beneficiario' && renderFase1Beneficiario()}
          {fase === 'carrinho' && step === 'kit' && renderFase1Kit()}
          {fase === 'checkout' && renderFase2Checkout()}
          {fase === 'pagamento' && renderFase3Pagamento()}
          {fase === 'confirmado' && renderConfirmado()}
        </div>

      </div>
    </div>
  );
}

export default function InscricaoPage() {
  return <InscricaoContent />;
}
```

- [ ] **Step 7.7: Verificar compilação TypeScript do frontend**

```bash
cd frontEnd && npx tsc --noEmit 2>&1 | head -30
```

Expected: sem erros (ou apenas erros pré-existentes não relacionados ao novo arquivo).

- [ ] **Step 7.8: Commit**

```bash
git add frontEnd/src/app/eventos/[slug]/inscricao/page.tsx
git commit -m "feat: rewrite inscription page with multi-participant cart (Pedido flow)"
```

---

## Task 8: Verificação Manual do Fluxo Completo

- [ ] **Step 8.1: Subir backend em modo desenvolvimento**

```bash
cd BackEnd && npm run dev
```

Expected: servidor iniciado sem erros de TypeScript ou Prisma.

- [ ] **Step 8.2: Testar POST /pedidos/iniciar**

```bash
curl -X POST http://localhost:4000/api/pedidos/iniciar \
  -H "Content-Type: application/json" \
  -d '{"eventoId": "<id-de-evento-aberto>"}'
```

Expected: `{ "pedidoId": "...", "expiraEm": "..." }` com status 201.

- [ ] **Step 8.3: Testar POST /pedidos/:id/adicionar-inscricao**

```bash
curl -X POST http://localhost:4000/api/pedidos/<pedidoId>/adicionar-inscricao \
  -H "Content-Type: application/json" \
  -d '{"categoriaId":"<id>","beneficiario":{"nome":"Teste Silva","email":"teste@example.com","cpf":"12345678909","dataNascimento":"1990-01-15","telefone":"11999998888","sexo":"M","cidade":"São Paulo","estado":"SP"}}'
```

Expected: pedido retornado com inscricoes[0].

- [ ] **Step 8.4: Testar frontend em navegador**

Abrir `http://localhost:3000/eventos/<slug>/inscricao` e verificar:
- Categorias listadas
- Formulário de beneficiário aparece ao selecionar categoria
- Inscrição adicionada aparece no badge do carrinho
- Timer visível
- Cookie `cp_pedido_{eventoSlug}` armazena o `pedidoId` (definido pelo servidor, lido via `getCookiePedido()`)
- Refresh da página restaura o carrinho

- [ ] **Step 8.5: Testar checkout PIX**

Avançar até pagamento PIX, verificar QR code exibido.

- [ ] **Step 8.6: Commit final e tag de feature completa**

```bash
git add -A
git commit -m "feat: complete multi-inscription cart implementation"
```

---

## Notas de Backward Compatibility

| Componente | Impacto | Proteção |
|---|---|---|
| `Inscricao.pedidoId` | Nullable — inscrições antigas têm `null` | Sem breaking change |
| `Pagamento.inscricaoId` | Nullable — pagamentos antigos mantêm seu valor | Sem breaking change |
| Webhook worker | Adiciona branch `pedidoId != null` antes do legado | Fluxo legado preservado via `else if` |
| Expiration worker | Filtra `reservaExpiraEm: { not: null }` para inscrições legadas | Inscrições de Pedido ignoradas pelo worker de inscrições |
| Faturamento admin | OR query inclui pagamentos via pedido | Pagamentos legados via inscricaoId continuam funcionando |
| Página de inscrição | Reescrita completa | Fluxo anterior movido para o fluxo de pedido |
