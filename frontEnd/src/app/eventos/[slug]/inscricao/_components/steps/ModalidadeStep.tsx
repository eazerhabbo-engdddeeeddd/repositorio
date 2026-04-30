"use client";

import { memo } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";

export interface ModalidadeOpcao {
  id: string;
  nome: string;
  distancia: string;
  tipo: string;
}

interface ModalidadeStepProps {
  modalidades: ModalidadeOpcao[];
  selectedId: string | undefined;
  onSelecionar: (modalidade: ModalidadeOpcao) => void;
  onBack: () => void;
}

function ModalidadeStepInternal({
  modalidades,
  selectedId,
  onSelecionar,
  onBack,
}: ModalidadeStepProps) {
  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-right-8 duration-500">
      {/* Header */}
      <div className="flex items-center gap-5 border-b border-slate-100 pb-6">
        <button
          type="button"
          onClick={onBack}
          className="p-3 bg-white hover:bg-slate-50 text-slate-500 hover:text-slate-900 rounded-2xl border border-slate-200 transition-colors shadow-sm"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <span className="text-[11px] font-black uppercase tracking-[0.2em] text-[#60A5FA] mb-1 block">
            Passo 2
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            Escolha sua modalidade
          </h2>
          <p className="text-sm font-semibold text-slate-500 mt-1">
            Selecione a distância ideal para o seu desafio.
          </p>
        </div>
      </div>

      {modalidades.length === 0 && (
        <p className="text-slate-500 font-medium">
          Nenhuma modalidade disponível para este kit.
        </p>
      )}

      <div className="space-y-3">
        {modalidades.map(mod => {
          const isSelected = selectedId === mod.id;
          return (
            <button
              key={mod.id}
              type="button"
              onClick={() => onSelecionar(mod)}
              className={`w-full flex items-center justify-between rounded-2xl border px-6 py-5 text-left transition-all cursor-pointer ${
                isSelected
                  ? "border-[#274BB5] bg-[#274BB5]/5 shadow-[0_4px_16px_rgb(39,75,181,0.12)]"
                  : "border-slate-200 bg-white hover:border-slate-300 shadow-sm hover:shadow"
              }`}
            >
              <div>
                <p className={`font-black text-lg tracking-tight ${isSelected ? "text-[#274BB5]" : "text-slate-900"}`}>
                  {mod.nome}
                </p>
                <p className="text-sm font-semibold text-slate-400 mt-0.5 uppercase tracking-wider">
                  {mod.distancia}
                </p>
              </div>
              <ArrowRight className={`w-5 h-5 transition-colors ${isSelected ? "text-[#274BB5]" : "text-slate-300"}`} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

export const ModalidadeStep = memo(ModalidadeStepInternal);
