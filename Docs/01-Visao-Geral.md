# Visao Geral - Plataforma Conta Passos

## Contexto do Negocio

### Situacao Atual (Problema)

A **Conta Passos** organiza maratonas em Brasilia e atualmente utiliza a plataforma **Central da Corrida** para gerenciar inscricoes online.

#### Fluxo Financeiro ATUAL

```
Atleta paga R$100 pela inscricao
    |
    v
Central da Corrida processa o pagamento
    |
    v
Central da Corrida fica com R$10 (10% de taxa)
    |
    v
Conta Passos recebe R$90
```

**PREJUIZO:** R$10 por inscricao (10%)

#### Exemplo Real

| Metrica | Valor |
|---------|-------|
| Evento com 1.000 inscricoes a R$100 | |
| Receita bruta | R$100.000 |
| Taxa Central da Corrida | R$10.000 (10%) |
| Receita liquida Conta Passos | R$90.000 |

---

## Solucao (Este Projeto)

Criar uma **plataforma propria e exclusiva** para a Conta Passos gerenciar suas proprias inscricoes.

#### Fluxo Financeiro NOVO

```
Atleta paga R$100 pela inscricao
    |
    v
Plataforma propria processa via Gateway (Asaas/Stripe)
    |
    v
Gateway fica com ~R$3 (3% de taxa do gateway - inevitavel)
    |
    v
Conta Passos recebe R$97
```

**ECONOMIA:** R$7 por inscricao (de 90% para 97%)

#### Mesmo Exemplo com Nova Plataforma

| Metrica | Valor |
|---------|-------|
| Evento com 1.000 inscricoes a R$100 | |
| Receita bruta | R$100.000 |
| Taxa Gateway | R$3.000 (3%) |
| Receita liquida Conta Passos | R$97.000 |
| **GANHO** | **+R$7.000 por evento (7% a mais!)** |

---

## Objetivos do Projeto

- [x] Eliminar a dependencia da Central da Corrida
- [x] Economia de 7% em cada inscricao (10% - 3%)
- [x] Controle total dos dados dos atletas
- [x] Customizacao completa da experiencia
- [x] Escalabilidade para novos eventos

---

## O Que Este Projeto NAO E

> **Este NAO e um SaaS**

| O que NAO vamos fazer | |
|-----------------------|---|
| Multiplos organizadores | NAO |
| Cobrar mensalidade | NAO |
| Cobrar % adicional | NAO |

**E uma plataforma white-label exclusiva para Conta Passos.**

---

## Tipos de Usuario

| Tipo | Descricao |
|------|-----------|
| **ATLETA** | Participantes que se inscrevem nos eventos |
| **ADMIN** | Funcionarios da Conta Passos que gerenciam a plataforma |

---

## Stack Tecnologica

| Camada | Tecnologia |
|--------|------------|
| Frontend | Next.js 14, TypeScript, Tailwind CSS, shadcn/ui |
| Backend | Fastify, TypeScript, Prisma ORM |
| Banco de Dados | PostgreSQL 16 |
| Cache | Redis 7 |
| Gateway de Pagamento | Asaas (recomendado) |
| Email | Resend |
| Filas | BullMQ |
| Containerizacao | Docker + Docker Compose |

---

## Proximos Documentos

- [02-Modelo-Financeiro.md](./02-Modelo-Financeiro.md) - Detalhes de taxas e ROI
- [03-Modelo-Dados.md](./03-Modelo-Dados.md) - Schema completo do banco
- [04-Arquitetura.md](./04-Arquitetura.md) - Estrutura de pastas e componentes
- [05-Plano-Desenvolvimento.md](./05-Plano-Desenvolvimento.md) - Cronograma dia a dia
- [06-API.md](./06-API.md) - Documentacao dos endpoints
- [07-Deploy.md](./07-Deploy.md) - Configuracoes de deploy
