export interface UsuarioAtletaDTO {
    id: string;
    nome: string;
    email: string;
    cpf: string;
}

export interface EventoResumoDTO {
    id: string;
    titulo: string;
    slug: string;
    dataEvento: string;
    localNome: string;
    cidade: string;
    estado: string;
    cardImagemUrl: string | null;
}

export interface CategoriaResumoDTO {
    id: string;
    nome: string;
    distancia: string;
}

export interface PagamentoResumoDTO {
    id: string;
    status: string;
    metodoPagamento: string;
}

export interface InscricaoAtletaDTO {
    id: string;
    numero: number;
    status: 'RESERVADA' | 'PENDENTE_PAGAMENTO' | 'AGUARDANDO_CONFIRMACAO' | 'CONFIRMADA' | 'EXPIRADA' | 'CANCELADA' | 'REEMBOLSADA';
    valorFinal: number;
    criadoEm: string;
    concluidaPeloAtleta: boolean;
    evento: EventoResumoDTO;
    categoria: CategoriaResumoDTO;
    pagamento?: PagamentoResumoDTO | null;
}

export interface DashboardStatsDTO {
    ativas: number;
    concluidas: number;
}
