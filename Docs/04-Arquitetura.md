# Arquitetura do Sistema

## Estrutura de Pastas

```
conta-passos/
|
+-- frontend/                    # Next.js 14
|   +-- src/
|   |   +-- app/                 # App Router
|   |   |   +-- (auth)/          # Rotas de autenticacao
|   |   |   |   +-- login/
|   |   |   |   +-- cadastro/
|   |   |   |   +-- esqueci-senha/
|   |   |   |
|   |   |   +-- (public)/        # Rotas publicas
|   |   |   |   +-- eventos/
|   |   |   |   +-- evento/[slug]/
|   |   |   |
|   |   |   +-- (atleta)/        # Area do atleta (protegida)
|   |   |   |   +-- dashboard/
|   |   |   |   +-- minhas-inscricoes/
|   |   |   |   +-- perfil/
|   |   |   |
|   |   |   +-- (admin)/         # Area administrativa (protegida)
|   |   |   |   +-- dashboard/
|   |   |   |   +-- eventos/
|   |   |   |   +-- inscricoes/
|   |   |   |   +-- usuarios/
|   |   |   |   +-- financeiro/
|   |   |   |   +-- configuracoes/
|   |   |   |
|   |   |   +-- api/             # API Routes (se necessario)
|   |   |   +-- layout.tsx
|   |   |   +-- page.tsx         # Landing page
|   |   |
|   |   +-- components/
|   |   |   +-- ui/              # shadcn/ui components
|   |   |   +-- layout/          # Header, Footer, Sidebar
|   |   |   +-- forms/           # Formularios reutilizaveis
|   |   |   +-- cards/           # Cards de evento, inscricao
|   |   |   +-- tables/          # Tabelas de dados
|   |   |
|   |   +-- hooks/               # Custom hooks
|   |   |   +-- useAuth.ts
|   |   |   +-- useEventos.ts
|   |   |   +-- useInscricao.ts
|   |   |
|   |   +-- lib/                 # Utilitarios
|   |   |   +-- api.ts           # Axios instance
|   |   |   +-- utils.ts         # Funcoes auxiliares
|   |   |   +-- validations.ts   # Schemas Zod
|   |   |
|   |   +-- store/               # Zustand stores
|   |   |   +-- auth.store.ts
|   |   |   +-- cart.store.ts
|   |   |
|   |   +-- types/               # TypeScript types
|   |       +-- index.ts
|   |       +-- api.ts
|   |
|   +-- public/
|   |   +-- images/
|   |   +-- icons/
|   |
|   +-- Dockerfile
|   +-- package.json
|   +-- tailwind.config.ts
|   +-- next.config.js
|
+-- backend/                     # Fastify + Prisma
|   +-- src/
|   |   +-- server.ts            # Entry point
|   |   +-- app.ts               # Fastify app setup
|   |   |
|   |   +-- config/
|   |   |   +-- env.ts           # Environment variables
|   |   |   +-- database.ts      # Prisma client
|   |   |   +-- redis.ts         # Redis client
|   |   |
|   |   +-- modules/             # Feature modules
|   |   |   +-- auth/
|   |   |   |   +-- auth.routes.ts
|   |   |   |   +-- auth.controller.ts
|   |   |   |   +-- auth.service.ts
|   |   |   |   +-- auth.schema.ts
|   |   |   |
|   |   |   +-- usuarios/
|   |   |   |   +-- usuarios.routes.ts
|   |   |   |   +-- usuarios.controller.ts
|   |   |   |   +-- usuarios.service.ts
|   |   |   |   +-- usuarios.schema.ts
|   |   |   |
|   |   |   +-- eventos/
|   |   |   |   +-- eventos.routes.ts
|   |   |   |   +-- eventos.controller.ts
|   |   |   |   +-- eventos.service.ts
|   |   |   |   +-- eventos.schema.ts
|   |   |   |
|   |   |   +-- inscricoes/
|   |   |   |   +-- inscricoes.routes.ts
|   |   |   |   +-- inscricoes.controller.ts
|   |   |   |   +-- inscricoes.service.ts
|   |   |   |   +-- inscricoes.schema.ts
|   |   |   |
|   |   |   +-- pagamentos/
|   |   |   |   +-- pagamentos.routes.ts
|   |   |   |   +-- pagamentos.controller.ts
|   |   |   |   +-- pagamentos.service.ts
|   |   |   |   +-- pagamentos.schema.ts
|   |   |   |   +-- asaas.client.ts
|   |   |   |
|   |   |   +-- cupons/
|   |   |   +-- categorias/
|   |   |   +-- lotes/
|   |   |   +-- configuracoes/
|   |   |
|   |   +-- middlewares/
|   |   |   +-- auth.middleware.ts
|   |   |   +-- admin.middleware.ts
|   |   |   +-- error.middleware.ts
|   |   |
|   |   +-- utils/
|   |   |   +-- hash.ts          # bcrypt
|   |   |   +-- jwt.ts           # JWT utils
|   |   |   +-- cpf.ts           # Validacao CPF
|   |   |   +-- formatters.ts    # Formatacao de valores
|   |   |
|   |   +-- services/
|   |   |   +-- email/
|   |   |   |   +-- email.service.ts
|   |   |   |   +-- templates/
|   |   |   |
|   |   |   +-- storage/
|   |   |   |   +-- storage.service.ts
|   |   |   |
|   |   |   +-- pdf/
|   |   |       +-- certificado.service.ts
|   |   |
|   |   +-- jobs/
|   |       +-- queue.ts
|   |       +-- email.job.ts
|   |       +-- certificado.job.ts
|   |
|   +-- prisma/
|   |   +-- schema.prisma
|   |   +-- migrations/
|   |   +-- seed.ts
|   |
|   +-- tests/
|   +-- Dockerfile
|   +-- package.json
|   +-- tsconfig.json
|
+-- nginx/
|   +-- nginx.conf
|   +-- ssl/
|   +-- conf.d/
|
+-- database/
|   +-- init.sql
|   +-- backups/
|
+-- scripts/
|   +-- setup.sh
|   +-- deploy.sh
|   +-- backup.sh
|   +-- restore.sh
|
+-- docker-compose.yml
+-- docker-compose.prod.yml
+-- .env.example
+-- .gitignore
```

---

## Stack Tecnologica Detalhada

### Frontend

| Tecnologia | Versao | Proposito |
|------------|--------|-----------|
| Next.js | 14.x | Framework React com SSR/SSG |
| TypeScript | 5.x | Tipagem estatica |
| Tailwind CSS | 3.x | Estilizacao utilitaria |
| shadcn/ui | latest | Componentes UI |
| Zustand | 4.x | Gerenciamento de estado |
| React Hook Form | 7.x | Formularios |
| Zod | 3.x | Validacao de schemas |
| Axios | 1.x | Cliente HTTP |

### Backend

| Tecnologia | Versao | Proposito |
|------------|--------|-----------|
| Fastify | 4.x | Framework HTTP |
| TypeScript | 5.x | Tipagem estatica |
| Prisma | 5.x | ORM |
| PostgreSQL | 16 | Banco de dados |
| Redis | 7.x | Cache e filas |
| BullMQ | 5.x | Processamento de filas |
| bcryptjs | 2.x | Hash de senhas |
| jsonwebtoken | 9.x | Autenticacao JWT |
| Zod | 3.x | Validacao |

### Servicos Externos

| Servico | Proposito |
|---------|-----------|
| Asaas | Gateway de pagamento |
| Resend | Envio de emails transacionais |
| Cloudflare R2 / AWS S3 | Armazenamento de arquivos |

### DevOps

| Tecnologia | Proposito |
|------------|-----------|
| Docker | Containerizacao |
| Docker Compose | Orquestracao local |
| Nginx | Reverse proxy |
| Let's Encrypt | SSL/TLS |

---

## Fluxos Principais

### Fluxo de Autenticacao

```
+--------+     +----------+     +----------+     +----------+
| Cliente| --> | Frontend | --> | Backend  | --> | Database |
+--------+     +----------+     +----------+     +----------+
     |              |                |                |
     |  1. Login    |                |                |
     |------------->|                |                |
     |              | 2. POST /auth  |                |
     |              |--------------->|                |
     |              |                | 3. Verifica    |
     |              |                |    credenciais |
     |              |                |--------------->|
     |              |                |<---------------|
     |              |                | 4. Gera JWT    |
     |              |<---------------|                |
     |              | 5. Salva token |                |
     | 6. Redireciona               |                |
     |<-------------|                |                |
```

### Fluxo de Inscricao

```
+----------+     +----------+     +----------+     +-------+
| Atleta   | --> | Frontend | --> | Backend  | --> | Asaas |
+----------+     +----------+     +----------+     +-------+
     |              |                |               |
     | 1. Seleciona |                |               |
     |    evento    |                |               |
     |------------->|                |               |
     | 2. Escolhe   |                |               |
     |    categoria |                |               |
     |------------->|                |               |
     | 3. Aplica    |                |               |
     |    cupom     |                |               |
     |------------->| 4. Valida cupom|               |
     |              |--------------->|               |
     |              |<---------------|               |
     | 5. Finaliza  |                |               |
     |    inscricao |                |               |
     |------------->| 6. Cria        |               |
     |              |    inscricao   |               |
     |              |--------------->| 7. Cria       |
     |              |                |    cobranca   |
     |              |                |-------------->|
     |              |                |<--------------|
     |              |<---------------| 8. QR PIX     |
     |              |                |               |
     | 9. Exibe QR  |                |               |
     |<-------------|                |               |
     |              |                |               |
     | 10. Paga PIX |                | 11. Webhook   |
     |--------------------------------|-------------->|
     |              |                |<--------------|
     |              |                | 12. Confirma  |
     |              |<---------------|    inscricao  |
     |              | 13. Email      |               |
     |<-------------|                |               |
```

---

## Arquitetura de Modulos (Backend)

Cada modulo segue a estrutura:

```
modulo/
+-- modulo.routes.ts      # Definicao de rotas
+-- modulo.controller.ts  # Handlers das rotas
+-- modulo.service.ts     # Logica de negocio
+-- modulo.schema.ts      # Schemas Zod para validacao
```

### Exemplo: Modulo de Auth

```typescript
// auth.routes.ts
export async function authRoutes(app: FastifyInstance) {
  app.post('/login', loginController);
  app.post('/cadastro', cadastroController);
  app.post('/refresh', refreshController);
  app.post('/logout', { preHandler: [authMiddleware] }, logoutController);
}

// auth.controller.ts
export async function loginController(request, reply) {
  const { email, senha } = loginSchema.parse(request.body);
  const result = await authService.login(email, senha);
  return reply.send(result);
}

// auth.service.ts
export const authService = {
  async login(email: string, senha: string) {
    const usuario = await prisma.usuario.findUnique({ where: { email } });
    if (!usuario || !await bcrypt.compare(senha, usuario.senha)) {
      throw new UnauthorizedError('Credenciais invalidas');
    }
    const token = jwt.sign({ sub: usuario.id }, env.JWT_SECRET);
    return { token, usuario: omit(usuario, ['senha']) };
  }
};
```

---

## Seguranca

### Autenticacao

- JWT com expiracao configuravel (padrao: 7 dias)
- Refresh tokens para renovacao
- Senhas hasheadas com bcrypt (cost factor: 10)

### Protecao de Rotas

- Middleware de autenticacao para rotas protegidas
- Middleware de admin para rotas administrativas
- Rate limiting (100 req/15min por IP)

### Validacao

- Todas as entradas validadas com Zod
- Sanitizacao de dados antes de salvar
- Validacao de CPF com digitos verificadores

### Headers de Seguranca

- Helmet para headers HTTP seguros
- CORS configurado para dominio especifico
- HTTPS obrigatorio em producao
