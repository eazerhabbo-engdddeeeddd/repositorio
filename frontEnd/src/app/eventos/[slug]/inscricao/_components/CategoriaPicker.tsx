"use client";

import { memo } from "react";
import { ArrowRight, Trophy } from "lucide-react";

export interface CategoriaPick {
  id: string;
  nome: string;
  distancia: string;
  valor: number;
  vagasTotal: number | null;
  vagasOcupadas: number;
  vagasReservadasAtivas: number;
}

interface CategoriaPickerProps {
  categorias: CategoriaPick[];
  onSelecionar: (categoria: CategoriaPick) => void;
  selectedId?: string;
}

function formatarPreco(centavos: number): string {
  return `R$ ${(centavos / 100).toFixed(2).replace(".", ",")}`;
}

function CategoriaPickerInternal({ categorias, onSelecionar, selectedId }: CategoriaPickerProps) {
  const visiveis = categorias.filter(c => {
    if (c.vagasTotal === null) return true;
    return c.vagasOcupadas + c.vagasReservadasAtivas < c.vagasTotal;
  });

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col mb-4">
        <span className="text-[11px] font-black uppercase tracking-[0.2em] text-[#60A5FA] mb-2">Passo 1</span>
        <h2 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">Escolha sua modalidade</h2>
        <p className="text-slate-500 font-medium mt-2">Selecione a distância ideal para o seu desafio.</p>
      </div>

      <div className="grid gap-5">
        {visiveis.map(cat => (
          <button
            key={cat.id}
            onClick={() => onSelecionar(cat)}
            className={`w-full text-left bg-white border transition-shadow duration-300 rounded-[2rem] p-6 sm:p-8 group relative overflow-hidden cursor-pointer ${
              cat.id === selectedId
                ? "border-[#274BB5] shadow-[0_8px_30px_rgb(39,75,181,0.12)]"
                : "border-slate-200 hover:border-[#274BB5] hover:shadow-[0_8px_30px_rgb(39,75,181,0.12)]"
            }`}
          >
            <div className="absolute inset-y-0 left-0 w-2 bg-gradient-to-b from-[#274BB5] to-[#60A5FA] opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 sm:gap-0">
              <div>
                <p className={`font-black text-xl sm:text-2xl transition-colors ${cat.id === selectedId ? "text-[#274BB5]" : "text-slate-900 group-hover:text-[#274BB5]"}`}>{cat.nome}</p>
                <div className="flex items-center gap-3 mt-3">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-50 border border-slate-100 text-[11px] font-black text-slate-500 uppercase tracking-widest group-hover:bg-blue-50 group-hover:text-[#274BB5] group-hover:border-blue-100 transition-colors">
                    <Trophy className="w-3.5 h-3.5" />
                    {cat.distancia}
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between sm:justify-end sm:gap-6 border-t border-slate-100 sm:border-0 pt-4 sm:pt-0">
                <div className="text-left sm:text-right">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 sm:text-right">Lote Atual</p>
                  <p className="text-2xl sm:text-3xl font-black text-slate-900">{formatarPreco(cat.valor)}</p>
                </div>
                <div className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors shrink-0 shadow-sm ${
                  cat.id === selectedId
                    ? "bg-[#274BB5] shadow-lg shadow-[#274BB5]/30"
                    : "bg-slate-50 group-hover:bg-[#274BB5] group-hover:shadow-lg group-hover:shadow-[#274BB5]/30"
                }`}>
                  <ArrowRight className={`w-5 h-5 transition-colors ${cat.id === selectedId ? "text-white" : "text-slate-400 group-hover:text-white"}`} />
                </div>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

export const CategoriaPicker = memo(CategoriaPickerInternal);
