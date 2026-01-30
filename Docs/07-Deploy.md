# Deploy e Configuracoes

## Docker Compose - Desenvolvimento

```yaml
# docker-compose.yml

version: '3.8'

services:
  postgres:
    image: postgres:16-alpine
    container_name: conta-passos-db
    environment:
      POSTGRES_DB: contapassos
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: postgres
    volumes:
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres"]
      interval: 5s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    container_name: conta-passos-redis
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data

  backend:
    build: ./backend
    container_name: conta-passos-backend
    environment:
      NODE_ENV: development
      PORT: 4000
      DATABASE_URL: postgresql://postgres:postgres@postgres:5432/contapassos
      JWT_SECRET: meu-jwt-secret-super-secreto-aqui-32chars
      FRONTEND_URL: http://localhost:3000
    ports:
      - "4000:4000"
    depends_on:
      postgres:
        condition: service_healthy
    volumes:
      - ./backend/src:/app/src
    command: npm run dev

  frontend:
    build: ./frontend
    container_name: conta-passos-frontend
    environment:
      NEXT_PUBLIC_API_URL: http://localhost:4000
    ports:
      - "3000:3000"
    depends_on:
      - backend
    volumes:
      - ./frontend/src:/app/src
    command: npm run dev

volumes:
  postgres_data:
  redis_data:
```

---

## Docker Compose - Producao

```yaml
# docker-compose.prod.yml

version: '3.8'

services:
  postgres:
    image: postgres:16-alpine
    container_name: conta-passos-db
    environment:
      POSTGRES_DB: ${POSTGRES_DB}
      POSTGRES_USER: ${POSTGRES_USER}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./database/backups:/backups
    restart: unless-stopped
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER}"]
      interval: 10s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    container_name: conta-passos-redis
    volumes:
      - redis_data:/data
    restart: unless-stopped

  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile.prod
    container_name: conta-passos-backend
    environment:
      NODE_ENV: production
      PORT: 4000
      DATABASE_URL: postgresql://${POSTGRES_USER}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB}
      REDIS_URL: redis://redis:6379
      JWT_SECRET: ${JWT_SECRET}
      FRONTEND_URL: ${FRONTEND_URL}
      ASAAS_API_KEY: ${ASAAS_API_KEY}
      ASAAS_ENVIRONMENT: production
      RESEND_API_KEY: ${RESEND_API_KEY}
    depends_on:
      postgres:
        condition: service_healthy
    restart: unless-stopped

  frontend:
    build:
      context: ./frontend
      dockerfile: Dockerfile.prod
    container_name: conta-passos-frontend
    environment:
      NEXT_PUBLIC_API_URL: ${API_URL}
    depends_on:
      - backend
    restart: unless-stopped

  nginx:
    image: nginx:alpine
    container_name: conta-passos-nginx
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf
      - ./nginx/conf.d:/etc/nginx/conf.d
      - ./nginx/ssl:/etc/nginx/ssl
      - ./certbot/www:/var/www/certbot
      - ./certbot/conf:/etc/letsencrypt
    depends_on:
      - frontend
      - backend
    restart: unless-stopped

  certbot:
    image: certbot/certbot
    volumes:
      - ./certbot/www:/var/www/certbot
      - ./certbot/conf:/etc/letsencrypt
    entrypoint: "/bin/sh -c 'trap exit TERM; while :; do certbot renew; sleep 12h & wait $${!}; done;'"

volumes:
  postgres_data:
  redis_data:
```

---

## Dockerfile Backend

```dockerfile
# backend/Dockerfile.prod

FROM node:20-alpine AS builder

WORKDIR /app

COPY package*.json ./
COPY prisma ./prisma/

RUN npm ci

COPY . .

RUN npm run build
RUN npx prisma generate

FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./
COPY --from=builder /app/prisma ./prisma

EXPOSE 4000

CMD ["npm", "start"]
```

---

## Dockerfile Frontend

```dockerfile
# frontend/Dockerfile.prod

FROM node:20-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci

FROM node:20-alpine AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NEXT_TELEMETRY_DISABLED 1

RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED 1

RUN addgroup --system --gid 1001 nodejs
RUN adduser --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

ENV PORT 3000
ENV HOSTNAME "0.0.0.0"

CMD ["node", "server.js"]
```

---

## Nginx Config

```nginx
# nginx/conf.d/default.conf

upstream frontend {
    server frontend:3000;
}

upstream backend {
    server backend:4000;
}

server {
    listen 80;
    server_name contapassos.com.br www.contapassos.com.br;

    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
    }

    location / {
        return 301 https://$host$request_uri;
    }
}

server {
    listen 443 ssl http2;
    server_name contapassos.com.br www.contapassos.com.br;

    ssl_certificate /etc/letsencrypt/live/contapassos.com.br/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/contapassos.com.br/privkey.pem;

    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_prefer_server_ciphers off;

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;

    # Frontend
    location / {
        proxy_pass http://frontend;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # API
    location /api {
        proxy_pass http://backend;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Webhooks
    location /webhooks {
        proxy_pass http://backend;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

---

## Variaveis de Ambiente

### .env.example

```env
# Database
POSTGRES_DB=contapassos
POSTGRES_USER=postgres
POSTGRES_PASSWORD=senha_super_segura_aqui

# Backend
NODE_ENV=production
PORT=4000
DATABASE_URL=postgresql://postgres:senha@postgres:5432/contapassos
REDIS_URL=redis://redis:6379

# JWT
JWT_SECRET=sua_chave_jwt_super_secreta_com_pelo_menos_32_caracteres

# URLs
FRONTEND_URL=https://contapassos.com.br
API_URL=https://api.contapassos.com.br

# Asaas
ASAAS_API_KEY=sua_api_key_do_asaas
ASAAS_ENVIRONMENT=production
ASAAS_WEBHOOK_TOKEN=token_para_validar_webhooks

# Resend (Email)
RESEND_API_KEY=re_xxxxxxxxxxxx

# Storage (opcional)
S3_BUCKET=conta-passos
S3_REGION=us-east-1
S3_ACCESS_KEY=xxxx
S3_SECRET_KEY=xxxx
```

---

## Scripts de Deploy

### scripts/deploy.sh

```bash
#!/bin/bash

set -e

echo "=== Iniciando deploy ==="

# Pull das imagens mais recentes
echo "Baixando codigo mais recente..."
git pull origin main

# Build e restart
echo "Construindo e reiniciando containers..."
docker-compose -f docker-compose.prod.yml build
docker-compose -f docker-compose.prod.yml up -d

# Migrations
echo "Rodando migrations..."
docker-compose -f docker-compose.prod.yml exec backend npx prisma migrate deploy

# Limpar imagens antigas
echo "Limpando imagens antigas..."
docker image prune -f

echo "=== Deploy concluido! ==="
```

### scripts/backup.sh

```bash
#!/bin/bash

set -e

BACKUP_DIR="./database/backups"
DATE=$(date +%Y%m%d_%H%M%S)
FILENAME="backup_${DATE}.sql"

echo "=== Iniciando backup ==="

# Criar backup
docker-compose -f docker-compose.prod.yml exec -T postgres \
  pg_dump -U postgres contapassos > "${BACKUP_DIR}/${FILENAME}"

# Comprimir
gzip "${BACKUP_DIR}/${FILENAME}"

# Manter apenas ultimos 7 dias
find ${BACKUP_DIR} -name "backup_*.sql.gz" -mtime +7 -delete

echo "=== Backup concluido: ${FILENAME}.gz ==="
```

### scripts/restore.sh

```bash
#!/bin/bash

set -e

if [ -z "$1" ]; then
  echo "Uso: ./restore.sh backup_YYYYMMDD_HHMMSS.sql.gz"
  exit 1
fi

BACKUP_FILE="./database/backups/$1"

if [ ! -f "$BACKUP_FILE" ]; then
  echo "Arquivo nao encontrado: $BACKUP_FILE"
  exit 1
fi

echo "=== Restaurando backup: $1 ==="

# Descomprimir se necessario
if [[ "$BACKUP_FILE" == *.gz ]]; then
  gunzip -k "$BACKUP_FILE"
  BACKUP_FILE="${BACKUP_FILE%.gz}"
fi

# Restaurar
docker-compose -f docker-compose.prod.yml exec -T postgres \
  psql -U postgres contapassos < "$BACKUP_FILE"

echo "=== Restore concluido! ==="
```

---

## Checklist de Deploy

### Pre-Deploy

- [ ] Variaveis de ambiente configuradas
- [ ] Dominio configurado (DNS)
- [ ] Conta Asaas configurada
- [ ] API Key Resend configurada

### Deploy Inicial

```bash
# 1. Clonar repositorio
git clone https://github.com/contapassos/plataforma.git
cd plataforma

# 2. Copiar e editar .env
cp .env.example .env
nano .env

# 3. Criar SSL inicial (sem HTTPS ainda)
# Editar nginx para apenas HTTP primeiro

# 4. Subir containers
docker-compose -f docker-compose.prod.yml up -d

# 5. Gerar certificado SSL
docker-compose -f docker-compose.prod.yml run --rm certbot certonly \
  --webroot --webroot-path=/var/www/certbot \
  -d contapassos.com.br -d www.contapassos.com.br

# 6. Reconfigurar nginx com SSL e reiniciar
docker-compose -f docker-compose.prod.yml restart nginx

# 7. Rodar migrations
docker-compose -f docker-compose.prod.yml exec backend npx prisma migrate deploy

# 8. Rodar seed
docker-compose -f docker-compose.prod.yml exec backend npx prisma db seed
```

### Pos-Deploy

- [ ] Testar homepage
- [ ] Testar cadastro
- [ ] Testar login
- [ ] Testar fluxo de inscricao
- [ ] Testar pagamento (sandbox)
- [ ] Configurar backup automatico (cron)
- [ ] Configurar monitoramento

### Cron para Backup Automatico

```bash
# Adicionar ao crontab
crontab -e

# Backup diario as 3h da manha
0 3 * * * /home/deploy/plataforma/scripts/backup.sh >> /var/log/backup.log 2>&1
```

---

## Monitoramento

### Health Check

```bash
# Verificar se tudo esta rodando
curl https://api.contapassos.com.br/health

# Resposta esperada
{"status":"ok","timestamp":"2024-01-15T10:00:00.000Z"}
```

### Logs

```bash
# Ver logs de todos os servicos
docker-compose -f docker-compose.prod.yml logs -f

# Ver logs de servico especifico
docker-compose -f docker-compose.prod.yml logs -f backend

# Ver logs do nginx
docker-compose -f docker-compose.prod.yml logs -f nginx
```

### Metricas do Container

```bash
# CPU e memoria
docker stats

# Espaco em disco
df -h
docker system df
```
