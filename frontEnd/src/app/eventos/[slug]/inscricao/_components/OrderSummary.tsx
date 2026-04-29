"use client";

import { memo, useState } from "react";
import { ArrowRight, AlertCircle, ShoppingCart, HelpCircle, Trash2, Loader2 } from "lucide-react";
import { Timer } from "./Timer";

export interface InscricaoResumo {
  id: string;
  nomeAtleta: string;
  valorFinal: number;
  status: string;
  categoria: { nome: string };
}

interface OrderSummaryProps {
  inscricoesAtivas: InscricaoResumo[];
  valorBruto: number;
  valorDesconto: number;
  valorFinal: number;
  expiraEm: string | null;
  onExpire: () => void;
  showRemoveButton: boolean;
  onRemoverInscricao: (id: string) => Promise<void>;
  showCheckoutButton: boolean;
  onAvancarPagamento: () => void;
}

function formatarPreco(centavos: number): string {
  return `R$ ${(centavos / 100).toFixed(2).replace(".", ",")}`;
}

function OrderSummaryInternal({
  inscricoesAtivas,
  valorBruto,
  valorDesconto,
  valorFinal,
  expiraEm,
  onExpire,
  showRemoveButton,
  onRemoverInscricao,
  showCheckoutButton,
  onAvancarPagamento,
}: OrderSummaryProps) {
  const [showTaxaTooltip, setShowTaxaTooltip] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const valorTaxa = valorFinal - valorBruto + valorDesconto;

  return (
    <div className="bg-white rounded-[2rem] border border-slate-200/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-6 sm:p-8 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-1.5 bg-[#274BB5]" />
      <h3 className="text-xl font-black text-slate-900 mb-6 flex items-center justify-between tracking-tight pt-2">
        Resumo do Pedido
        <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center shadow-sm border border-slate-100">
          <ShoppingCart className="w-5 h-5 text-slate-500" />
        </div>
      </h3>

      {inscricoesAtivas.length === 0 ? (
        <div className="text-center py-10 bg-slate-50 rounded-2xl border border-slate-100 border-dashed">
          <div className="w-16 h-16 rounded-full bg-white flex items-center justify-center mx-auto mb-4 shadow-sm">
            <AlertCircle className="w-6 h-6 text-slate-300" />
          </div>
          <p className="text-slate-500 font-semibold text-sm">Seu carrinho está vazio.</p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="space-y-5 max-h-[350px] overflow-y-auto pr-2 custom-scrollbar">
            {inscricoesAtivas.map(insc => (
              <div
                key={insc.id}
                className="flex gap-4 justify-between group bg-slate-50 p-4 rounded-2xl border border-slate-100"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-black text-slate-900 truncate">{insc.nomeAtleta}</p>
                  <p className="text-[11px] font-bold text-slate-500 mt-1 uppercase tracking-widest">{insc.categoria.nome}</p>
                </div>
                <div className="text-right shrink-0 flex flex-col justify-between">
                  <p className="text-sm font-black text-[#274BB5]">{formatarPreco(insc.valorFinal)}</p>
                  {showRemoveButton && (
                    <button
                      onClick={() => {
                        setRemovingId(insc.id);
                        onRemoverInscricao(insc.id).finally(() => setRemovingId(null));
                      }}
                      disabled={removingId === insc.id}
                      className="group/btn flex items-center justify-center w-8 h-8 rounded-full bg-white border border-slate-200 hover:border-red-200 hover:bg-red-50 transition-all mt-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer shadow-sm"
                      title="Remover inscrição"
                    >
                      {removingId === insc.id ? (
                        <Loader2 className="w-4 h-4 text-red-500 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4 text-slate-400 group-hover/btn:text-red-500 transition-colors" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="border-t-2 border-dashed border-slate-200 pt-6 space-y-4">
            <div className="flex justify-between text-sm font-bold text-slate-500">
              <span>Subtotal</span>
              <span className="text-slate-900">{formatarPreco(valorBruto)}</span>
            </div>

            {valorDesconto > 0 && (
              <div className="flex justify-between text-sm font-bold text-emerald-600 bg-emerald-50 px-3 py-2 rounded-xl -mx-3 border border-emerald-100">
                <span>Desconto Aplicado</span>
                <span>−{formatarPreco(valorDesconto)}</span>
              </div>
            )}

            {valorTaxa > 0 && (
              <div className="flex justify-between text-sm font-bold text-slate-500">
                <div className="flex items-center gap-2">
                  <span>Taxa de Serviço</span>
                  <div className="relative group">
                    <button
                      onClick={() => setShowTaxaTooltip(v => !v)}
                      onBlur={() => setShowTaxaTooltip(false)}
                      className="w-5 h-5 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-colors cursor-pointer focus:outline-none"
                      aria-label="Saiba mais sobre a taxa"
                    >
                      <HelpCircle className="w-3.5 h-3.5 text-slate-500" />
                    </button>
                    <div
                      className={`absolute bottom-full left-1/2 -translate-x-1/2 mb-3 w-64 bg-slate-900 text-white text-xs rounded-xl px-4 py-3 z-50 shadow-2xl pointer-events-none transition-all duration-200 ${
                        showTaxaTooltip ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"
                      } group-hover:opacity-100 group-hover:translate-y-0`}
                    >
                      <p className="font-semibold leading-relaxed">
                        Taxa de serviço da plataforma Conta Passos. Usada para garantir a segurança da transação e manutenção do sistema.
                      </p>
                      <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-900" />
                    </div>
                  </div>
                </div>
                <span className="text-slate-900">+{formatarPreco(valorTaxa)}</span>
              </div>
            )}

            <div className="flex justify-between items-center text-2xl font-black text-slate-900 pt-5 border-t border-slate-100 tracking-tight">
              <span>Total</span>
              <span className="text-[#274BB5]">{formatarPreco(valorFinal)}</span>
            </div>
          </div>

          {showCheckoutButton && (
            <div className="pt-6">
              <button
                onClick={onAvancarPagamento}
                className="w-full flex items-center justify-center gap-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-lg rounded-2xl py-4 transition-colors shadow-[0_8px_20px_rgb(5,150,105,0.25)] active:scale-[0.98] cursor-pointer"
              >
                Avançar Pagamento <ArrowRight className="w-5 h-5" />
              </button>
            </div>
          )}

          {expiraEm && (
            <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 mt-6 block sm:hidden">
              <Timer expiraEm={expiraEm} onExpire={onExpire} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export const OrderSummary = memo(OrderSummaryInternal);
