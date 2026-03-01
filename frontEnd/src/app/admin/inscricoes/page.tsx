"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import {
  Search,
  Users,
  CheckCircle,
  XCircle,
  CreditCard,
  Calendar,
  Loader2,
  ChevronRight,
  ChevronDown,
  Filter,
} from "lucide-react";

interface EventoResumo {
  id: string;
  titulo: string;
  slug: string;
  dataEvento: string;
  cidade: string;
  estado: string;
  status: string;
  _count: {
    inscricoes: number;
  };
  inscricoes: {
    status: string;
  }[];
}

export default function InscricoesAdminPage() {
  const [eventos, setEventos] = useState<EventoResumo[]>([]);
  const [loading, setLoading] = useState(true);
  const [busca, setBusca] = useState("");
  const [filtroId, setFiltroId] = useState("");
  const [filtroAberto, setFiltroAberto] = useState(false);
  const filtroRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchEventos();
  }, []);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (filtroRef.current && !filtroRef.current.contains(e.target as Node)) setFiltroAberto(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  async function fetchEventos() {
    try {
      const response = await apiFetch("/eventos/admin/todos");

      if (response.ok) {
        const data = await response.json();
        setEventos(data.eventos);
      }
    } catch (error) {
      console.error("Erro ao buscar eventos:", error);
    } finally {
      setLoading(false);
    }
  }

  function formatDate(dateString: string) {
    return new Date(dateString).toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  }

  function getStatusCount(inscricoes: { status: string }[], status: string): number {
    return inscricoes.filter((i) => i.status === status).length;
  }

  const eventosFiltrados = eventos
    .filter((evento) => {
      const matchBusca = evento.titulo.toLowerCase().includes(busca.toLowerCase());
      const matchFiltro = !filtroId || evento.id === filtroId;
      return matchBusca && matchFiltro;
    })
    .sort((a, b) => new Date(b.dataEvento).getTime() - new Date(a.dataEvento).getTime());

  const filtroLabel = filtroId ? (eventos.find((e) => e.id === filtroId)?.titulo ?? "Todos os eventos") : "Todos os eventos";

  const totalInscricoes = eventosFiltrados.reduce((acc, e) => acc + e._count.inscricoes, 0);
  const totalConfirmadas = eventosFiltrados.reduce((acc, e) => acc + getStatusCount(e.inscricoes, "CONFIRMADA"), 0);
  const totalPendentes = eventosFiltrados.reduce((acc, e) => acc + getStatusCount(e.inscricoes, "PENDENTE_PAGAMENTO"), 0);
  const totalCanceladas = eventosFiltrados.reduce((acc, e) => acc + getStatusCount(e.inscricoes, "CANCELADA"), 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-[#ed7424]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Inscrições</h1>
        <p className="text-slate-500 mt-1">Visão geral de todas as inscrições por evento</p>
      </div>

      {/* Estatísticas Gerais */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-100">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center">
              <Users className="w-5 h-5 text-blue-600" />
            </div>
            <span className="text-slate-500 text-sm">Total Geral</span>
          </div>
          <p className="text-3xl font-bold text-slate-900">{totalInscricoes}</p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-slate-100">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-emerald-600" />
            </div>
            <span className="text-slate-500 text-sm">Confirmadas</span>
          </div>
          <p className="text-3xl font-bold text-emerald-600">{totalConfirmadas}</p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-slate-100">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-yellow-50 rounded-xl flex items-center justify-center">
              <CreditCard className="w-5 h-5 text-yellow-600" />
            </div>
            <span className="text-slate-500 text-sm">Pendentes</span>
          </div>
          <p className="text-3xl font-bold text-yellow-600">{totalPendentes}</p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-slate-100">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center">
              <XCircle className="w-5 h-5 text-red-600" />
            </div>
            <span className="text-slate-500 text-sm">Canceladas</span>
          </div>
          <p className="text-3xl font-bold text-red-600">{totalCanceladas}</p>
        </div>
      </div>

      {/* Busca + Filtro */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar evento..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424]"
          />
        </div>
        <div ref={filtroRef} className="relative flex-shrink-0">
          <button
            onClick={() => setFiltroAberto((v) => !v)}
            className={`flex items-center gap-2 pl-3 pr-3 py-3 bg-white border rounded-xl text-sm font-medium transition-all min-w-[190px] ${
              filtroAberto ? "border-[#ed7424] ring-1 ring-[#ed7424] text-[#ed7424]"
              : filtroId ? "border-[#ed7424]/50 text-slate-700"
              : "border-slate-200 text-slate-700 hover:border-slate-300"
            }`}
          >
            <Filter className={`w-4 h-4 flex-shrink-0 ${filtroId ? "text-[#ed7424]" : "text-slate-400"}`} />
            <span className="flex-1 text-left truncate">{filtroLabel}</span>
            <ChevronDown className={`w-4 h-4 flex-shrink-0 text-slate-400 transition-transform ${filtroAberto ? "rotate-180" : ""}`} />
          </button>
          {filtroAberto && (
            <div className="absolute right-0 top-full mt-2 w-56 bg-white border border-slate-200 rounded-2xl shadow-xl shadow-slate-200/60 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
              <div className="p-1.5">
                <button
                  onClick={() => { setFiltroId(""); setFiltroAberto(false); }}
                  className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors text-left ${
                    !filtroId ? "bg-[#ed7424]/10 text-[#ed7424] font-semibold" : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {!filtroId && <span className="w-1.5 h-1.5 rounded-full bg-[#ed7424] flex-shrink-0" />}
                  <span className={!filtroId ? "" : "pl-3.5"}>Todos os eventos</span>
                </button>
                {eventos.length > 0 && <div className="mx-2 my-1.5 border-t border-slate-100" />}
                {eventos.map((e) => (
                  <button
                    key={e.id}
                    onClick={() => { setFiltroId(e.id); setFiltroAberto(false); }}
                    className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors text-left ${
                      filtroId === e.id ? "bg-[#ed7424]/10 text-[#ed7424] font-semibold" : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {filtroId === e.id && <span className="w-1.5 h-1.5 rounded-full bg-[#ed7424] flex-shrink-0" />}
                    <span className={`truncate ${filtroId === e.id ? "" : "pl-3.5"}`}>{e.titulo}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Lista de Eventos com Inscrições */}
      {eventosFiltrados.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-2xl border border-slate-100">
          <Calendar className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-lg font-medium text-slate-900 mb-1">Nenhum evento encontrado</h3>
          <p className="text-slate-500">
            {busca ? "Tente uma busca diferente" : "Crie um evento para começar a receber inscrições"}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {eventosFiltrados.map((evento) => {
            const confirmadas = getStatusCount(evento.inscricoes, "CONFIRMADA");
            const pendentes = getStatusCount(evento.inscricoes, "PENDENTE_PAGAMENTO");
            const canceladas = getStatusCount(evento.inscricoes, "CANCELADA");
            const total = evento._count.inscricoes;
            const isPast = new Date(evento.dataEvento) < new Date();

            return (
              <Link
                key={evento.id}
                href={`/admin/eventos/${evento.id}/inscritos`}
                className={`block bg-white rounded-2xl border border-slate-100 overflow-hidden hover:border-[#ed7424]/50 hover:shadow-lg hover:shadow-slate-200/50 transition-all group ${isPast ? "opacity-70" : ""}`}
              >
                <div className="p-6">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    {/* Info do Evento */}
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-lg font-bold text-slate-900 group-hover:text-[#ed7424] transition-colors">
                          {evento.titulo}
                        </h3>
                        {isPast && (
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-500 text-xs font-medium rounded-full">
                            Realizado
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-4 text-sm text-slate-500">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-4 h-4" />
                          {formatDate(evento.dataEvento)}
                        </span>
                        <span>{evento.cidade}/{evento.estado}</span>
                      </div>
                    </div>

                    {/* Estatísticas */}
                    <div className="flex items-center gap-6">
                      <div className="text-center">
                        <p className="text-2xl font-bold text-slate-900">{total}</p>
                        <p className="text-xs text-slate-500">Total</p>
                      </div>
                      <div className="text-center">
                        <p className="text-2xl font-bold text-emerald-600">{confirmadas}</p>
                        <p className="text-xs text-slate-500">Confirmadas</p>
                      </div>
                      <div className="text-center">
                        <p className="text-2xl font-bold text-yellow-600">{pendentes}</p>
                        <p className="text-xs text-slate-500">Pendentes</p>
                      </div>
                      {canceladas > 0 && (
                        <div className="text-center">
                          <p className="text-2xl font-bold text-red-600">{canceladas}</p>
                          <p className="text-xs text-slate-500">Canceladas</p>
                        </div>
                      )}
                      <div className="pl-4 border-l border-slate-200">
                        <div className="w-10 h-10 bg-slate-100 rounded-xl flex items-center justify-center group-hover:bg-[#ed7424] transition-colors">
                          <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-white transition-colors" />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Barra de progresso */}
                  {total > 0 && (
                    <div className="mt-4 pt-4 border-t border-slate-100">
                      <div className="flex h-2 rounded-full overflow-hidden bg-slate-100">
                        {confirmadas > 0 && (
                          <div
                            className="bg-emerald-500"
                            style={{ width: `${(confirmadas / total) * 100}%` }}
                          />
                        )}
                        {pendentes > 0 && (
                          <div
                            className="bg-yellow-500"
                            style={{ width: `${(pendentes / total) * 100}%` }}
                          />
                        )}
                        {canceladas > 0 && (
                          <div
                            className="bg-red-500"
                            style={{ width: `${(canceladas / total) * 100}%` }}
                          />
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
