"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, MapPin, Loader2, ShoppingCart, ChevronRight } from "lucide-react";
import { apiFetch } from "@/lib/api";

interface EventoPdv {
  id: string;
  titulo: string;
  slug: string;
  dataEvento: string;
  cidade: string;
  estado: string;
  status: string;
  inscricoesCount: number;
}

const STATUS_MAP: Record<string, { label: string; cls: string }> = {
  INSCRICOES_ABERTAS: { label: "Inscrições Abertas", cls: "bg-emerald-100 text-emerald-700" },
  ULTIMAS_UNIDADES:   { label: "Últimas Vagas", cls: "bg-orange-100 text-orange-700" },
  PRE_VENDA:          { label: "Pré-Venda", cls: "bg-purple-100 text-purple-700" },
  REALIZADO:          { label: "Realizado", cls: "bg-slate-100 text-slate-600" },
  PUBLICADO:          { label: "Publicado", cls: "bg-blue-100 text-blue-700" },
};

function formatarData(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR", {
    timeZone: "UTC", day: "2-digit", month: "long", year: "numeric",
  });
}

export default function AtletaPdvPage() {
  const [eventos, setEventos] = useState<EventoPdv[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch("/colaboradores-pdv/me/eventos")
      .then((r) => r.ok ? r.json() : { eventos: [] })
      .then((d) => setEventos(d.eventos ?? []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-[#ed7424]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Inscrições PDV</h2>
        <p className="text-slate-500 text-sm mt-1">Eventos nos quais você pode registrar inscrições</p>
      </div>

      {eventos.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100 text-center">
          <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mb-4">
            <ShoppingCart className="w-8 h-8 text-slate-300" />
          </div>
          <h3 className="text-lg font-semibold text-slate-800 mb-1">Nenhum evento autorizado</h3>
          <p className="text-slate-400 text-sm">Aguarde o administrador vincular eventos à sua conta.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {eventos.map((ev) => {
            const statusInfo = STATUS_MAP[ev.status];
            return (
              <Link
                key={ev.id}
                href={`/atleta/pdv/${ev.id}`}
                className="bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md hover:border-[#ed7424]/30 transition-all duration-200 p-5 group block"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="w-10 h-10 bg-gradient-to-br from-[#ed7424] to-[#de5a1a] rounded-xl flex items-center justify-center shadow-lg shadow-orange-500/20 flex-shrink-0">
                    <ShoppingCart className="w-5 h-5 text-white" />
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-[#ed7424] transition-colors" />
                </div>

                <h3 className="font-bold text-slate-900 mb-1 line-clamp-2 text-sm">{ev.titulo}</h3>

                {statusInfo && (
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusInfo.cls} mb-2 inline-block`}>
                    {statusInfo.label}
                  </span>
                )}

                <div className="space-y-1 mt-2">
                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    <CalendarDays className="w-3.5 h-3.5" />
                    <span>{formatarData(ev.dataEvento)}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-slate-400">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{ev.cidade} - {ev.estado}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 mt-3 border-t border-slate-100">
                  <span className="text-xs text-slate-400">Inscrições realizadas</span>
                  <span className="text-sm font-bold text-[#ed7424]">{ev.inscricoesCount}</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
