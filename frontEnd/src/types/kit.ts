// Tipos para o Sistema de Kits

export interface Tamanho {
  id: string;
  nome: string;
  ordem: number;
}

export interface ItemKit {
  id: string;
  nome: string;
  descricao: string;
  preco: number | null;
  isOpcional: boolean;
  temTamanhos: boolean;
  quantidade: number | null;
  quantidadeExtra: number;
  tamanhos: Tamanho[];
  ordem: number;
}

export interface Kit {
  id: string;
  eventoId?: string;
  nome: string;
  descricao: string;
  itens: ItemKit[];
  ordem: number;
  ativo?: boolean;
  habilitadoParaPdv?: boolean;
  categoriaLinks?: { categoriaId: string }[];
  criadoEm?: string;
  atualizadoEm?: string;
}

// Payload para criar kit
export interface CriarKitPayload {
  eventoId: string;
  kit: {
    nome: string;
    descricao?: string;
    ordem: number;
    itens: {
      nome: string;
      descricao?: string;
      temTamanhos: boolean;
      ordem: number;
      tamanhos: {
        nome: string;
        ordem: number;
      }[];
    }[];
  };
}

// Payload para atualizar kit
export interface AtualizarKitPayload {
  kit: {
    nome: string;
    descricao?: string;
    ordem: number;
    itens: {
      nome: string;
      descricao?: string;
      temTamanhos: boolean;
      ordem: number;
      tamanhos: {
        nome: string;
        ordem: number;
      }[];
    }[];
  };
}

