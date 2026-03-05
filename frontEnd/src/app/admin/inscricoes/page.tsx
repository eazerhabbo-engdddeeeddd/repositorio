"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import {
  Users,
  CheckCircle,
  XCircle,
  Calendar,
  Loader2,
  ChevronRight,
  DownloadCloud,
  Eye,
  FileSpreadsheet,
  BarChart,
  LayoutGrid
} from "lucide-react";
import { KPIGrid, KPIItem } from "@/components/admin/KPIGrid";
import { FiltersBar } from "@/components/admin/FiltersBar";
import { Drawer } from "@/components/admin/Drawer";

interface EventoResumo {
  id: string;
  titulo: string;
  dataEvento: string;
  cidade: string;
  estado: string;
  status: string;
  _count: { inscricoes: number };
  inscricoes: { status: string }[];
}

export default function InscricoesAdminPage() {
  const [eventos, setEventos] = useState<EventoResumo[]>([]);
  const [loading, setLoading] = useState(true);
  const [busca, setBusca] = useState("");
  const [filtroId, setFiltroId] = useState("");
  const [selectedEvent, setSelectedEvent] = useState<EventoResumo | null>(null);

  useEffect(() => {
    fetchEventos();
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
      day: "2-digit", month: "2-digit", year: "numeric",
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

  // Aggregate stats via filter
  const totalInscricoes = eventosFiltrados.reduce((acc, e) => acc + e._count.inscricoes, 0);
  const totalConfirmadas = eventosFiltrados.reduce((acc, e) => acc + getStatusCount(e.inscricoes, "CONFIRMADA"), 0);
  const totalCanceladas = eventosFiltrados.reduce((acc, e) =>
    acc + getStatusCount(e.inscricoes, "CANCELADA") + getStatusCount(e.inscricoes, "EXPIRADA") + getStatusCount(e.inscricoes, "REEMBOLSADA"), 0);

  const conversionRate = totalInscricoes ? Math.round((totalConfirmadas / totalInscricoes) * 100) : 0;

  const kpis: KPIItem[] = [
    { label: "Total de Leads", value: totalInscricoes, icon: <Users className="w-5 h-5" />, iconBgColor: "bg-blue-50", iconTextColor: "text-blue-600" },
    { label: "Visitas Convertidas", value: totalConfirmadas, icon: <CheckCircle className="w-5 h-5" />, iconBgColor: "bg-emerald-50", iconTextColor: "text-emerald-600", valueColor: "text-emerald-600" },
    { label: "Canceladas/Falhas", value: totalCanceladas, icon: <XCircle className="w-5 h-5" />, iconBgColor: "bg-red-50", iconTextColor: "text-red-600", valueColor: "text-red-600" },
    { label: "Taxa de Conversão", value: `${conversionRate}%`, icon: <BarChart className="w-5 h-5" />, iconBgColor: "bg-indigo-50", iconTextColor: "text-indigo-600", subtext: "Confirmadas vs Total" }
  ];

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <Loader2 className="w-8 h-8 animate-spin text-[#ed7424]" />
        <p className="text-slate-500 font-medium animate-pulse">Carregando métricas...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 relative">
      <div className="absolute inset-0 -z-10 pointer-events-none overflow-hidden opacity-[0.02]">
        <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="admin-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="currentColor" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#admin-grid)" />
        </svg>
      </div>

      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-sm text-slate-500 font-medium mb-1">
          <LayoutGrid className="w-4 h-4" /> ContaPassos <ChevronRight className="w-3.5 h-3.5" /> Inscrições
        </div>
        <div className="flex items-center gap-3">
          <button className="flex items-center gap-2 px-4 py-2 bg-white text-sm font-semibold text-slate-700 border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors shadow-sm">
            <DownloadCloud className="w-4 h-4" /> Download Resumo
          </button>
        </div>
      </div>
      <div>
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Monitor de Inscrições</h1>
        <p className="text-sm text-slate-500 mt-1">Visão geral, métricas de conversão e check-outs em tempo real.</p>
      </div>

      <KPIGrid kpis={kpis} />

      <FiltersBar
        busca={busca}
        setBusca={setBusca}
        filtroId={filtroId}
        setFiltroId={setFiltroId}
        opcoesFiltro={eventos.map(e => ({ id: e.id, label: e.titulo }))}
      />

      {/* Rich Table Container */}
      {eventosFiltrados.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 px-4 bg-white rounded-2xl border border-slate-200/60 shadow-sm text-center">
          <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mb-4">
            <Calendar className="w-8 h-8 text-slate-300" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 mb-1">Nada encontrado por aqui</h3>
          <p className="text-slate-500 max-w-sm mb-6">
            Não há eventos ou inscrições respondendo aos filtros atuais. Tente mudar o evento ou busque por outro termo.
          </p>
          {(busca || filtroId) && (
            <button
              onClick={() => { setBusca(""); setFiltroId(""); }}
              className="px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-xl hover:bg-slate-800 transition-colors"
            >
              Limpar Filtros
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/60 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[800px]">
              <thead>
                <tr className="bg-slate-50/50 border-b border-slate-200/60 text-xs uppercase tracking-widest text-slate-500 font-semibold">
                  <th className="px-6 py-4 font-semibold">Evento & Data</th>
                  <th className="px-6 py-4 font-semibold text-center">Total</th>
                  <th className="px-6 py-4 font-semibold text-center">Confirmadas</th>
                  <th className="px-6 py-4 font-semibold text-center">Falhas</th>
                  <th className="px-6 py-4 font-semibold text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {eventosFiltrados.map((evento) => {
                  const confirmadas = getStatusCount(evento.inscricoes, "CONFIRMADA");
                  const canceladas = getStatusCount(evento.inscricoes, "CANCELADA") + getStatusCount(evento.inscricoes, "EXPIRADA") + getStatusCount(evento.inscricoes, "REEMBOLSADA");
                  const total = evento._count.inscricoes;
                  const isPast = new Date(evento.dataEvento) < new Date();

                  return (
                    <tr
                      key={evento.id}
                      className={`group hover:bg-slate-50/80 transition-colors cursor-pointer ${isPast ? "opacity-75 bg-slate-50/30" : ""}`}
                      onClick={() => setSelectedEvent(evento)}
                    >
                      <td className="px-6 py-4">
                        <div className="font-bold text-slate-900 mb-1 group-hover:text-[#ed7424] transition-colors">{evento.titulo}</div>
                        <div className="flex items-center gap-3 text-xs text-slate-500">
                          <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> {formatDate(evento.dataEvento)}</span>
                          <span className="w-1 h-1 rounded-full bg-slate-300" />
                          <span>{evento.cidade}/{evento.estado}</span>
                          {isPast && <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-200 text-slate-600 uppercase">Realizado</span>}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-slate-100 font-bold text-slate-700">
                          {total}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <div className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 font-bold">
                          {confirmadas}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <div className={`inline-flex items-center justify-center w-10 h-10 rounded-xl font-bold ${canceladas > 0 ? "bg-red-50 text-red-600" : "text-slate-400"}`}>
                          {canceladas}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2" onClick={e => e.stopPropagation()}>
                          {/* Ações Rápidas Evitando o clique da linha */}
                          <Link
                            href={`/admin/eventos/${evento.id}/inscritos`}
                            className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors border border-transparent hover:border-blue-100"
                            title="Tabela de Participantes"
                          >
                            <Users className="w-4 h-4" />
                          </Link>
                          <button className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors border border-transparent hover:border-emerald-100" title="Exportar CSV">
                            <FileSpreadsheet className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setSelectedEvent(evento)}
                            className="p-2 text-slate-400 hover:text-[#ed7424] hover:bg-[#ed7424]/10 rounded-lg transition-colors border border-transparent hover:border-[#ed7424]/20"
                            title="Detalhes Rápidos"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Drawer de Detalhes - Componente Reutilizável Acionado pela Row */}
      <Drawer
        isOpen={selectedEvent !== null}
        onClose={() => setSelectedEvent(null)}
        title="Detalhes Rápidos"
      >
        {selectedEvent && (
          <div className="space-y-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900 leading-tight">{selectedEvent.titulo}</h3>
              <p className="text-sm text-slate-500 mt-1">{selectedEvent.cidade}/{selectedEvent.estado} • {formatDate(selectedEvent.dataEvento)}</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-4 bg-white rounded-xl border border-slate-200">
                <p className="text-xs text-slate-500 font-medium mb-1">Confirmadas</p>
                <p className="text-2xl font-bold text-emerald-600">{getStatusCount(selectedEvent.inscricoes, "CONFIRMADA")}</p>
              </div>
              <div className="p-4 bg-white rounded-xl border border-slate-200">
                <p className="text-xs text-slate-500 font-medium mb-1">Desistências</p>
                <p className="text-2xl font-bold text-red-500">{
                  getStatusCount(selectedEvent.inscricoes, "CANCELADA") + getStatusCount(selectedEvent.inscricoes, "EXPIRADA") + getStatusCount(selectedEvent.inscricoes, "REEMBOLSADA")
                }</p>
              </div>
              <div className="col-span-2 p-4 bg-white rounded-xl border border-slate-200 flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-500 font-medium mb-1">Total de Captação</p>
                  <p className="text-xl font-bold text-slate-900">{selectedEvent._count.inscricoes} <span className="text-sm font-medium text-slate-400">leads em check-out</span></p>
                </div>
                <Users className="w-8 h-8 text-slate-200" />
              </div>
            </div>

            <div className="pt-4 space-y-3">
              <Link
                href={`/admin/eventos/${selectedEvent.id}/inscritos`}
                className="w-full py-3 bg-slate-900 text-white font-semibold flex items-center justify-center gap-2 rounded-xl shadow-lg shadow-slate-900/20 hover:bg-slate-800 transition-colors"
                onClick={() => setSelectedEvent(null)}
              >
                Ver Tabela Completa <ChevronRight className="w-4 h-4" />
              </Link>
              <button className="w-full py-3 bg-white border border-slate-200 text-slate-700 font-semibold flex items-center justify-center gap-2 rounded-xl hover:bg-slate-50 transition-colors">
                <FileSpreadsheet className="w-4 h-4" /> Extrair CSV Imediato
              </button>
            </div>
          </div>
        )}
      </Drawer>

    </div>
  );
}
