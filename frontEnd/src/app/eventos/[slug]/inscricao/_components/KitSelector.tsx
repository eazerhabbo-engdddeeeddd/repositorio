"use client";

import { memo } from "react";
import { ArrowLeft, AlertCircle, Loader2, Plus, CheckCircle } from "lucide-react";

// Tipos do kit (sem alterar a regra atual — backend retorna `any` shapes complexos)
export interface KitItemTamanho { id: string; nome: string }

export interface KitItem {
  id: string;
  nome: string;
  isOpcional?: boolean;
  temTamanhos?: boolean;
  preco?: number | null;
  tamanhos?: KitItemTamanho[];
  quantidade?: number | null;
  quantidadeUsada?: number;
  quantidadeExtra?: number;
}

export interface KitDisponivel {
  id: string;
  nome: string;
  descricao?: string | null;
  valor?: number;
  itens?: KitItem[];
}

export interface ExtraSelecao {
  itemId: string;
  tamanho?: string;
}

interface KitSelectorProps {
  kitsDisponiveis: KitDisponivel[];
  kitSelecionado: string | null;
  kitSelecoes: Record<string, string>;
  extrasSelecao: ExtraSelecao[];
  salvando: boolean;
  erroForm: string | null;
  onSelecionarKit: (id: string | null) => void;
  onChangeTamanho: (itemId: string, tamanho: string) => void;
  onChangeExtras: (extras: ExtraSelecao[]) => void;
  onBack: () => void;
  onAdicionar: () => void;
}

function formatarPreco(centavos: number): string {
  return `R$ ${(centavos / 100).toFixed(2).replace(".", ",")}`;
}

function KitSelectorInternal({
  kitsDisponiveis,
  kitSelecionado,
  kitSelecoes,
  extrasSelecao,
  salvando,
  erroForm,
  onSelecionarKit,
  onChangeTamanho,
  onChangeExtras,
  onBack,
  onAdicionar,
}: KitSelectorProps) {
  const kitAtual = kitsDisponiveis.find(k => k.id === kitSelecionado) ?? null;
  const itensObrigatorios: KitItem[] = kitAtual?.itens?.filter(i => !i.isOpcional) ?? [];
  const itensOpcionais: KitItem[] = kitAtual?.itens?.filter(i => i.isOpcional) ?? [];

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-right-8 duration-500">
      <div className="flex items-center gap-5 border-b border-slate-100 pb-6">
        <button
          onClick={onBack}
          className="p-3 bg-white hover:bg-slate-50 text-slate-500 hover:text-slate-900 rounded-2xl border border-slate-200 transition-colors shadow-sm"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <span className="text-[11px] font-black uppercase tracking-[0.2em] text-[#60A5FA] mb-1 block">Passo 3</span>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">Selecione seu Kit</h2>
          <p className="text-sm font-semibold text-slate-500 mt-1">Complemente sua experiência no evento</p>
        </div>
      </div>

      {kitsDisponiveis.length === 0 && (
        <p className="text-slate-500 font-medium">Nenhum kit disponível para esta categoria.</p>
      )}

      <div className="grid gap-4">
        {kitsDisponiveis.map(kit => (
          <button
            key={kit.id}
            onClick={() => onSelecionarKit(kit.id === kitSelecionado ? null : kit.id)}
            className={`w-full text-left rounded-[2rem] border p-6 sm:p-8 transition-shadow duration-300 cursor-pointer relative overflow-hidden ${
              kitSelecionado === kit.id
                ? "border-[#274BB5] bg-white shadow-[0_8px_30px_rgb(39,75,181,0.12)]"
                : "border-slate-200 bg-white hover:border-slate-300 shadow-sm"
            }`}
          >
            {kitSelecionado === kit.id && <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[#274BB5] to-[#60A5FA]" />}
            <div className="flex justify-between items-center">
              <div>
                <p className={`font-black text-xl transition-colors ${kitSelecionado === kit.id ? "text-[#274BB5]" : "text-slate-900"}`}>{kit.nome}</p>
                {kit.descricao && <p className="text-sm font-medium text-slate-500 mt-2">{kit.descricao}</p>}
                {kit.valor !== undefined && kit.valor > 0 && (
                  <p className="text-lg font-black text-[#274BB5] mt-2">{formatarPreco(kit.valor)}</p>
                )}
              </div>
              <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                kitSelecionado === kit.id ? "border-[#274BB5] bg-[#274BB5]" : "border-slate-300"
              }`}>
                {kitSelecionado === kit.id && <CheckCircle className="w-4 h-4 text-white" />}
              </div>
            </div>
          </button>
        ))}
      </div>

      {kitAtual && itensObrigatorios.filter(i => i.temTamanhos).length > 0 && (
        <div className="bg-slate-50/80 border border-slate-100 rounded-3xl p-6 space-y-4">
          <p className="text-sm font-black text-slate-900 uppercase tracking-widest">Tamanhos do Kit</p>
          {itensObrigatorios.filter(i => i.temTamanhos).map(item => (
            <div key={item.id} className="pt-2">
              <label className="block text-xs font-bold text-slate-500 mb-3 uppercase tracking-wider">{item.nome}</label>
              <div className="flex flex-wrap gap-2">
                {item.tamanhos?.map(t => {
                  const isSelected = kitSelecoes[item.id] === t.nome;
                  return (
                    <button
                      key={t.id}
                      onClick={() => onChangeTamanho(item.id, t.nome)}
                      className={`px-5 py-2.5 rounded-xl text-sm font-bold border transition-colors cursor-pointer ${
                        isSelected
                          ? "border-[#274BB5] bg-[#274BB5] text-white shadow-md shadow-[#274BB5]/20"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 shadow-sm"
                      }`}
                    >
                      {t.nome}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {kitAtual && itensOpcionais.length > 0 && (
        <div className="bg-slate-50/80 border border-slate-100 rounded-3xl p-6 space-y-4">
          <p className="text-sm font-black text-slate-900 uppercase tracking-widest">Adicionais (Opcional)</p>
          {itensOpcionais.map(item => {
            const selecionado = extrasSelecao.some(e => e.itemId === item.id);
            const esgotado = item.quantidade != null && (item.quantidadeUsada ?? 0) >= item.quantidade + (item.quantidadeExtra ?? 0);
            return (
              <div
                key={item.id}
                className={`rounded-2xl border p-4 bg-white shadow-sm transition-colors ${
                  selecionado ? "border-[#274BB5] ring-2 ring-[#274BB5]/10" : "border-slate-200"
                } ${esgotado ? "opacity-50" : ""}`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-bold text-slate-900">{item.nome}</p>
                    {item.preco
                      ? <p className="text-sm text-[#274BB5] font-black mt-1">+ {formatarPreco(item.preco)}</p>
                      : <p className="text-sm text-emerald-600 font-bold mt-1">Incluso</p>}
                  </div>
                  <button
                    disabled={esgotado}
                    onClick={() => {
                      if (selecionado) onChangeExtras(extrasSelecao.filter(e => e.itemId !== item.id));
                      else onChangeExtras([...extrasSelecao, { itemId: item.id }]);
                    }}
                    className={`text-xs font-bold px-4 py-2 rounded-xl transition-colors cursor-pointer ${
                      selecionado ? "bg-[#274BB5] text-white shadow-md shadow-[#274BB5]/20" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {selecionado ? "Remover" : "Adicionar"}
                  </button>
                </div>

                {selecionado && item.temTamanhos && (
                  <div className="mt-5 pt-5 border-t border-slate-100">
                    <label className="block text-xs font-bold text-slate-500 mb-3 uppercase tracking-wider">Tamanho ({item.nome})</label>
                    <div className="flex flex-wrap gap-2">
                      {item.tamanhos?.map(t => {
                        const currentSize = extrasSelecao.find(e => e.itemId === item.id)?.tamanho;
                        const isSelected = currentSize === t.nome;
                        return (
                          <button
                            key={t.id}
                            onClick={() => onChangeExtras(extrasSelecao.map(ex => ex.itemId === item.id ? { ...ex, tamanho: t.nome } : ex))}
                            className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                              isSelected
                                ? "border-[#274BB5] bg-[#274BB5] text-white shadow-md shadow-[#274BB5]/20"
                                : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 shadow-sm"
                            }`}
                          >
                            {t.nome}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {erroForm && (
        <div className="flex items-center gap-3 bg-red-50/50 border border-red-200 rounded-2xl p-4 text-sm font-semibold text-red-600 shadow-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          {erroForm}
        </div>
      )}

      <button
        onClick={onAdicionar}
        disabled={salvando}
        className="w-full flex items-center justify-center gap-3 bg-[#274BB5] hover:bg-[#163FB8] disabled:opacity-50 text-white font-black text-lg rounded-2xl py-4 transition-all shadow-[0_8px_20px_rgb(39,75,181,0.25)] hover:shadow-[0_12px_25px_rgb(39,75,181,0.35)] active:scale-[0.98] cursor-pointer disabled:cursor-not-allowed"
      >
        {salvando ? <Loader2 className="w-6 h-6 animate-spin" /> : <><Plus className="w-5 h-5" /> Adicionar Inscrição</>}
      </button>
    </div>
  );
}

export const KitSelector = memo(KitSelectorInternal);
