-- ============================================
-- CONTA PASSOS - Script de Inicializacao do Banco
-- ============================================

-- Criar extensoes necessarias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================
-- ENUMS
-- ============================================

CREATE TYPE tipo_usuario AS ENUM ('ATLETA', 'ADMIN');
CREATE TYPE status_usuario AS ENUM ('ATIVO', 'INATIVO', 'BLOQUEADO');
CREATE TYPE status_evento AS ENUM ('RASCUNHO', 'PUBLICADO', 'INSCRICOES_ABERTAS', 'INSCRICOES_ENCERRADAS', 'REALIZADO', 'CANCELADO');
CREATE TYPE status_lote AS ENUM ('ATIVO', 'ESGOTADO', 'EXPIRADO', 'INATIVO');
CREATE TYPE tipo_cupom AS ENUM ('PORCENTAGEM', 'VALOR_FIXO');
CREATE TYPE status_inscricao AS ENUM ('PENDENTE_PAGAMENTO', 'AGUARDANDO_CONFIRMACAO', 'CONFIRMADA', 'CANCELADA', 'REEMBOLSADA');
CREATE TYPE status_pagamento AS ENUM ('PENDENTE', 'PROCESSANDO', 'APROVADO', 'RECUSADO', 'CANCELADO', 'REEMBOLSADO', 'ESTORNADO', 'EXPIRADO');
CREATE TYPE metodo_pagamento AS ENUM ('PIX', 'CARTAO_CREDITO', 'CARTAO_DEBITO', 'BOLETO');
CREATE TYPE tipo_acao AS ENUM ('CRIAR', 'EDITAR', 'DELETAR', 'LOGIN', 'LOGOUT', 'PAGAMENTO', 'REEMBOLSO', 'OUTRO');

-- ============================================
-- TABELA: USUARIOS
-- ============================================

CREATE TABLE usuarios (
    id VARCHAR(30) PRIMARY KEY DEFAULT ('usr_' || replace(gen_random_uuid()::text, '-', '')),
    email VARCHAR(255) UNIQUE NOT NULL,
    senha VARCHAR(255) NOT NULL,
    nome VARCHAR(255) NOT NULL,
    cpf VARCHAR(11) UNIQUE NOT NULL,
    telefone VARCHAR(20),

    tipo tipo_usuario DEFAULT 'ATLETA',
    status status_usuario DEFAULT 'ATIVO',

    -- Dados complementares
    data_nascimento DATE,
    sexo VARCHAR(10),

    -- Endereco
    cep VARCHAR(8),
    logradouro VARCHAR(255),
    numero VARCHAR(20),
    complemento VARCHAR(100),
    bairro VARCHAR(100),
    cidade VARCHAR(100),
    estado VARCHAR(2),

    -- Dados esportivos
    equipe VARCHAR(100),
    pcd BOOLEAN DEFAULT FALSE,
    tipo_pcd VARCHAR(50),

    -- Avatar
    avatar VARCHAR(500),

    -- Preferencias
    newsletter BOOLEAN DEFAULT TRUE,

    -- Timestamps
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    ultimo_acesso TIMESTAMP
);

CREATE INDEX idx_usuarios_email ON usuarios(email);
CREATE INDEX idx_usuarios_cpf ON usuarios(cpf);
CREATE INDEX idx_usuarios_tipo ON usuarios(tipo);

-- ============================================
-- TABELA: SESSOES
-- ============================================

CREATE TABLE sessoes (
    id VARCHAR(30) PRIMARY KEY DEFAULT ('ses_' || replace(gen_random_uuid()::text, '-', '')),
    usuario_id VARCHAR(30) NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    token VARCHAR(500) UNIQUE NOT NULL,
    dispositivo VARCHAR(255),
    ip_address VARCHAR(45),
    user_agent TEXT,
    expires_em TIMESTAMP NOT NULL,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_sessoes_token ON sessoes(token);
CREATE INDEX idx_sessoes_usuario_id ON sessoes(usuario_id);

-- ============================================
-- TABELA: EVENTOS
-- ============================================

CREATE TABLE eventos (
    id VARCHAR(30) PRIMARY KEY DEFAULT ('evt_' || replace(gen_random_uuid()::text, '-', '')),
    criado_por_id VARCHAR(30) NOT NULL REFERENCES usuarios(id),

    -- Informacoes basicas
    titulo VARCHAR(255) NOT NULL,
    slug VARCHAR(255) UNIQUE NOT NULL,
    descricao TEXT NOT NULL,
    regulamento TEXT NOT NULL,

    -- Data e local
    data_evento TIMESTAMP NOT NULL,
    horario_largada VARCHAR(10),
    local_nome VARCHAR(255) NOT NULL,
    endereco VARCHAR(500) NOT NULL,
    cidade VARCHAR(100) NOT NULL,
    estado VARCHAR(2) NOT NULL,
    cep VARCHAR(8),
    coordenadas VARCHAR(50),

    -- Imagens
    imagem_capa VARCHAR(500),
    imagem_banner VARCHAR(500),
    galeria TEXT[],

    -- Configuracoes
    limite_inscricoes INTEGER,
    permite_pcd BOOLEAN DEFAULT TRUE,
    permite_idoso BOOLEAN DEFAULT TRUE,
    idade_minima INTEGER DEFAULT 16,
    idade_maxima INTEGER,

    -- Kit do atleta
    possui_kit BOOLEAN DEFAULT TRUE,
    descricao_kit TEXT,
    tamanhos_disponiveis TEXT[],

    -- Entrega de kit
    local_retirada VARCHAR(255),
    data_retirada_inicio TIMESTAMP,
    data_retirada_fim TIMESTAMP,
    horario_retirada VARCHAR(50),

    -- Certificados
    emite_certificado BOOLEAN DEFAULT TRUE,

    -- Percurso
    mapa_percurso VARCHAR(500),
    altimetria VARCHAR(500),

    -- Informacoes extras
    observacoes TEXT,
    contato_evento VARCHAR(255),

    -- Status e visibilidade
    status status_evento DEFAULT 'RASCUNHO',
    destaque BOOLEAN DEFAULT FALSE,
    ordem INTEGER DEFAULT 0,

    -- SEO
    meta_title VARCHAR(255),
    meta_description VARCHAR(500),
    meta_keywords VARCHAR(500),

    -- Timestamps
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    publicado_em TIMESTAMP
);

CREATE INDEX idx_eventos_slug ON eventos(slug);
CREATE INDEX idx_eventos_status ON eventos(status);
CREATE INDEX idx_eventos_data ON eventos(data_evento);

-- ============================================
-- TABELA: CATEGORIAS
-- ============================================

CREATE TABLE categorias (
    id VARCHAR(30) PRIMARY KEY DEFAULT ('cat_' || replace(gen_random_uuid()::text, '-', '')),
    evento_id VARCHAR(30) NOT NULL REFERENCES eventos(id) ON DELETE CASCADE,

    nome VARCHAR(100) NOT NULL,
    descricao TEXT,
    distancia VARCHAR(20) NOT NULL,
    genero VARCHAR(20) NOT NULL,

    -- Faixa etaria
    idade_minima INTEGER,
    idade_maxima INTEGER,

    -- Limites
    vagas_total INTEGER,
    vagas_ocupadas INTEGER DEFAULT 0,

    -- Ordem de exibicao
    ordem INTEGER DEFAULT 0,

    ativo BOOLEAN DEFAULT TRUE,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_categorias_evento_id ON categorias(evento_id);

-- ============================================
-- TABELA: LOTES
-- ============================================

CREATE TABLE lotes (
    id VARCHAR(30) PRIMARY KEY DEFAULT ('lot_' || replace(gen_random_uuid()::text, '-', '')),
    evento_id VARCHAR(30) NOT NULL REFERENCES eventos(id) ON DELETE CASCADE,

    nome VARCHAR(100) NOT NULL,
    descricao TEXT,

    -- Precos (em centavos)
    valor INTEGER NOT NULL,
    valor_pcd INTEGER,
    valor_idoso INTEGER,

    -- Limites
    quantidade_total INTEGER,
    quantidade_vendida INTEGER DEFAULT 0,

    -- Vigencia
    data_inicio TIMESTAMP NOT NULL,
    data_fim TIMESTAMP NOT NULL,

    -- Status
    status status_lote DEFAULT 'ATIVO',

    -- Ordem
    ordem INTEGER DEFAULT 0,

    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_lotes_evento_id ON lotes(evento_id);
CREATE INDEX idx_lotes_status ON lotes(status);

-- ============================================
-- TABELA: CUPONS
-- ============================================

CREATE TABLE cupons (
    id VARCHAR(30) PRIMARY KEY DEFAULT ('cup_' || replace(gen_random_uuid()::text, '-', '')),
    evento_id VARCHAR(30) REFERENCES eventos(id) ON DELETE CASCADE,

    codigo VARCHAR(50) UNIQUE NOT NULL,
    descricao TEXT,

    tipo tipo_cupom NOT NULL,
    valor INTEGER NOT NULL,

    -- Limites
    quantidade_total INTEGER,
    quantidade_usada INTEGER DEFAULT 0,

    -- Vigencia
    data_inicio TIMESTAMP NOT NULL,
    data_fim TIMESTAMP NOT NULL,

    -- Restricoes
    valor_minimo INTEGER,
    primeira_compra BOOLEAN DEFAULT FALSE,

    ativo BOOLEAN DEFAULT TRUE,
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_cupons_codigo ON cupons(codigo);
CREATE INDEX idx_cupons_evento_id ON cupons(evento_id);

-- ============================================
-- TABELA: INSCRICOES
-- ============================================

CREATE TABLE inscricoes (
    id VARCHAR(30) PRIMARY KEY DEFAULT ('ins_' || replace(gen_random_uuid()::text, '-', '')),
    numero SERIAL UNIQUE,

    -- Relacoes
    usuario_id VARCHAR(30) NOT NULL REFERENCES usuarios(id),
    evento_id VARCHAR(30) NOT NULL REFERENCES eventos(id),
    categoria_id VARCHAR(30) NOT NULL REFERENCES categorias(id),
    lote_id VARCHAR(30) NOT NULL REFERENCES lotes(id),
    cupom_id VARCHAR(30) REFERENCES cupons(id),

    -- Dados do participante (snapshot)
    nome_atleta VARCHAR(255) NOT NULL,
    cpf VARCHAR(11) NOT NULL,
    email VARCHAR(255) NOT NULL,
    telefone VARCHAR(20) NOT NULL,
    data_nascimento DATE NOT NULL,
    sexo VARCHAR(10) NOT NULL,

    -- Endereco
    cidade VARCHAR(100) NOT NULL,
    estado VARCHAR(2) NOT NULL,

    -- Dados esportivos
    equipe VARCHAR(100),
    pcd BOOLEAN DEFAULT FALSE,
    tipo_pcd VARCHAR(50),
    tempo_estimado VARCHAR(20),

    -- Kit
    tamanho_kit VARCHAR(10),
    kit_retirado BOOLEAN DEFAULT FALSE,
    data_retirada_kit TIMESTAMP,
    retirado_por VARCHAR(255),

    -- Valores (em centavos)
    valor_inscricao INTEGER NOT NULL,
    valor_desconto INTEGER DEFAULT 0,
    valor_final INTEGER NOT NULL,

    -- Status
    status status_inscricao DEFAULT 'PENDENTE_PAGAMENTO',

    -- Certificado
    certificado_gerado BOOLEAN DEFAULT FALSE,
    certificado_url VARCHAR(500),
    certificado_emitido_em TIMESTAMP,

    -- Cronometragem
    tempo_oficial VARCHAR(20),
    colocacao_geral INTEGER,
    colocacao_categoria INTEGER,
    pace VARCHAR(20),

    -- Observacoes
    observacoes TEXT,

    -- Timestamps
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    confirmada_em TIMESTAMP,
    cancelada_em TIMESTAMP
);

CREATE INDEX idx_inscricoes_usuario_id ON inscricoes(usuario_id);
CREATE INDEX idx_inscricoes_evento_id ON inscricoes(evento_id);
CREATE INDEX idx_inscricoes_status ON inscricoes(status);
CREATE INDEX idx_inscricoes_numero ON inscricoes(numero);

-- ============================================
-- TABELA: PAGAMENTOS
-- ============================================

CREATE TABLE pagamentos (
    id VARCHAR(30) PRIMARY KEY DEFAULT ('pag_' || replace(gen_random_uuid()::text, '-', '')),
    inscricao_id VARCHAR(30) UNIQUE NOT NULL REFERENCES inscricoes(id) ON DELETE CASCADE,

    -- Gateway (Asaas)
    gateway_id VARCHAR(100),
    gateway_status VARCHAR(50),

    -- Valores (em centavos)
    valor INTEGER NOT NULL,
    taxa_gateway INTEGER DEFAULT 0,
    valor_liquido INTEGER NOT NULL,

    -- Metodo
    metodo_pagamento metodo_pagamento NOT NULL,

    -- Dados PIX
    pix_qr_code TEXT,
    pix_copia_e_cola TEXT,
    pix_expires_em TIMESTAMP,

    -- Dados Boleto
    boleto_url VARCHAR(500),
    boleto_linha_digitavel VARCHAR(100),
    boleto_vencimento DATE,

    -- Dados Cartao
    cartao_bandeira VARCHAR(20),
    cartao_ultimos_digitos VARCHAR(4),
    cartao_nome VARCHAR(255),

    -- Status
    status status_pagamento DEFAULT 'PENDENTE',

    -- Datas
    pagamento_em TIMESTAMP,
    expires_em TIMESTAMP,

    -- Reembolso
    reembolso_motivo TEXT,
    reembolso_em TIMESTAMP,

    -- Webhooks
    webhook_recebido JSONB,
    webhook_processado_em TIMESTAMP,

    -- Timestamps
    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_pagamentos_gateway_id ON pagamentos(gateway_id);
CREATE INDEX idx_pagamentos_status ON pagamentos(status);
CREATE INDEX idx_pagamentos_metodo ON pagamentos(metodo_pagamento);

-- ============================================
-- TABELA: CONFIGURACOES (Singleton)
-- ============================================

CREATE TABLE configuracoes (
    id VARCHAR(30) PRIMARY KEY DEFAULT ('cfg_' || replace(gen_random_uuid()::text, '-', '')),

    -- Informacoes da empresa
    nome_empresa VARCHAR(100) DEFAULT 'Conta Passos',
    email_contato VARCHAR(255) NOT NULL,
    telefone_contato VARCHAR(20) NOT NULL,
    whatsapp VARCHAR(20),

    -- Redes sociais
    instagram VARCHAR(255),
    facebook VARCHAR(255),
    twitter VARCHAR(255),
    youtube VARCHAR(255),

    -- Endereco
    endereco VARCHAR(500),
    cidade VARCHAR(100),
    estado VARCHAR(2),
    cep VARCHAR(8),

    -- Logos
    logo_url VARCHAR(500),
    favicon_url VARCHAR(500),

    -- Emails
    email_remetente VARCHAR(255) NOT NULL,
    email_suporte VARCHAR(255) NOT NULL,

    -- Termos
    termos_uso TEXT,
    politica_privacidade TEXT,

    -- Pagamento
    taxa_conveniencia INTEGER DEFAULT 0,

    -- Notificacoes
    notificar_nova_inscricao BOOLEAN DEFAULT TRUE,
    notificar_pagamento BOOLEAN DEFAULT TRUE,

    atualizado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- TABELA: LOGS DE AUDITORIA
-- ============================================

CREATE TABLE logs_auditoria (
    id VARCHAR(30) PRIMARY KEY DEFAULT ('log_' || replace(gen_random_uuid()::text, '-', '')),
    usuario_id VARCHAR(30),

    tipo tipo_acao NOT NULL,
    entidade VARCHAR(50) NOT NULL,
    entidade_id VARCHAR(30),

    descricao TEXT NOT NULL,
    dados_antes JSONB,
    dados_depois JSONB,

    ip_address VARCHAR(45),
    user_agent TEXT,

    criado_em TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_logs_usuario_id ON logs_auditoria(usuario_id);
CREATE INDEX idx_logs_tipo ON logs_auditoria(tipo);
CREATE INDEX idx_logs_criado_em ON logs_auditoria(criado_em);

-- ============================================
-- FUNCAO: Atualizar timestamp automaticamente
-- ============================================

CREATE OR REPLACE FUNCTION update_atualizado_em()
RETURNS TRIGGER AS $$
BEGIN
    NEW.atualizado_em = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers para atualizar timestamps
CREATE TRIGGER trigger_usuarios_atualizado_em
    BEFORE UPDATE ON usuarios
    FOR EACH ROW EXECUTE FUNCTION update_atualizado_em();

CREATE TRIGGER trigger_eventos_atualizado_em
    BEFORE UPDATE ON eventos
    FOR EACH ROW EXECUTE FUNCTION update_atualizado_em();

CREATE TRIGGER trigger_lotes_atualizado_em
    BEFORE UPDATE ON lotes
    FOR EACH ROW EXECUTE FUNCTION update_atualizado_em();

CREATE TRIGGER trigger_inscricoes_atualizado_em
    BEFORE UPDATE ON inscricoes
    FOR EACH ROW EXECUTE FUNCTION update_atualizado_em();

CREATE TRIGGER trigger_pagamentos_atualizado_em
    BEFORE UPDATE ON pagamentos
    FOR EACH ROW EXECUTE FUNCTION update_atualizado_em();

CREATE TRIGGER trigger_configuracoes_atualizado_em
    BEFORE UPDATE ON configuracoes
    FOR EACH ROW EXECUTE FUNCTION update_atualizado_em();

-- ============================================
-- DADOS INICIAIS
-- ============================================

-- Usuario Admin padrao (senha: admin123)
-- Hash bcrypt de 'admin123'
INSERT INTO usuarios (
    id,
    email,
    senha,
    nome,
    cpf,
    telefone,
    tipo,
    status
) VALUES (
    'usr_admin',
    'admin@contapassos.com.br',
    '$2a$10$N9qo8uLOickgx2ZMRZoMy.MqRqF1qXQZ6zLPnDJHZ7xKwCVbKqQ3.',
    'Administrador',
    '00000000000',
    '61999999999',
    'ADMIN',
    'ATIVO'
);

-- Configuracao inicial
INSERT INTO configuracoes (
    email_contato,
    telefone_contato,
    whatsapp,
    email_remetente,
    email_suporte,
    instagram
) VALUES (
    'contato@contapassos.com.br',
    '(61) 99999-9999',
    '(61) 99999-9999',
    'noreply@contapassos.com.br',
    'suporte@contapassos.com.br',
    '@contapassos'
);

-- ============================================
-- COMENTARIOS NAS TABELAS
-- ============================================

COMMENT ON TABLE usuarios IS 'Tabela de usuarios (atletas e admins)';
COMMENT ON TABLE sessoes IS 'Sessoes de autenticacao dos usuarios';
COMMENT ON TABLE eventos IS 'Eventos/corridas organizados pela Conta Passos';
COMMENT ON TABLE categorias IS 'Categorias/modalidades de cada evento (5km, 10km, etc)';
COMMENT ON TABLE lotes IS 'Lotes de inscricao com precos progressivos';
COMMENT ON TABLE cupons IS 'Cupons de desconto para inscricoes';
COMMENT ON TABLE inscricoes IS 'Inscricoes dos atletas nos eventos';
COMMENT ON TABLE pagamentos IS 'Pagamentos das inscricoes via Asaas';
COMMENT ON TABLE configuracoes IS 'Configuracoes gerais da plataforma (singleton)';
COMMENT ON TABLE logs_auditoria IS 'Logs de auditoria de acoes no sistema';

-- ============================================
-- FIM DO SCRIPT
-- ============================================

SELECT 'Banco de dados inicializado com sucesso!' AS status;
