export interface TotaisInscricao {
  subtotal: number;         // valorInscricao + valorExtras - valorDesconto (>= 0)
  valorTaxaServico: number; // Math.ceil(subtotal * 0.10)
  valorFinal: number;       // subtotal + valorTaxaServico
}

export function calcularTotais(params: {
  valorInscricao: number;
  valorDesconto: number;
  valorExtras: number;
}): TotaisInscricao {
  const subtotal = Math.max(0, params.valorInscricao + params.valorExtras - params.valorDesconto);
  const valorTaxaServico = Math.ceil(subtotal * 0.10);
  const valorFinal = subtotal + valorTaxaServico;
  return { subtotal, valorTaxaServico, valorFinal };
}
