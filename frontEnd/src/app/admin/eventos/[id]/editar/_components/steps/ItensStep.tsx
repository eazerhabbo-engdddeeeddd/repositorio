"use client";

import { Box } from "lucide-react";
import { GerenciadorItens } from "@/components/eventos/GerenciadorItens";
import type { ItemEvento } from "@/types/item-evento";

interface Props {
  eventoId: string;
  itensEvento: ItemEvento[];
  setItensEvento: React.Dispatch<React.SetStateAction<ItemEvento[]>>;
}

export function ItensStep({ eventoId, itensEvento, setItensEvento }: Props) {
  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="px-6 sm:px-8 py-5 border-b border-slate-100 bg-slate-50 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-800">Itens do Evento</h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Cadastre os itens físicos (camisetas, medalhas, chips…) que serão vinculados aos kits
            </p>
          </div>
          {itensEvento.length > 0 && (
            <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200">
              <Box className="w-4 h-4 text-[#ed7424]" />
              <p className="text-xs font-semibold text-slate-600">{itensEvento.length} item(ns) cadastrado(s)</p>
            </div>
          )}
        </div>
        <div className="p-6 sm:p-8 bg-slate-50/30">
          <GerenciadorItens
            eventoId={eventoId}
            itens={itensEvento}
            onChange={setItensEvento}
          />
        </div>
      </div>
    </div>
  );
}
