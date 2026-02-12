-- CreateEnum
CREATE TYPE "TipoUsuario" AS ENUM ('ATLETA', 'ADMIN');

-- CreateEnum
CREATE TYPE "StatusUsuario" AS ENUM ('ATIVO', 'INATIVO', 'BLOQUEADO');

-- CreateEnum
CREATE TYPE "StatusEvento" AS ENUM ('RASCUNHO', 'PUBLICADO', 'INSCRICOES_ABERTAS', 'INSCRICOES_ENCERRADAS', 'REALIZADO', 'CANCELADO', 'PRE_VENDA', 'ULTIMAS_UNIDADES', 'EM_BREVE', 'INSCRICOES_ESGOTADAS', 'INSCRICOES_CANCELADAS');

-- CreateEnum
CREATE TYPE "StatusLote" AS ENUM ('ATIVO', 'ESGOTADO', 'EXPIRADO', 'INATIVO');

-- CreateEnum
CREATE TYPE "TipoCupom" AS ENUM ('PORCENTAGEM', 'VALOR_FIXO');

-- CreateEnum
CREATE TYPE "StatusInscricao" AS ENUM ('RESERVADA', 'PENDENTE_PAGAMENTO', 'AGUARDANDO_CONFIRMACAO', 'CONFIRMADA', 'EXPIRADA', 'CANCELADA', 'REEMBOLSADA');

-- CreateEnum
CREATE TYPE "StatusPagamento" AS ENUM ('PENDENTE', 'PROCESSANDO', 'APROVADO', 'RECUSADO', 'CANCELADO', 'REEMBOLSADO', 'ESTORNADO', 'EXPIRADO');

-- CreateEnum
CREATE TYPE "MetodoPagamento" AS ENUM ('PIX', 'CARTAO_CREDITO', 'CARTAO_DEBITO', 'BOLETO');

-- CreateEnum
CREATE TYPE "TipoAcao" AS ENUM ('CRIAR', 'EDITAR', 'DELETAR', 'LOGIN', 'LOGOUT', 'PAGAMENTO', 'REEMBOLSO', 'OUTRO');

-- CreateEnum
CREATE TYPE "StatusFila" AS ENUM ('AGUARDANDO', 'OFERTADO', 'ACEITO', 'EXPIRADO', 'DESISTIU');

-- CreateTable
CREATE TABLE "usuarios" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "senha" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "cpf" TEXT NOT NULL,
    "telefone" TEXT,
    "tipo" "TipoUsuario" NOT NULL DEFAULT 'ATLETA',
    "status" "StatusUsuario" NOT NULL DEFAULT 'ATIVO',
    "data_nascimento" TIMESTAMP(3),
    "sexo" TEXT,
    "cep" TEXT,
    "logradouro" TEXT,
    "numero" TEXT,
    "complemento" TEXT,
    "bairro" TEXT,
    "cidade" TEXT,
    "estado" TEXT,
    "equipe" TEXT,
    "pcd" BOOLEAN NOT NULL DEFAULT false,
    "tipo_pcd" TEXT,
    "avatar" TEXT,
    "newsletter" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,
    "ultimo_acesso" TIMESTAMP(3),

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessoes" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "dispositivo" TEXT,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "expires_em" TIMESTAMP(3) NOT NULL,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "eventos" (
    "id" TEXT NOT NULL,
    "criado_por_id" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "descricao" TEXT NOT NULL,
    "regulamento" TEXT NOT NULL,
    "data_evento" TIMESTAMP(3) NOT NULL,
    "horario_largada" TEXT,
    "local_nome" TEXT NOT NULL,
    "endereco" TEXT NOT NULL,
    "cidade" TEXT NOT NULL,
    "estado" TEXT NOT NULL,
    "cep" TEXT,
    "coordenadas" TEXT,
    "imagem_capa" TEXT,
    "imagem_banner" TEXT,
    "galeria" TEXT[],
    "banner_imagem_key" TEXT,
    "kit_imagem_key" TEXT,
    "card_imagem_key" TEXT,
    "limite_inscricoes" INTEGER,
    "permite_pcd" BOOLEAN NOT NULL DEFAULT true,
    "permite_idoso" BOOLEAN NOT NULL DEFAULT true,
    "idade_minima" INTEGER NOT NULL DEFAULT 16,
    "idade_maxima" INTEGER,
    "possui_kit" BOOLEAN NOT NULL DEFAULT true,
    "descricao_kit" TEXT,
    "tamanhos_disponiveis" TEXT[],
    "local_retirada" TEXT,
    "data_retirada_inicio" TIMESTAMP(3),
    "data_retirada_fim" TIMESTAMP(3),
    "horario_retirada" TEXT,
    "emite_certificado" BOOLEAN NOT NULL DEFAULT true,
    "mapa_percurso" TEXT,
    "altimetria" TEXT,
    "observacoes" TEXT,
    "contato_evento" TEXT,
    "status" "StatusEvento" NOT NULL DEFAULT 'RASCUNHO',
    "destaque" BOOLEAN NOT NULL DEFAULT false,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "meta_title" TEXT,
    "meta_description" TEXT,
    "meta_keywords" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,
    "publicado_em" TIMESTAMP(3),

    CONSTRAINT "eventos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categorias" (
    "id" TEXT NOT NULL,
    "evento_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "distancia" TEXT NOT NULL,
    "genero" TEXT NOT NULL,
    "idade_minima" INTEGER,
    "idade_maxima" INTEGER,
    "vagas_total" INTEGER,
    "vagas_ocupadas" INTEGER NOT NULL DEFAULT 0,
    "vagas_confirmadas" INTEGER NOT NULL DEFAULT 0,
    "vagas_reservadas_ativas" INTEGER NOT NULL DEFAULT 0,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "categorias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lotes" (
    "id" TEXT NOT NULL,
    "evento_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "valor" INTEGER NOT NULL,
    "valor_pcd" INTEGER,
    "valor_idoso" INTEGER,
    "quantidade_total" INTEGER,
    "quantidade_vendida" INTEGER NOT NULL DEFAULT 0,
    "data_inicio" TIMESTAMP(3) NOT NULL,
    "data_fim" TIMESTAMP(3) NOT NULL,
    "status" "StatusLote" NOT NULL DEFAULT 'ATIVO',
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lotes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cupons" (
    "id" TEXT NOT NULL,
    "evento_id" TEXT,
    "codigo" TEXT NOT NULL,
    "descricao" TEXT,
    "tipo" "TipoCupom" NOT NULL,
    "valor" INTEGER NOT NULL,
    "quantidade_total" INTEGER,
    "quantidade_usada" INTEGER NOT NULL DEFAULT 0,
    "data_inicio" TIMESTAMP(3) NOT NULL,
    "data_fim" TIMESTAMP(3) NOT NULL,
    "valor_minimo" INTEGER,
    "primeira_compra" BOOLEAN NOT NULL DEFAULT false,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cupons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "inscricoes" (
    "id" TEXT NOT NULL,
    "numero" INTEGER,
    "usuario_id" TEXT NOT NULL,
    "evento_id" TEXT NOT NULL,
    "categoria_id" TEXT NOT NULL,
    "lote_id" TEXT NOT NULL,
    "cupom_id" TEXT,
    "nome_atleta" TEXT NOT NULL,
    "cpf" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "telefone" TEXT NOT NULL,
    "data_nascimento" TIMESTAMP(3) NOT NULL,
    "sexo" TEXT NOT NULL,
    "cidade" TEXT NOT NULL,
    "estado" TEXT NOT NULL,
    "equipe" TEXT,
    "pcd" BOOLEAN NOT NULL DEFAULT false,
    "tipo_pcd" TEXT,
    "tempo_estimado" TEXT,
    "tamanho_kit" TEXT,
    "kit_retirado" BOOLEAN NOT NULL DEFAULT false,
    "data_retirada_kit" TIMESTAMP(3),
    "retirado_por" TEXT,
    "valor_inscricao" INTEGER NOT NULL,
    "valor_desconto" INTEGER NOT NULL DEFAULT 0,
    "valor_final" INTEGER NOT NULL,
    "status" "StatusInscricao" NOT NULL DEFAULT 'PENDENTE_PAGAMENTO',
    "reserva_expira_em" TIMESTAMP(3),
    "certificado_gerado" BOOLEAN NOT NULL DEFAULT false,
    "certificado_url" TEXT,
    "certificado_emitido_em" TIMESTAMP(3),
    "tempo_oficial" TEXT,
    "colocacao_geral" INTEGER,
    "colocacao_categoria" INTEGER,
    "pace" TEXT,
    "observacoes" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,
    "confirmada_em" TIMESTAMP(3),
    "cancelada_em" TIMESTAMP(3),

    CONSTRAINT "inscricoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pagamentos" (
    "id" TEXT NOT NULL,
    "inscricao_id" TEXT NOT NULL,
    "mercadopago_id" TEXT,
    "preference_id" TEXT,
    "gateway_id" TEXT,
    "gateway_status" TEXT,
    "valor" INTEGER NOT NULL,
    "taxa_gateway" INTEGER NOT NULL DEFAULT 0,
    "valor_liquido" INTEGER NOT NULL,
    "metodo_pagamento" "MetodoPagamento" NOT NULL,
    "pix_qr_code" TEXT,
    "pix_qr_code_base64" TEXT,
    "pix_copia_e_cola" TEXT,
    "pix_expires_em" TIMESTAMP(3),
    "boleto_url" TEXT,
    "boleto_linha_digitavel" TEXT,
    "boleto_vencimento" TIMESTAMP(3),
    "cartao_bandeira" TEXT,
    "cartao_ultimos_digitos" TEXT,
    "cartao_nome" TEXT,
    "status" "StatusPagamento" NOT NULL DEFAULT 'PENDENTE',
    "pagamento_em" TIMESTAMP(3),
    "expires_em" TIMESTAMP(3),
    "reembolso_motivo" TEXT,
    "reembolso_em" TIMESTAMP(3),
    "webhook_recebido" JSONB,
    "webhook_processado_em" TIMESTAMP(3),
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pagamentos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "filas" (
    "id" TEXT NOT NULL,
    "evento_id" TEXT NOT NULL,
    "categoria_id" TEXT NOT NULL,
    "usuario_id" TEXT NOT NULL,
    "posicao" INTEGER NOT NULL DEFAULT 0,
    "status" "StatusFila" NOT NULL DEFAULT 'AGUARDANDO',
    "vaga_oferecida_em" TIMESTAMP(3),
    "oferta_expira_em" TIMESTAMP(3),
    "aceito_em" TIMESTAMP(3),
    "notificado_em" TIMESTAMP(3),
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "filas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "configuracoes" (
    "id" TEXT NOT NULL,
    "nome_empresa" TEXT NOT NULL DEFAULT 'Conta Passos',
    "email_contato" TEXT NOT NULL,
    "telefone_contato" TEXT NOT NULL,
    "whatsapp" TEXT,
    "instagram" TEXT,
    "facebook" TEXT,
    "twitter" TEXT,
    "youtube" TEXT,
    "endereco" TEXT,
    "cidade" TEXT,
    "estado" TEXT,
    "cep" TEXT,
    "logo_url" TEXT,
    "favicon_url" TEXT,
    "email_remetente" TEXT NOT NULL,
    "email_suporte" TEXT NOT NULL,
    "termos_uso" TEXT,
    "politica_privacidade" TEXT,
    "taxa_conveniencia" INTEGER NOT NULL DEFAULT 0,
    "notificar_nova_inscricao" BOOLEAN NOT NULL DEFAULT true,
    "notificar_pagamento" BOOLEAN NOT NULL DEFAULT true,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "configuracoes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "logs_auditoria" (
    "id" TEXT NOT NULL,
    "usuario_id" TEXT,
    "tipo" "TipoAcao" NOT NULL,
    "entidade" TEXT NOT NULL,
    "entidade_id" TEXT,
    "descricao" TEXT NOT NULL,
    "dados_antes" JSONB,
    "dados_depois" JSONB,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "logs_auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kits" (
    "id" TEXT NOT NULL,
    "evento_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "itens_kit" (
    "id" TEXT NOT NULL,
    "kit_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "descricao" TEXT,
    "tem_tamanhos" BOOLEAN NOT NULL DEFAULT false,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "itens_kit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tamanhos_item" (
    "id" TEXT NOT NULL,
    "item_kit_id" TEXT NOT NULL,
    "nome" TEXT NOT NULL,
    "ordem" INTEGER NOT NULL DEFAULT 0,
    "criado_em" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizado_em" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tamanhos_item_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_email_key" ON "usuarios"("email");

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_cpf_key" ON "usuarios"("cpf");

-- CreateIndex
CREATE UNIQUE INDEX "sessoes_token_key" ON "sessoes"("token");

-- CreateIndex
CREATE INDEX "sessoes_token_idx" ON "sessoes"("token");

-- CreateIndex
CREATE INDEX "sessoes_usuario_id_idx" ON "sessoes"("usuario_id");

-- CreateIndex
CREATE UNIQUE INDEX "eventos_slug_key" ON "eventos"("slug");

-- CreateIndex
CREATE INDEX "eventos_slug_idx" ON "eventos"("slug");

-- CreateIndex
CREATE INDEX "eventos_status_idx" ON "eventos"("status");

-- CreateIndex
CREATE INDEX "eventos_data_evento_idx" ON "eventos"("data_evento");

-- CreateIndex
CREATE INDEX "categorias_evento_id_idx" ON "categorias"("evento_id");

-- CreateIndex
CREATE INDEX "categorias_evento_id_ativo_idx" ON "categorias"("evento_id", "ativo");

-- CreateIndex
CREATE INDEX "lotes_evento_id_idx" ON "lotes"("evento_id");

-- CreateIndex
CREATE INDEX "lotes_status_idx" ON "lotes"("status");

-- CreateIndex
CREATE UNIQUE INDEX "cupons_codigo_key" ON "cupons"("codigo");

-- CreateIndex
CREATE INDEX "cupons_codigo_idx" ON "cupons"("codigo");

-- CreateIndex
CREATE INDEX "cupons_evento_id_idx" ON "cupons"("evento_id");

-- CreateIndex
CREATE INDEX "inscricoes_usuario_id_idx" ON "inscricoes"("usuario_id");

-- CreateIndex
CREATE INDEX "inscricoes_evento_id_idx" ON "inscricoes"("evento_id");

-- CreateIndex
CREATE INDEX "inscricoes_status_idx" ON "inscricoes"("status");

-- CreateIndex
CREATE INDEX "inscricoes_numero_idx" ON "inscricoes"("numero");

-- CreateIndex
CREATE INDEX "inscricoes_status_reserva_expira_em_idx" ON "inscricoes"("status", "reserva_expira_em");

-- CreateIndex
CREATE INDEX "inscricoes_categoria_id_status_idx" ON "inscricoes"("categoria_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "inscricoes_evento_id_numero_key" ON "inscricoes"("evento_id", "numero");

-- CreateIndex
CREATE UNIQUE INDEX "pagamentos_mercadopago_id_key" ON "pagamentos"("mercadopago_id");

-- CreateIndex
CREATE INDEX "pagamentos_inscricao_id_idx" ON "pagamentos"("inscricao_id");

-- CreateIndex
CREATE INDEX "pagamentos_mercadopago_id_idx" ON "pagamentos"("mercadopago_id");

-- CreateIndex
CREATE INDEX "pagamentos_gateway_id_idx" ON "pagamentos"("gateway_id");

-- CreateIndex
CREATE INDEX "pagamentos_status_idx" ON "pagamentos"("status");

-- CreateIndex
CREATE INDEX "pagamentos_metodo_pagamento_idx" ON "pagamentos"("metodo_pagamento");

-- CreateIndex
CREATE INDEX "filas_evento_id_categoria_id_status_idx" ON "filas"("evento_id", "categoria_id", "status");

-- CreateIndex
CREATE INDEX "filas_categoria_id_status_criado_em_idx" ON "filas"("categoria_id", "status", "criado_em");

-- CreateIndex
CREATE INDEX "filas_status_idx" ON "filas"("status");

-- CreateIndex
CREATE UNIQUE INDEX "filas_evento_id_categoria_id_usuario_id_key" ON "filas"("evento_id", "categoria_id", "usuario_id");

-- CreateIndex
CREATE INDEX "logs_auditoria_usuario_id_idx" ON "logs_auditoria"("usuario_id");

-- CreateIndex
CREATE INDEX "logs_auditoria_tipo_idx" ON "logs_auditoria"("tipo");

-- CreateIndex
CREATE INDEX "logs_auditoria_criado_em_idx" ON "logs_auditoria"("criado_em");

-- CreateIndex
CREATE INDEX "kits_evento_id_idx" ON "kits"("evento_id");

-- CreateIndex
CREATE INDEX "itens_kit_kit_id_idx" ON "itens_kit"("kit_id");

-- CreateIndex
CREATE INDEX "tamanhos_item_item_kit_id_idx" ON "tamanhos_item"("item_kit_id");

-- AddForeignKey
ALTER TABLE "sessoes" ADD CONSTRAINT "sessoes_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_criado_por_id_fkey" FOREIGN KEY ("criado_por_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "categorias" ADD CONSTRAINT "categorias_evento_id_fkey" FOREIGN KEY ("evento_id") REFERENCES "eventos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lotes" ADD CONSTRAINT "lotes_evento_id_fkey" FOREIGN KEY ("evento_id") REFERENCES "eventos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cupons" ADD CONSTRAINT "cupons_evento_id_fkey" FOREIGN KEY ("evento_id") REFERENCES "eventos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inscricoes" ADD CONSTRAINT "inscricoes_categoria_id_fkey" FOREIGN KEY ("categoria_id") REFERENCES "categorias"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inscricoes" ADD CONSTRAINT "inscricoes_cupom_id_fkey" FOREIGN KEY ("cupom_id") REFERENCES "cupons"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inscricoes" ADD CONSTRAINT "inscricoes_evento_id_fkey" FOREIGN KEY ("evento_id") REFERENCES "eventos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inscricoes" ADD CONSTRAINT "inscricoes_lote_id_fkey" FOREIGN KEY ("lote_id") REFERENCES "lotes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inscricoes" ADD CONSTRAINT "inscricoes_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pagamentos" ADD CONSTRAINT "pagamentos_inscricao_id_fkey" FOREIGN KEY ("inscricao_id") REFERENCES "inscricoes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "filas" ADD CONSTRAINT "filas_evento_id_fkey" FOREIGN KEY ("evento_id") REFERENCES "eventos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "filas" ADD CONSTRAINT "filas_categoria_id_fkey" FOREIGN KEY ("categoria_id") REFERENCES "categorias"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "filas" ADD CONSTRAINT "filas_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kits" ADD CONSTRAINT "kits_evento_id_fkey" FOREIGN KEY ("evento_id") REFERENCES "eventos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "itens_kit" ADD CONSTRAINT "itens_kit_kit_id_fkey" FOREIGN KEY ("kit_id") REFERENCES "kits"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tamanhos_item" ADD CONSTRAINT "tamanhos_item_item_kit_id_fkey" FOREIGN KEY ("item_kit_id") REFERENCES "itens_kit"("id") ON DELETE CASCADE ON UPDATE CASCADE;
