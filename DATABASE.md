# Banco de Dados - Conta Passos

## Requisitos

- Docker Desktop instalado
- Docker Compose

## Como Iniciar

### 1. Subir o banco de dados

```bash
# Na pasta do projeto
docker-compose up -d
```

### 2. Verificar se esta rodando

```bash
docker-compose ps
```

Saida esperada:
```
NAME                  STATUS    PORTS
conta-passos-db       running   0.0.0.0:5432->5432/tcp
conta-passos-pgadmin  running   0.0.0.0:5050->80/tcp
```

### 3. Verificar logs

```bash
docker-compose logs postgres
```

Deve aparecer no final:
```
Banco de dados inicializado com sucesso!
```

## Acessos

### PostgreSQL

| Item | Valor |
|------|-------|
| Host | localhost |
| Porta | 5432 |
| Database | contapassos |
| Usuario | postgres |
| Senha | postgres123 |

**String de conexao:**
```
postgresql://postgres:postgres123@localhost:5432/contapassos
```

### PgAdmin (Interface Grafica)

| Item | Valor |
|------|-------|
| URL | http://localhost:5050 |
| Email | admin@contapassos.com.br |
| Senha | admin123 |

#### Configurar conexao no PgAdmin:

1. Acesse http://localhost:5050
2. Login com as credenciais acima
3. Clique em "Add New Server"
4. Na aba "General": Name = `Conta Passos`
5. Na aba "Connection":
   - Host: `postgres` (nome do container)
   - Port: `5432`
   - Database: `contapassos`
   - Username: `postgres`
   - Password: `postgres123`
6. Clique em "Save"

## Usuario Admin Padrao

| Campo | Valor |
|-------|-------|
| Email | admin@contapassos.com.br |
| Senha | admin123 |
| Tipo | ADMIN |

## Comandos Uteis

### Parar containers
```bash
docker-compose down
```

### Parar e remover dados (reset completo)
```bash
docker-compose down -v
```

### Reiniciar banco (reset completo)
```bash
docker-compose down -v
docker-compose up -d
```

### Acessar terminal do PostgreSQL
```bash
docker exec -it conta-passos-db psql -U postgres -d contapassos
```

### Executar query direto
```bash
docker exec -it conta-passos-db psql -U postgres -d contapassos -c "SELECT * FROM usuarios;"
```

### Backup do banco
```bash
docker exec -t conta-passos-db pg_dump -U postgres contapassos > backup.sql
```

### Restaurar backup
```bash
docker exec -i conta-passos-db psql -U postgres contapassos < backup.sql
```

## Estrutura das Tabelas

| Tabela | Descricao |
|--------|-----------|
| usuarios | Atletas e administradores |
| sessoes | Sessoes de autenticacao |
| eventos | Corridas/maratonas |
| categorias | Modalidades (5km, 10km, etc) |
| lotes | Precos por periodo |
| cupons | Cupons de desconto |
| inscricoes | Inscricoes dos atletas |
| pagamentos | Pagamentos via Asaas |
| configuracoes | Config geral (singleton) |
| logs_auditoria | Logs de acoes |

## Troubleshooting

### Porta 5432 em uso
```bash
# Ver o que esta usando a porta
netstat -ano | findstr :5432

# Ou mudar a porta no docker-compose.yml
ports:
  - "5433:5432"
```

### Container nao inicia
```bash
# Ver logs detalhados
docker-compose logs -f postgres
```

### Resetar tudo
```bash
docker-compose down -v
docker system prune -f
docker-compose up -d
```
