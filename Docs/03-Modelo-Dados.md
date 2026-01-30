# Modelo de Dados

## Visao Geral das Entidades

```
Usuario (ATLETA/ADMIN)
    |
    +-- Sessao (autenticacao)
    |
    +-- Inscricao
            |
            +-- Evento
            |       |
            |       +-- Categoria (5km, 10km, 21km...)
            |       +-- Lote (1o Lote, 2o Lote...)
            |       +-- Cupom
            |
            +-- Pagamento
```

---

## Schema Prisma Completo

```prisma
// prisma/schema.prisma

generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

// ============================================
// USUARIOS & AUTENTICACAO
// ============================================

enum TipoUsuario {
  ATLETA
  ADMIN
}

enum StatusUsuario {
  ATIVO
  INATIVO
  BLOQUEADO
}

model Usuario {
  id        String   @id @default(cuid())
  email     String   @unique
  senha     String   // Hash bcrypt
  nome      String
  cpf       String   @unique
  telefone  String?

  tipo      TipoUsuario @default(ATLETA)
  status    StatusUsuario @default(ATIVO)

  // Dados complementares (para atletas)
  dataNascimento DateTime?
  sexo           String?   // M, F, Outro

  // Endereco
  cep            String?
  logradouro     String?
  numero         String?
  complemento    String?
  bairro         String?
  cidade         String?
  estado         String?

  // Dados esportivos
  equipe         String?
  pcd            Boolean   @default(false)
  tipoPcd        String?   // Visual, Auditivo, Fisico, Intelectual

  // Avatar
  avatar         String?

  // Preferencias
  newsletter     Boolean   @default(true)

  // Timestamps
  criadoEm      DateTime  @default(now())
  atualizadoEm  DateTime  @updatedAt
  ultimoAcesso  DateTime?

  // Relacoes
  inscricoes    Inscricao[]
  sessoes       Sessao[]
  eventosEditados Evento[] @relation("EventoEditor")

  @@map("usuarios")
}

model Sessao {
  id           String   @id @default(cuid())
  usuarioId    String
  token        String   @unique
  dispositivo  String?
  ipAddress    String?
  userAgent    String?
  expiresEm    DateTime
  criadoEm     DateTime @default(now())

  usuario      Usuario  @relation(fields: [usuarioId], references: [id], onDelete: Cascade)

  @@index([token])
  @@index([usuarioId])
  @@map("sessoes")
}

// ============================================
// EVENTOS
// ============================================

enum StatusEvento {
  RASCUNHO
  PUBLICADO
  INSCRICOES_ABERTAS
  INSCRICOES_ENCERRADAS
  REALIZADO
  CANCELADO
}

model Evento {
  id                String        @id @default(cuid())
  criadoPorId       String        // Admin que criou

  // Informacoes basicas
  titulo            String
  slug              String        @unique
  descricao         String        @db.Text
  regulamento       String        @db.Text

  // Data e local
  dataEvento        DateTime
  horarioLargada    String        // Ex: "06:00"
  localNome         String
  endereco          String
  cidade            String
  estado            String
  cep               String
  coordenadas       String?       // "lat,lng" para Google Maps

  // Imagens
  imagemCapa        String?
  imagemBanner      String?
  galeria           String[]      // Array de URLs

  // Configuracoes
  limiteInscricoes  Int?
  permitePcd        Boolean       @default(true)
  permiteIdoso      Boolean       @default(true)
  idadeMinima       Int           @default(16)
  idadeMaxima       Int?

  // Kit do atleta
  possuiKit         Boolean       @default(true)
  descricaoKit      String?       @db.Text
  tamanhosDisponiveis String[]    // ["PP", "P", "M", "G", "GG", "XG", "XXG"]

  // Entrega de kit
  localRetirada     String?
  dataRetiradaInicio DateTime?
  dataRetiradaFim    DateTime?
  horarioRetirada    String?      // Ex: "08:00 as 18:00"

  // Certificados
  emiteCertificado  Boolean       @default(true)

  // Percurso
  mapaPercurso      String?       // URL da imagem do mapa
  altimetria        String?       // URL da imagem de altimetria

  // Informacoes extras
  observacoes       String?       @db.Text
  contatoEvento     String?       // Email ou telefone especifico

  // Status e visibilidade
  status            StatusEvento  @default(RASCUNHO)
  destaque          Boolean       @default(false)
  ordem             Int           @default(0)

  // SEO
  metaTitle         String?
  metaDescription   String?
  metaKeywords      String?

  // Timestamps
  criadoEm          DateTime      @default(now())
  atualizadoEm      DateTime      @updatedAt
  publicadoEm       DateTime?

  // Relacoes
  criadoPor         Usuario       @relation("EventoEditor", fields: [criadoPorId], references: [id])
  categorias        Categoria[]
  lotes             Lote[]
  inscricoes        Inscricao[]
  cupons            Cupom[]

  @@index([slug])
  @@index([status])
  @@index([dataEvento])
  @@map("eventos")
}

// ============================================
// CATEGORIAS (Modalidades do evento)
// ============================================

model Categoria {
  id              String   @id @default(cuid())
  eventoId        String

  nome            String   // Ex: "5km Masculino", "10km Feminino"
  descricao       String?
  distancia       String   // Ex: "5km", "10km", "21km", "42km"
  genero          String   // MASCULINO, FEMININO, UNISSEX

  // Faixa etaria
  idadeMinima     Int?
  idadeMaxima     Int?

  // Limites
  vagasTotal      Int?
  vagasOcupadas   Int      @default(0)

  // Ordem de exibicao
  ordem           Int      @default(0)

  ativo           Boolean  @default(true)
  criadoEm        DateTime @default(now())

  // Relacoes
  evento          Evento   @relation(fields: [eventoId], references: [id], onDelete: Cascade)
  inscricoes      Inscricao[]

  @@index([eventoId])
  @@map("categorias")
}

// ============================================
// LOTES (Precos progressivos)
// ============================================

enum StatusLote {
  ATIVO
  ESGOTADO
  EXPIRADO
  INATIVO
}

model Lote {
  id              String      @id @default(cuid())
  eventoId        String

  nome            String      // Ex: "1o Lote", "2o Lote"
  descricao       String?

  // Precos (em centavos para evitar problemas de ponto flutuante)
  valor           Int         // Ex: 10000 = R$100.00
  valorPcd        Int?        // Desconto para PCD
  valorIdoso      Int?        // Desconto para 60+

  // Limites
  quantidadeTotal Int?
  quantidadeVendida Int      @default(0)

  // Vigencia
  dataInicio      DateTime
  dataFim         DateTime

  // Status
  status          StatusLote  @default(ATIVO)

  // Ordem
  ordem           Int         @default(0)

  criadoEm        DateTime    @default(now())
  atualizadoEm    DateTime    @updatedAt

  // Relacoes
  evento          Evento      @relation(fields: [eventoId], references: [id], onDelete: Cascade)
  inscricoes      Inscricao[]

  @@index([eventoId])
  @@index([status])
  @@map("lotes")
}

// ============================================
// CUPONS DE DESCONTO
// ============================================

enum TipoCupom {
  PORCENTAGEM
  VALOR_FIXO
}

model Cupom {
  id              String      @id @default(cuid())
  eventoId        String?     // Se null, vale para todos os eventos

  codigo          String      @unique
  descricao       String?

  tipo            TipoCupom
  valor           Int         // Se PORCENTAGEM: 10 = 10%, se VALOR_FIXO: 1000 = R$10.00

  // Limites
  quantidadeTotal Int?        // null = ilimitado
  quantidadeUsada Int         @default(0)

  // Vigencia
  dataInicio      DateTime
  dataFim         DateTime

  // Restricoes
  valorMinimo     Int?        // Valor minimo da inscricao para aplicar
  primeiraCompra  Boolean     @default(false)

  ativo           Boolean     @default(true)
  criadoEm        DateTime    @default(now())

  // Relacoes
  evento          Evento?     @relation(fields: [eventoId], references: [id], onDelete: Cascade)
  inscricoes      Inscricao[]

  @@index([codigo])
  @@index([eventoId])
  @@map("cupons")
}

// ============================================
// INSCRICOES
// ============================================

enum StatusInscricao {
  PENDENTE_PAGAMENTO
  AGUARDANDO_CONFIRMACAO
  CONFIRMADA
  CANCELADA
  REEMBOLSADA
}

model Inscricao {
  id              String           @id @default(cuid())
  numero          Int              @unique  // Numero de peito (sequencial)

  // Relacoes
  usuarioId       String
  eventoId        String
  categoriaId     String
  loteId          String
  cupomId         String?

  // Dados do participante (snapshot)
  nomeAtleta      String
  cpf             String
  email           String
  telefone        String
  dataNascimento  DateTime
  sexo            String

  // Endereco
  cidade          String
  estado          String

  // Dados esportivos
  equipe          String?
  pcd             Boolean          @default(false)
  tipoPcd         String?
  tempoEstimado   String?          // Ex: "45min", "1h30min"

  // Kit
  tamanhoKit      String?          // "PP", "P", "M", "G", etc
  kitRetirado     Boolean          @default(false)
  dataRetiradaKit DateTime?
  retiradoPor     String?

  // Valores (em centavos)
  valorInscricao  Int              // Valor do lote
  valorDesconto   Int              @default(0)
  valorFinal      Int              // Valor que o atleta pagou

  // Status
  status          StatusInscricao  @default(PENDENTE_PAGAMENTO)

  // Certificado
  certificadoGerado Boolean        @default(false)
  certificadoUrl    String?
  certificadoEmitidoEm DateTime?

  // Cronometragem (apos a corrida)
  tempoOficial    String?          // Ex: "00:45:32"
  colocacaoGeral  Int?
  colocacaoCategoria Int?
  pace            String?          // Ex: "4:32 min/km"

  // Observacoes internas
  observacoes     String?          @db.Text

  // Timestamps
  criadoEm        DateTime         @default(now())
  atualizadoEm    DateTime         @updatedAt
  confirmadaEm    DateTime?
  canceladaEm     DateTime?

  // Relacoes
  usuario         Usuario          @relation(fields: [usuarioId], references: [id])
  evento          Evento           @relation(fields: [eventoId], references: [id])
  categoria       Categoria        @relation(fields: [categoriaId], references: [id])
  lote            Lote             @relation(fields: [loteId], references: [id])
  cupom           Cupom?           @relation(fields: [cupomId], references: [id])
  pagamento       Pagamento?

  @@index([usuarioId])
  @@index([eventoId])
  @@index([status])
  @@index([numero])
  @@map("inscricoes")
}

// ============================================
// PAGAMENTOS
// ============================================

enum StatusPagamento {
  PENDENTE
  PROCESSANDO
  APROVADO
  RECUSADO
  CANCELADO
  REEMBOLSADO
  ESTORNADO
  EXPIRADO
}

enum MetodoPagamento {
  PIX
  CARTAO_CREDITO
  CARTAO_DEBITO
  BOLETO
}

model Pagamento {
  id                String           @id @default(cuid())
  inscricaoId       String           @unique

  // Gateway (Asaas)
  gatewayId         String?          // ID da cobranca no Asaas
  gatewayStatus     String?

  // Valores (em centavos)
  valor             Int              // Valor total pago
  taxaGateway       Int              @default(0)
  valorLiquido      Int              // Valor que sobra para Conta Passos

  // Metodo
  metodoPagamento   MetodoPagamento

  // Dados especificos PIX
  pixQrCode         String?          @db.Text
  pixCopiaECola     String?          @db.Text
  pixExpiresEm      DateTime?

  // Dados especificos Boleto
  boletoUrl         String?
  boletoLinhaDigitavel String?
  boletoVencimento  DateTime?

  // Dados especificos Cartao
  cartaoBandeira    String?
  cartaoUltimosDigitos String?
  cartaoNome        String?

  // Status
  status            StatusPagamento  @default(PENDENTE)

  // Datas importantes
  pagamentoEm       DateTime?
  expiresEm         DateTime?

  // Reembolso
  reembolsoMotivo   String?
  reembolsoEm       DateTime?

  // Webhooks
  webhookRecebido   Json?
  webhookProcessadoEm DateTime?

  // Timestamps
  criadoEm          DateTime         @default(now())
  atualizadoEm      DateTime         @updatedAt

  // Relacoes
  inscricao         Inscricao        @relation(fields: [inscricaoId], references: [id], onDelete: Cascade)

  @@index([gatewayId])
  @@index([status])
  @@index([metodoPagamento])
  @@map("pagamentos")
}

// ============================================
// CONFIGURACOES GERAIS (Singleton)
// ============================================

model Configuracao {
  id                String   @id @default(cuid())

  // Informacoes da empresa
  nomeEmpresa       String   @default("Conta Passos")
  emailContato      String
  telefoneContato   String
  whatsapp          String?

  // Redes sociais
  instagram         String?
  facebook          String?
  twitter           String?
  youtube           String?

  // Endereco
  endereco          String?
  cidade            String?
  estado            String?
  cep               String?

  // Logos e imagens
  logoUrl           String?
  faviconUrl        String?

  // Emails
  emailRemetente    String
  emailSuporte      String

  // Termos e politicas
  termosUso         String?  @db.Text
  politicaPrivacidade String? @db.Text

  // Configuracoes de pagamento
  taxaConveniencia  Int      @default(0)

  // Notificacoes
  notificarNovaInscricao Boolean @default(true)
  notificarPagamento     Boolean @default(true)

  atualizadoEm      DateTime @updatedAt

  @@map("configuracoes")
}

// ============================================
// LOGS DE AUDITORIA
// ============================================

enum TipoAcao {
  CRIAR
  EDITAR
  DELETAR
  LOGIN
  LOGOUT
  PAGAMENTO
  REEMBOLSO
  OUTRO
}

model LogAuditoria {
  id          String    @id @default(cuid())
  usuarioId   String?

  tipo        TipoAcao
  entidade    String    // Ex: "Evento", "Inscricao", "Usuario"
  entidadeId  String?

  descricao   String
  dadosAntes  Json?
  dadosDepois Json?

  ipAddress   String?
  userAgent   String?

  criadoEm    DateTime  @default(now())

  @@index([usuarioId])
  @@index([tipo])
  @@index([criadoEm])
  @@map("logs_auditoria")
}
```

---

## Diagrama de Relacionamentos

```
+------------------+       +------------------+
|     Usuario      |       |     Evento       |
+------------------+       +------------------+
| id               |       | id               |
| email            |       | titulo           |
| nome             |       | slug             |
| cpf              |       | dataEvento       |
| tipo (ATLETA/    |<----->| criadoPorId      |
|       ADMIN)     |       | status           |
+------------------+       +------------------+
        |                          |
        |                          |
        v                          v
+------------------+       +------------------+
|    Inscricao     |       |    Categoria     |
+------------------+       +------------------+
| id               |       | id               |
| numero (peito)   |       | nome             |
| usuarioId -------|------>| distancia        |
| eventoId --------|------>| genero           |
| categoriaId -----|------>| vagasTotal       |
| loteId ----------|---+   +------------------+
| cupomId ---------|---+
| status           |   |   +------------------+
| valorFinal       |   |   |      Lote        |
+------------------+   |   +------------------+
        |              +-->| id               |
        v                  | nome             |
+------------------+       | valor (centavos) |
|    Pagamento     |       | dataInicio       |
+------------------+       | dataFim          |
| id               |       +------------------+
| inscricaoId      |
| gatewayId        |       +------------------+
| metodoPagamento  |       |      Cupom       |
| status           |       +------------------+
| valor            |       | id               |
| pixQrCode        |       | codigo           |
+------------------+       | tipo             |
                           | valor            |
                           +------------------+
```

---

## Notas Importantes

### Valores em Centavos

Todos os valores monetarios sao armazenados em **centavos** (inteiros) para evitar problemas de ponto flutuante:

- `10000` = R$100,00
- `8500` = R$85,00
- `349` = R$3,49

### Snapshot de Dados na Inscricao

Os dados do atleta na inscricao sao uma **copia** do momento da inscricao. Se o atleta atualizar seu perfil depois, a inscricao mantem os dados originais.

### Numero de Peito

O campo `numero` na inscricao e o numero de peito do atleta, gerado sequencialmente por evento.
