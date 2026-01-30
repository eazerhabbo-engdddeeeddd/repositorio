# Documentacao da API

## Informacoes Gerais

| Item | Valor |
|------|-------|
| Base URL (dev) | `http://localhost:4000/api` |
| Base URL (prod) | `https://api.contapassos.com.br/api` |
| Autenticacao | Bearer Token (JWT) |
| Content-Type | application/json |

---

## Autenticacao

### POST /auth/cadastro

Cadastra um novo atleta.

**Request:**
```json
{
  "nome": "Joao Silva",
  "email": "joao@email.com",
  "senha": "minhasenha123",
  "cpf": "12345678901",
  "telefone": "61999999999",
  "dataNascimento": "1990-05-15",
  "sexo": "M"
}
```

**Response 201:**
```json
{
  "message": "Cadastro realizado com sucesso",
  "usuario": {
    "id": "clx...",
    "nome": "Joao Silva",
    "email": "joao@email.com"
  },
  "token": "eyJhbG..."
}
```

**Erros:**
- 400: Dados invalidos
- 409: Email ou CPF ja cadastrado

---

### POST /auth/login

Autentica um usuario.

**Request:**
```json
{
  "email": "joao@email.com",
  "senha": "minhasenha123"
}
```

**Response 200:**
```json
{
  "token": "eyJhbG...",
  "usuario": {
    "id": "clx...",
    "nome": "Joao Silva",
    "email": "joao@email.com",
    "tipo": "ATLETA"
  }
}
```

**Erros:**
- 401: Credenciais invalidas

---

### POST /auth/refresh

Renova o token de acesso.

**Headers:**
```
Authorization: Bearer <token_atual>
```

**Response 200:**
```json
{
  "token": "eyJhbG..."
}
```

---

### POST /auth/esqueci-senha

Solicita reset de senha.

**Request:**
```json
{
  "email": "joao@email.com"
}
```

**Response 200:**
```json
{
  "message": "Email de recuperacao enviado"
}
```

---

### POST /auth/reset-senha

Reseta a senha com token recebido por email.

**Request:**
```json
{
  "token": "abc123...",
  "novaSenha": "novasenha456"
}
```

**Response 200:**
```json
{
  "message": "Senha alterada com sucesso"
}
```

---

## Usuarios

### GET /usuarios/me

Retorna dados do usuario logado.

**Headers:**
```
Authorization: Bearer <token>
```

**Response 200:**
```json
{
  "id": "clx...",
  "email": "joao@email.com",
  "nome": "Joao Silva",
  "cpf": "12345678901",
  "telefone": "61999999999",
  "dataNascimento": "1990-05-15",
  "sexo": "M",
  "cidade": "Brasilia",
  "estado": "DF",
  "equipe": "Corredores DF",
  "pcd": false,
  "newsletter": true,
  "criadoEm": "2024-01-15T10:00:00Z"
}
```

---

### PUT /usuarios/me

Atualiza dados do usuario logado.

**Headers:**
```
Authorization: Bearer <token>
```

**Request:**
```json
{
  "nome": "Joao Silva Santos",
  "telefone": "61988888888",
  "cidade": "Brasilia",
  "estado": "DF",
  "equipe": "Runners BSB"
}
```

**Response 200:**
```json
{
  "message": "Dados atualizados com sucesso",
  "usuario": { ... }
}
```

---

### PUT /usuarios/me/senha

Altera a senha do usuario logado.

**Headers:**
```
Authorization: Bearer <token>
```

**Request:**
```json
{
  "senhaAtual": "minhasenha123",
  "novaSenha": "novasenha456"
}
```

**Response 200:**
```json
{
  "message": "Senha alterada com sucesso"
}
```

---

## Eventos

### GET /eventos

Lista eventos publicos.

**Query Parameters:**
| Param | Tipo | Descricao |
|-------|------|-----------|
| status | string | Filtrar por status (PUBLICADO, INSCRICOES_ABERTAS) |
| cidade | string | Filtrar por cidade |
| dataInicio | date | Data minima do evento |
| dataFim | date | Data maxima do evento |
| page | number | Pagina (padrao: 1) |
| limit | number | Itens por pagina (padrao: 10) |

**Response 200:**
```json
{
  "eventos": [
    {
      "id": "clx...",
      "titulo": "Corrida de Sao Joao",
      "slug": "corrida-sao-joao-2024",
      "dataEvento": "2024-06-24T06:00:00Z",
      "cidade": "Brasilia",
      "estado": "DF",
      "imagemCapa": "https://...",
      "status": "INSCRICOES_ABERTAS",
      "categorias": [
        { "id": "...", "nome": "5km", "vagasTotal": 500, "vagasOcupadas": 150 }
      ],
      "loteAtivo": {
        "id": "...",
        "nome": "1o Lote",
        "valor": 8000,
        "dataFim": "2024-05-31"
      }
    }
  ],
  "total": 25,
  "page": 1,
  "totalPages": 3
}
```

---

### GET /eventos/:slug

Retorna detalhes de um evento.

**Response 200:**
```json
{
  "id": "clx...",
  "titulo": "Corrida de Sao Joao",
  "slug": "corrida-sao-joao-2024",
  "descricao": "A tradicional corrida...",
  "regulamento": "1. Os atletas devem...",
  "dataEvento": "2024-06-24T06:00:00Z",
  "horarioLargada": "06:00",
  "localNome": "Parque da Cidade",
  "endereco": "Eixo Monumental",
  "cidade": "Brasilia",
  "estado": "DF",
  "coordenadas": "-15.7942,-47.8825",
  "imagemCapa": "https://...",
  "imagemBanner": "https://...",
  "galeria": ["https://..."],
  "possuiKit": true,
  "descricaoKit": "Camiseta, numero de peito...",
  "tamanhosDisponiveis": ["PP", "P", "M", "G", "GG"],
  "localRetirada": "Shopping X",
  "dataRetiradaInicio": "2024-06-20",
  "dataRetiradaFim": "2024-06-23",
  "horarioRetirada": "10:00 as 20:00",
  "mapaPercurso": "https://...",
  "status": "INSCRICOES_ABERTAS",
  "categorias": [
    {
      "id": "...",
      "nome": "5km Masculino",
      "distancia": "5km",
      "genero": "MASCULINO",
      "vagasTotal": 300,
      "vagasOcupadas": 100
    },
    {
      "id": "...",
      "nome": "5km Feminino",
      "distancia": "5km",
      "genero": "FEMININO",
      "vagasTotal": 300,
      "vagasOcupadas": 80
    }
  ],
  "lotes": [
    {
      "id": "...",
      "nome": "1o Lote",
      "valor": 8000,
      "valorPcd": 4000,
      "dataInicio": "2024-01-01",
      "dataFim": "2024-05-31",
      "status": "ATIVO"
    },
    {
      "id": "...",
      "nome": "2o Lote",
      "valor": 10000,
      "dataInicio": "2024-06-01",
      "dataFim": "2024-06-20",
      "status": "INATIVO"
    }
  ]
}
```

---

## Inscricoes

### POST /inscricoes

Cria uma nova inscricao.

**Headers:**
```
Authorization: Bearer <token>
```

**Request:**
```json
{
  "eventoId": "clx...",
  "categoriaId": "clx...",
  "loteId": "clx...",
  "cupomCodigo": "DESCONTO10",
  "tamanhoKit": "M",
  "equipe": "Runners BSB",
  "tempoEstimado": "30min"
}
```

**Response 201:**
```json
{
  "inscricao": {
    "id": "clx...",
    "numero": 1234,
    "status": "PENDENTE_PAGAMENTO",
    "valorInscricao": 8000,
    "valorDesconto": 800,
    "valorFinal": 7200
  },
  "pagamento": {
    "id": "clx...",
    "metodos": ["PIX", "CARTAO_CREDITO", "BOLETO"]
  }
}
```

**Erros:**
- 400: Dados invalidos
- 400: Vagas esgotadas
- 400: Lote expirado
- 400: Idade nao permitida
- 409: Ja inscrito neste evento

---

### GET /inscricoes/minhas

Lista inscricoes do usuario logado.

**Headers:**
```
Authorization: Bearer <token>
```

**Response 200:**
```json
{
  "inscricoes": [
    {
      "id": "clx...",
      "numero": 1234,
      "status": "CONFIRMADA",
      "evento": {
        "id": "...",
        "titulo": "Corrida de Sao Joao",
        "dataEvento": "2024-06-24",
        "imagemCapa": "https://..."
      },
      "categoria": {
        "nome": "5km Masculino"
      },
      "valorFinal": 7200,
      "kitRetirado": false
    }
  ]
}
```

---

### GET /inscricoes/:id

Retorna detalhes de uma inscricao.

**Headers:**
```
Authorization: Bearer <token>
```

**Response 200:**
```json
{
  "id": "clx...",
  "numero": 1234,
  "status": "CONFIRMADA",
  "nomeAtleta": "Joao Silva",
  "cpf": "123.456.789-01",
  "email": "joao@email.com",
  "evento": { ... },
  "categoria": { ... },
  "lote": { ... },
  "valorInscricao": 8000,
  "valorDesconto": 800,
  "valorFinal": 7200,
  "tamanhoKit": "M",
  "kitRetirado": false,
  "pagamento": {
    "status": "APROVADO",
    "metodoPagamento": "PIX",
    "pagamentoEm": "2024-01-15T10:30:00Z"
  },
  "certificadoUrl": null,
  "tempoOficial": null,
  "criadoEm": "2024-01-15T10:00:00Z",
  "confirmadaEm": "2024-01-15T10:30:00Z"
}
```

---

## Pagamentos

### POST /pagamentos/criar

Cria uma cobranca para a inscricao.

**Headers:**
```
Authorization: Bearer <token>
```

**Request:**
```json
{
  "inscricaoId": "clx...",
  "metodoPagamento": "PIX"
}
```

**Response 201 (PIX):**
```json
{
  "id": "clx...",
  "status": "PENDENTE",
  "metodoPagamento": "PIX",
  "valor": 7200,
  "pix": {
    "qrCode": "data:image/png;base64,...",
    "copiaECola": "00020126...",
    "expiresEm": "2024-01-16T10:00:00Z"
  }
}
```

**Response 201 (Boleto):**
```json
{
  "id": "clx...",
  "status": "PENDENTE",
  "metodoPagamento": "BOLETO",
  "valor": 7200,
  "boleto": {
    "url": "https://...",
    "linhaDigitavel": "12345.67890...",
    "vencimento": "2024-01-20"
  }
}
```

---

### POST /pagamentos/cartao

Processa pagamento com cartao.

**Headers:**
```
Authorization: Bearer <token>
```

**Request:**
```json
{
  "inscricaoId": "clx...",
  "cartao": {
    "numero": "4111111111111111",
    "nome": "JOAO SILVA",
    "validade": "12/28",
    "cvv": "123"
  },
  "parcelas": 1
}
```

**Response 200:**
```json
{
  "id": "clx...",
  "status": "APROVADO",
  "metodoPagamento": "CARTAO_CREDITO",
  "valor": 7200
}
```

---

### GET /pagamentos/:id/status

Consulta status do pagamento.

**Headers:**
```
Authorization: Bearer <token>
```

**Response 200:**
```json
{
  "id": "clx...",
  "status": "APROVADO",
  "metodoPagamento": "PIX",
  "valor": 7200,
  "pagamentoEm": "2024-01-15T10:30:00Z"
}
```

---

## Cupons

### POST /cupons/validar

Valida um cupom de desconto.

**Headers:**
```
Authorization: Bearer <token>
```

**Request:**
```json
{
  "codigo": "DESCONTO10",
  "eventoId": "clx...",
  "valorOriginal": 8000
}
```

**Response 200:**
```json
{
  "valido": true,
  "cupom": {
    "codigo": "DESCONTO10",
    "tipo": "PORCENTAGEM",
    "valor": 10
  },
  "desconto": 800,
  "valorFinal": 7200
}
```

**Erros:**
- 400: Cupom invalido
- 400: Cupom expirado
- 400: Cupom esgotado

---

## Webhooks

### POST /webhooks/asaas

Recebe notificacoes do Asaas.

**Headers:**
```
asaas-webhook-token: <token_configurado>
```

**Eventos tratados:**
- `PAYMENT_CONFIRMED` - Pagamento confirmado
- `PAYMENT_RECEIVED` - Pagamento recebido
- `PAYMENT_OVERDUE` - Pagamento vencido
- `PAYMENT_REFUNDED` - Pagamento estornado

---

## Admin Endpoints

### GET /admin/dashboard

Retorna metricas do dashboard.

**Headers:**
```
Authorization: Bearer <token_admin>
```

**Response 200:**
```json
{
  "inscricoes": {
    "total": 1500,
    "confirmadas": 1200,
    "pendentes": 250,
    "canceladas": 50
  },
  "receita": {
    "total": 12000000,
    "mes": 2400000
  },
  "eventos": {
    "ativos": 3,
    "proximos": 2
  },
  "inscricoesPorDia": [
    { "data": "2024-01-10", "quantidade": 45 },
    { "data": "2024-01-11", "quantidade": 52 }
  ]
}
```

---

### GET /admin/inscricoes

Lista todas as inscricoes (admin).

**Headers:**
```
Authorization: Bearer <token_admin>
```

**Query Parameters:**
| Param | Tipo | Descricao |
|-------|------|-----------|
| eventoId | string | Filtrar por evento |
| status | string | Filtrar por status |
| busca | string | Buscar por nome/CPF/email |
| page | number | Pagina |
| limit | number | Itens por pagina |

---

### GET /admin/inscricoes/exportar

Exporta inscricoes em CSV.

**Headers:**
```
Authorization: Bearer <token_admin>
```

**Query Parameters:**
| Param | Tipo | Descricao |
|-------|------|-----------|
| eventoId | string | Evento para exportar |
| formato | string | csv ou xlsx |

**Response:** Download do arquivo

---

### POST /admin/inscricoes/:id/retirar-kit

Marca kit como retirado.

**Headers:**
```
Authorization: Bearer <token_admin>
```

**Request:**
```json
{
  "retiradoPor": "Joao Silva"
}
```

**Response 200:**
```json
{
  "message": "Kit marcado como retirado",
  "inscricao": {
    "id": "...",
    "kitRetirado": true,
    "dataRetiradaKit": "2024-06-22T14:30:00Z",
    "retiradoPor": "Joao Silva"
  }
}
```

---

## Codigos de Erro

| Codigo | Descricao |
|--------|-----------|
| 400 | Bad Request - Dados invalidos |
| 401 | Unauthorized - Token invalido ou ausente |
| 403 | Forbidden - Sem permissao |
| 404 | Not Found - Recurso nao encontrado |
| 409 | Conflict - Conflito (ex: email duplicado) |
| 422 | Unprocessable Entity - Regra de negocio violada |
| 429 | Too Many Requests - Rate limit excedido |
| 500 | Internal Server Error - Erro interno |

**Formato de erro:**
```json
{
  "error": "Mensagem de erro",
  "statusCode": 400,
  "details": {
    "campo": "Descricao do erro no campo"
  }
}
```
