export interface TamanhoItemEvento {
  id: string;
  nome: string;
  ordem: number;
  quantidadeTotal: number;
  quantidadeUsada: number;
}

export interface ItemEvento {
  id: string;
  nome: string;
  descricao: string | null;
  temTamanhos: boolean;
  quantidadeTotal: number | null;
  quantidadeUsada: number;
  ordem: number;
  tamanhos: TamanhoItemEvento[];
}
