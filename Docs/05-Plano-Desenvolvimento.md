# Plano de Desenvolvimento

## Visao Geral

| Fase | Dias | Descricao |
|------|------|-----------|
| Dia 1 | Setup | Estrutura + Database + Landing Page |
| Dia 2 | Auth | Autenticacao + Dashboard Atleta |
| Dia 3 | Eventos | CRUD de Eventos |
| Dia 4 | Inscricoes | Fluxo de Inscricao |
| Dia 5 | Pagamentos | Integracao Asaas |
| Dia 6-7 | Admin | Painel Administrativo |
| Dia 8-9 | Extras | Emails + Certificados |
| Dia 10 | Deploy | Testes + Producao |

---

## DIA 1: Setup Inicial

### Objetivo
- Estruturar backend completo (Fastify + Prisma)
- Criar e aplicar migrations do banco PostgreSQL
- Criar landing page basica do frontend (Next.js)
- Integrar Docker Compose

### Tarefas

#### Hora 1-2: Setup Inicial (2h)

- [ ] Criar estrutura de pastas
- [ ] Inicializar projeto frontend (Next.js)
- [ ] Inicializar projeto backend (Fastify)
- [ ] Configurar Docker Compose
- [ ] Instalar dependencias

**Comandos:**
```bash
# Frontend
cd frontend
npx create-next-app@latest . --typescript --tailwind --app --src-dir
npm install axios zustand zod react-hook-form @hookform/resolvers
npx shadcn-ui@latest init
npx shadcn-ui@latest add button input card form label

# Backend
cd backend
npm init -y
npm install fastify @fastify/cors @fastify/helmet @fastify/rate-limit
npm install @prisma/client bcryptjs jsonwebtoken zod
npm install -D prisma typescript @types/node tsx nodemon
npx prisma init
```

#### Hora 3-4: Backend Estrutura (2h)

- [ ] Configurar servidor Fastify (server.ts, app.ts)
- [ ] Criar config/env.ts com validacao Zod
- [ ] Estruturar modulos vazios
- [ ] Configurar error handler global

**Arquivos a criar:**
- `backend/src/server.ts`
- `backend/src/app.ts`
- `backend/src/config/env.ts`
- `backend/src/config/database.ts`

#### Hora 5: Database (1h)

- [ ] Copiar schema.prisma completo
- [ ] Rodar migration inicial
- [ ] Criar seed com admin padrao
- [ ] Testar conexao

**Comandos:**
```bash
npx prisma migrate dev --name init
npx prisma generate
npx prisma db seed
```

#### Hora 6-7: Frontend Landing (2h)

- [ ] Criar layout base
- [ ] Hero section
- [ ] Listagem de eventos (mock)
- [ ] Footer
- [ ] Configurar tema Tailwind

#### Hora 8: Docker + Integracao (1h)

- [ ] Criar docker-compose.yml
- [ ] Dockerfile frontend
- [ ] Dockerfile backend
- [ ] Testar tudo rodando junto

### Entregaveis Dia 1

- [x] Backend estruturado e rodando
- [x] Database com todas as tabelas
- [x] Frontend com landing page
- [x] Docker Compose funcional
- [x] Health check: `http://localhost:4000/health`

---

## DIA 2: Autenticacao + Dashboard

### Objetivo
- Sistema completo de autenticacao
- Cadastro de atletas
- Login/Logout
- Dashboard do atleta

### Tarefas

#### Backend (4h)

- [ ] Modulo auth completo
  - [ ] POST /auth/cadastro
  - [ ] POST /auth/login
  - [ ] POST /auth/refresh
  - [ ] POST /auth/logout
  - [ ] POST /auth/esqueci-senha
  - [ ] POST /auth/reset-senha
- [ ] Middleware de autenticacao
- [ ] Middleware de admin
- [ ] Modulo usuarios
  - [ ] GET /usuarios/me
  - [ ] PUT /usuarios/me
  - [ ] PUT /usuarios/me/senha

#### Frontend (4h)

- [ ] Pagina de login
- [ ] Pagina de cadastro
- [ ] Pagina esqueci senha
- [ ] Dashboard do atleta
- [ ] Pagina de perfil
- [ ] Store de autenticacao (Zustand)
- [ ] Hook useAuth
- [ ] Protecao de rotas

### Entregaveis Dia 2

- [x] Atleta consegue se cadastrar
- [x] Atleta consegue fazer login
- [x] Atleta ve seu dashboard
- [x] Atleta edita seu perfil

---

## DIA 3: Sistema de Eventos

### Objetivo
- CRUD completo de eventos (admin)
- Listagem publica de eventos
- Pagina de detalhes do evento

### Tarefas

#### Backend (4h)

- [ ] Modulo eventos
  - [ ] GET /eventos (publico, com filtros)
  - [ ] GET /eventos/:slug (publico)
  - [ ] POST /eventos (admin)
  - [ ] PUT /eventos/:id (admin)
  - [ ] DELETE /eventos/:id (admin)
  - [ ] POST /eventos/:id/publicar (admin)
- [ ] Modulo categorias
  - [ ] CRUD vinculado ao evento
- [ ] Modulo lotes
  - [ ] CRUD vinculado ao evento
- [ ] Upload de imagens

#### Frontend (4h)

- [ ] Listagem publica de eventos
- [ ] Pagina de detalhes do evento
- [ ] Exibicao de categorias e lotes
- [ ] Painel admin: lista de eventos
- [ ] Painel admin: criar/editar evento
- [ ] Painel admin: gerenciar categorias
- [ ] Painel admin: gerenciar lotes

### Entregaveis Dia 3

- [x] Admin cria eventos completos
- [x] Publico visualiza eventos
- [x] Pagina de evento com todas as infos

---

## DIA 4: Sistema de Inscricoes

### Objetivo
- Fluxo completo de inscricao
- Selecao de categoria e lote
- Aplicacao de cupons

### Tarefas

#### Backend (4h)

- [ ] Modulo inscricoes
  - [ ] POST /inscricoes (criar inscricao)
  - [ ] GET /inscricoes/minhas (atleta)
  - [ ] GET /inscricoes/:id (atleta)
  - [ ] PUT /inscricoes/:id/cancelar (atleta)
- [ ] Modulo cupons
  - [ ] POST /cupons/validar
  - [ ] CRUD cupons (admin)
- [ ] Validacoes de negocio
  - [ ] Vagas disponiveis
  - [ ] Lote vigente
  - [ ] Idade permitida
  - [ ] Genero da categoria

#### Frontend (4h)

- [ ] Fluxo de inscricao
  - [ ] Passo 1: Confirmar dados
  - [ ] Passo 2: Selecionar categoria
  - [ ] Passo 3: Aplicar cupom
  - [ ] Passo 4: Resumo
- [ ] Lista "Minhas Inscricoes"
- [ ] Detalhes da inscricao
- [ ] Painel admin: lista de inscritos

### Entregaveis Dia 4

- [x] Atleta se inscreve em evento
- [x] Atleta visualiza suas inscricoes
- [x] Cupons funcionam corretamente

---

## DIA 5: Integracao de Pagamentos

### Objetivo
- Integracao completa com Asaas
- PIX, Cartao e Boleto
- Webhooks para confirmacao

### Tarefas

#### Backend (6h)

- [ ] Cliente Asaas
  - [ ] Criar cliente (customer)
  - [ ] Criar cobranca PIX
  - [ ] Criar cobranca cartao
  - [ ] Criar cobranca boleto
  - [ ] Consultar status
- [ ] Modulo pagamentos
  - [ ] POST /pagamentos/criar
  - [ ] GET /pagamentos/:id/status
  - [ ] POST /webhooks/asaas
- [ ] Atualizacao de status
  - [ ] Confirmar inscricao quando pago
  - [ ] Expirar quando vencido

#### Frontend (2h)

- [ ] Selecao de metodo de pagamento
- [ ] Exibicao QR Code PIX
- [ ] Formulario de cartao
- [ ] Exibicao de boleto
- [ ] Tela de aguardando pagamento
- [ ] Tela de pagamento confirmado

### Entregaveis Dia 5

- [x] Pagamento via PIX funciona
- [x] Pagamento via cartao funciona
- [x] Webhook atualiza inscricao

---

## DIA 6-7: Painel Administrativo

### Objetivo
- Dashboard completo para admin
- Gestao de inscritos
- Relatorios e exportacao

### Tarefas

#### Dia 6 - Backend (8h)

- [ ] Dashboard stats
  - [ ] GET /admin/dashboard
  - [ ] Total inscricoes por evento
  - [ ] Receita por periodo
  - [ ] Inscricoes por status
- [ ] Gestao de inscricoes
  - [ ] GET /admin/inscricoes (com filtros)
  - [ ] PUT /admin/inscricoes/:id (editar)
  - [ ] POST /admin/inscricoes/:id/confirmar
  - [ ] POST /admin/inscricoes/:id/cancelar
  - [ ] POST /admin/inscricoes/:id/reembolsar
- [ ] Exportacao
  - [ ] GET /admin/inscricoes/exportar (CSV/Excel)
- [ ] Check-in de kit
  - [ ] POST /admin/inscricoes/:id/retirar-kit

#### Dia 7 - Frontend (8h)

- [ ] Dashboard admin
  - [ ] Cards com metricas
  - [ ] Graficos de inscricoes
  - [ ] Graficos de receita
- [ ] Lista de inscricoes
  - [ ] Filtros avancados
  - [ ] Busca por nome/CPF
  - [ ] Acoes em lote
- [ ] Detalhes da inscricao
  - [ ] Editar dados
  - [ ] Alterar status
  - [ ] Historico
- [ ] Exportacao
  - [ ] Botao exportar CSV
  - [ ] Selecao de campos
- [ ] Check-in de kit
  - [ ] Busca por numero/nome
  - [ ] Marcar como retirado

### Entregaveis Dia 6-7

- [x] Admin ve metricas do evento
- [x] Admin gerencia inscricoes
- [x] Admin exporta lista de inscritos
- [x] Admin faz check-in de kit

---

## DIA 8-9: Emails e Certificados

### Objetivo
- Sistema de emails transacionais
- Geracao de certificados PDF
- Filas de processamento

### Tarefas

#### Dia 8 - Emails (8h)

- [ ] Configurar Resend
- [ ] Templates de email
  - [ ] Confirmacao de cadastro
  - [ ] Inscricao realizada
  - [ ] Pagamento confirmado
  - [ ] Lembrete de evento
  - [ ] Reset de senha
- [ ] Filas com BullMQ
  - [ ] Configurar Redis
  - [ ] Job de envio de email
  - [ ] Retentativas automaticas

#### Dia 9 - Certificados (8h)

- [ ] Template de certificado
- [ ] Geracao de PDF
- [ ] Armazenamento (S3/R2)
- [ ] Envio por email
- [ ] Download na plataforma
- [ ] Endpoint admin para gerar em lote

### Entregaveis Dia 8-9

- [x] Emails enviados automaticamente
- [x] Certificados gerados apos evento
- [x] Atleta baixa certificado

---

## DIA 10: Testes e Deploy

### Objetivo
- Testes de carga
- Deploy em producao
- Configuracoes finais

### Tarefas

#### Testes (4h)

- [ ] Testes de integracao principais
- [ ] Teste de carga (k6 ou Artillery)
- [ ] Teste de fluxo completo
- [ ] Correcao de bugs encontrados

#### Deploy (4h)

- [ ] Configurar VPS
- [ ] Configurar dominio
- [ ] Instalar Docker
- [ ] Deploy com docker-compose
- [ ] Configurar SSL (Let's Encrypt)
- [ ] Configurar backup automatico
- [ ] Monitoramento basico

### Entregaveis Dia 10

- [x] Plataforma em producao
- [x] SSL funcionando
- [x] Backup automatico configurado

---

## Checklist Final

### Funcionalidades Core

- [ ] Cadastro de atletas
- [ ] Login/Logout
- [ ] Listagem de eventos
- [ ] Detalhes do evento
- [ ] Inscricao em evento
- [ ] Pagamento (PIX/Cartao/Boleto)
- [ ] Confirmacao automatica
- [ ] Area do atleta
- [ ] Painel admin

### Qualidade

- [ ] Validacao de formularios
- [ ] Tratamento de erros
- [ ] Loading states
- [ ] Responsividade mobile
- [ ] SEO basico

### Seguranca

- [ ] Autenticacao JWT
- [ ] Senhas hasheadas
- [ ] Rate limiting
- [ ] HTTPS
- [ ] Headers seguros

### Operacional

- [ ] Logs de auditoria
- [ ] Backup de banco
- [ ] Monitoramento
- [ ] Documentacao de deploy
