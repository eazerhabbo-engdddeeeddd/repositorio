"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { ArrowLeft, ChevronDown, FileText } from "lucide-react";

interface Evento {
  id: string;
  titulo: string;
}

export default function PrestacaoDeContasSeletorPage() {
  const router = useRouter();
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [eventoId, setEventoId] = useState("");
  const [eventoAberto, setEventoAberto] = useState(false);
  const eventoRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    apiFetch("/eventos/admin/todos").then(async (res) => {
      if (res.ok) {
        const data = await res.json();
        setEventos(data.eventos ?? []);
      }
    });

    function handler(e: MouseEvent) {
      if (eventoRef.current && !eventoRef.current.contains(e.target as Node)) {
        setEventoAberto(false);
      }
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const eventoSelecionado = eventos.find((e) => e.id === eventoId);

  function verRelatorio() {
    if (!eventoId) return;
    router.push(`/admin/eventos/${eventoId}/prestacao-de-contas`);
  }

  return (
    <div className="space-y-8">

      {/* Header */}
      <div className="flex items-center gap-3">
        <Link
          href="/admin/financeiro"
          className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-0.5">
            <Link href="/admin/financeiro" className="hover:text-slate-600 transition-colors">
              Relatórios
            </Link>
            <span>/</span>
            <span className="text-slate-600">Prestação de Contas</span>
          </div>
          <h2 className="text-2xl font-bold text-slate-900">Prestação de Contas</h2>
          <p className="text-slate-500 text-sm mt-0.5">
            Selecione o evento para visualizar o relatório completo.
          </p>
        </div>
      </div>

      {/* Seletor */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-lg">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center">
            <FileText className="w-5 h-5 text-[#ed7424]" />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-800">Selecionar Evento</p>
            <p className="text-xs text-slate-500">Escolha o evento para gerar a prestação de contas</p>
          </div>
        </div>

        <div className="space-y-4">
          <div ref={eventoRef} className="relative">
            <button
              type="button"
              onClick={() => setEventoAberto((v) => !v)}
              className={`flex items-center gap-2 pl-3 pr-3 py-2.5 bg-white border rounded-xl text-sm font-medium transition-all w-full ${
                eventoAberto
                  ? "border-[#ed7424] ring-1 ring-[#ed7424] text-[#ed7424]"
                  : "border-slate-200 text-slate-700 hover:border-slate-300"
              }`}
            >
              <span className="flex-1 text-left truncate">
                {eventoSelecionado?.titulo ?? "Escolha um evento…"}
              </span>
              <ChevronDown
                className={`w-4 h-4 flex-shrink-0 text-slate-400 transition-transform ${
                  eventoAberto ? "rotate-180" : ""
                }`}
              />
            </button>

            {eventoAberto && (
              <div className="absolute left-0 top-full mt-2 w-full bg-white border border-slate-200 rounded-2xl shadow-xl z-50 overflow-hidden">
                <div className="p-1.5 max-h-64 overflow-y-auto">
                  {eventos.length === 0 && (
                    <p className="text-sm text-slate-400 text-center py-4">Nenhum evento encontrado</p>
                  )}
                  {eventos.map((evento) => (
                    <button
                      key={evento.id}
                      onClick={() => {
                        setEventoId(evento.id);
                        setEventoAberto(false);
                      }}
                      className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors text-left ${
                        eventoId === evento.id
                          ? "bg-[#ed7424]/10 text-[#ed7424] font-semibold"
                          : "text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {eventoId === evento.id && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#ed7424] flex-shrink-0" />
                      )}
                      <span className={eventoId === evento.id ? "" : "pl-3.5"}>{evento.titulo}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <button
            onClick={verRelatorio}
            disabled={!eventoId}
            className="w-full py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-xl hover:bg-slate-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Ver Relatório
          </button>
        </div>
      </div>
    </div>
  );
}
