"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import {
  CheckCircle,
  XCircle,
  RefreshCw,
  Calendar,
  Loader2,
  ChevronRight,
  TrendingDown,
  DownloadCloud,
  Eye,
  FileSpreadsheet,
  Activity,
  DollarSign,
  TrendingUp,
  LayoutGrid
} from "lucide-react";
import { KPIGrid, KPIItem } from "@/components/admin/KPIGrid";
import { FiltersBar } from "@/components/admin/FiltersBar";
import { Drawer } from "@/components/admin/Drawer";

interface VendasResumo {
  valor: number;
  quantidade: number;
}

interface EventoFaturamento {
  id: string;
  titulo: string;
  dataEvento: string;
  cidade: string;
  estado: string;
  confirmadas: VendasResumo;
  naoFinalizadas: VendasResumo;
  reembolsadas: VendasResumo;
}

interface FaturamentoData {
  totais: {
    confirmadas: VendasResumo;
    naoFinalizadas: VendasResumo;
    reembolsadas: VendasResumo;
  };
  eventos: EventoFaturamento[];
}

function formatCurrency(valor: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(valor / 100);
}

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString("pt-BR", {
    day: "2-digit", month: "2-digit", year: "numeric",
  });
}

export default function FaturamentoAdminPage() {
  const [data, setData] = useState<FaturamentoData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busca, setBusca] = useState("");
  const [filtroId, setFiltroId] = useState("");
  const [selectedEvent, setSelectedEvent] = useState<EventoFaturamento | null>(null);

  useEffect(() => {
    fetchFaturamento();
  }, []);

  async function fetchFaturamento() {
    setLoading(true);
    try {
      const response = await apiFetch("/pagamentos/admin/faturamento");
      if (response.ok) {
        const json = await response.json();
        setData(json);
      }
    } catch (error) {
      console.error("Erro ao buscar faturamento:", error);
    } finally {
      setLoading(false);
    }
  }

  const eventosFiltrados = (data?.eventos ?? [])
    .filter((e) => {
      const matchBusca = e.titulo.toLowerCase().includes(busca.toLowerCase());
      const matchFiltro = !filtroId || e.id === filtroId;
      return matchBusca && matchFiltro;
    })
    .sort((a, b) => new Date(b.dataEvento).getTime() - new Date(a.dataEvento).getTime());

  const totaisFiltrados = filtroId && eventosFiltrados[0]
    ? { confirmadas: eventosFiltrados[0].confirmadas, naoFinalizadas: eventosFiltrados[0].naoFinalizadas, reembolsadas: eventosFiltrados[0].reembolsadas }
    : data?.totais;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <Loader2 className="w-8 h-8 animate-spin text-[#ed7424]" />
        <p className="text-slate-500 font-medium animate-pulse">Carregando métricas de caixa...</p>
      </div>
    );
  }

  const totais = totaisFiltrados;
  const tktMedio = (totais?.confirmadas.quantidade || 0) > 0
    ? (totais?.confirmadas.valor || 0) / (totais?.confirmadas.quantidade || 1)
    : 0;

  const kpis: KPIItem[] = [
    { label: "Receita Confirmada", value: formatCurrency(totais?.confirmadas.valor ?? 0), icon: <DollarSign className="w-5 h-5" />, iconBgColor: "bg-emerald-50", iconTextColor: "text-emerald-600", valueColor: "text-emerald-600", subtext: `${totais?.confirmadas.quantidade ?? 0} transações` },
    { label: "Ticket Médio", value: formatCurrency(tktMedio), icon: <TrendingUp className="w-5 h-5" />, iconBgColor: "bg-blue-50", iconTextColor: "text-blue-600", subtext: "Por transação aprovada" },
    { label: "Não Finalizadas", value: formatCurrency(totais?.naoFinalizadas.valor ?? 0), icon: <XCircle className="w-5 h-5" />, iconBgColor: "bg-amber-50", iconTextColor: "text-amber-600", valueColor: "text-amber-600", subtext: `${totais?.naoFinalizadas.quantidade ?? 0} em processo/falha` },
    { label: "Reembolsadas", value: formatCurrency(totais?.reembolsadas.valor ?? 0), icon: <TrendingDown className="w-5 h-5" />, iconBgColor: "bg-purple-50", iconTextColor: "text-purple-600", subtext: `${totais?.reembolsadas.quantidade ?? 0} chargebacks/estornos` }
  ];

  return (
    <div className="space-y-6 relative">
      <div className="absolute inset-0 -z-10 pointer-events-none overflow-hidden opacity-[0.02]">
        <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="admin-grid-fat" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="currentColor" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#admin-grid-fat)" />
        </svg>
      </div>

      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-sm text-slate-500 font-medium mb-1">
          <LayoutGrid className="w-4 h-4" /> ContaPassos <ChevronRight className="w-3.5 h-3.5" /> Faturamento
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={fetchFaturamento}
            className="flex items-center gap-2 px-4 py-2 bg-white text-sm font-semibold text-slate-700 border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors shadow-sm"
          >
            <RefreshCw className="w-4 h-4" /> Atualizar Dashboard
          </button>
          <button className="flex items-center gap-2 px-4 py-2 bg-[#ed7424] text-sm font-semibold text-white rounded-xl hover:bg-[#d8661e] transition-colors shadow-sm shadow-[#ed7424]/20 hidden md:flex">
            <DownloadCloud className="w-4 h-4" /> Relatório DRE
          </button>
        </div>
      </div>
      <div>
        <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Monitor de Receitas</h1>
        <p className="text-sm text-slate-500 mt-1">Métricas financeiras, receita líquida e saúde de pagamentos globais.</p>
      </div>

      <KPIGrid kpis={kpis} />

      <FiltersBar
        busca={busca}
        setBusca={setBusca}
        filtroId={filtroId}
        setFiltroId={setFiltroId}
        opcoesFiltro={(data?.eventos ?? []).map(e => ({ id: e.id, label: e.titulo }))}
        placeholderBusca="Pesquisar por evento..."
        filtroLabelPadrao="Visão Global"
      />

      {/* Tabela de Faturamento */}
      {eventosFiltrados.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 px-4 bg-white rounded-2xl border border-slate-200/60 shadow-sm text-center">
          <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mb-4">
            <DollarSign className="w-8 h-8 text-slate-300" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 mb-1">Caixa Vazio</h3>
          <p className="text-slate-500 max-w-sm mb-6">
            Ainda não há eventos movimentando o caixa no período selecionado ou termo buscado.
          </p>
          {(busca || filtroId) && (
            <button
              onClick={() => { setBusca(""); setFiltroId(""); }}
              className="px-5 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-xl hover:bg-slate-800 transition-colors"
            >
              Resetar Filtros
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200/60 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead>
                <tr className="bg-slate-50/50 border-b border-slate-200/60 text-xs uppercase tracking-widest text-slate-500 font-semibold">
                  <th className="px-6 py-4 font-semibold">Evento Faturado</th>
                  <th className="px-6 py-4 font-semibold text-right">Confirmado</th>
                  <th className="px-6 py-4 font-semibold text-right">Falhas/Pendentes</th>
                  <th className="px-6 py-4 font-semibold text-right">Reembolsos</th>
                  <th className="px-6 py-4 font-semibold text-right">Health/TKT</th>
                  <th className="px-6 py-4 font-semibold text-right">Extrato</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {eventosFiltrados.map((evento) => {
                  const isPast = new Date(evento.dataEvento) < new Date();
                  const totalGeralVolume = evento.confirmadas.valor + evento.naoFinalizadas.valor + evento.reembolsadas.valor;
                  const convertionVol = totalGeralVolume > 0 ? (evento.confirmadas.valor / totalGeralVolume) * 100 : 0;
                  const tktMedLine = evento.confirmadas.quantidade > 0 ? evento.confirmadas.valor / evento.confirmadas.quantidade : 0;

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
                          {isPast && (
                            <>
                              <span className="w-1 h-1 rounded-full bg-slate-300" />
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-200 text-slate-600 uppercase">Apurado</span>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="font-bold text-emerald-600">{formatCurrency(evento.confirmadas.valor)}</div>
                        <div className="text-xs text-slate-400 mt-0.5">{evento.confirmadas.quantidade} Vendas</div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className={`font-bold ${evento.naoFinalizadas.valor > 0 ? "text-amber-600" : "text-slate-400"}`}>
                          {formatCurrency(evento.naoFinalizadas.valor)}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">{evento.naoFinalizadas.quantidade} Trans.</div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className={`font-bold ${evento.reembolsadas.valor > 0 ? "text-purple-600" : "text-slate-400"}`}>
                          {formatCurrency(evento.reembolsadas.valor)}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5">{evento.reembolsadas.quantidade} Estornos</div>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="font-bold text-slate-700 bg-slate-100 inline-block px-3 py-1 rounded-lg border border-slate-200">
                          TKT {formatCurrency(tktMedLine)}
                        </div>
                        {/* Mini Graph Bar */}
                        {totalGeralVolume > 0 && (
                          <div className="w-full h-1.5 bg-slate-100 rounded-full mt-2 overflow-hidden flex justify-end">
                            <div className="bg-emerald-500 h-full" style={{ width: `${convertionVol}%` }} />
                          </div>
                        )}
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex items-center justify-end gap-2" onClick={e => e.stopPropagation()}>
                          <Link
                            href={`/admin/faturamento/${evento.id}`}
                            className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors border border-transparent hover:border-blue-100"
                            title="Visão Geral Detalhada"
                          >
                            <Activity className="w-4 h-4" />
                          </Link>
                          <button
                            onClick={() => setSelectedEvent(evento)}
                            className="p-2 text-slate-400 hover:text-[#ed7424] hover:bg-[#ed7424]/10 rounded-lg transition-colors border border-transparent hover:border-[#ed7424]/20"
                            title="Previa Rápida"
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

      {/* Drawer Faturamento */}
      <Drawer
        isOpen={selectedEvent !== null}
        onClose={() => setSelectedEvent(null)}
        title="Check-up de Faturamento"
      >
        {selectedEvent && (() => {
          const totalGeral = selectedEvent.confirmadas.valor + selectedEvent.naoFinalizadas.valor + selectedEvent.reembolsadas.valor;
          const cxSaudavel = totalGeral > 0 ? ((selectedEvent.confirmadas.valor / totalGeral) * 100).toFixed(1) : "0";

          return (
            <div className="space-y-6">
              <div>
                <h3 className="text-lg font-bold text-slate-900 leading-tight">{selectedEvent.titulo}</h3>
                <p className="text-sm text-slate-500 mt-1">{selectedEvent.cidade}/{selectedEvent.estado} • {formatDate(selectedEvent.dataEvento)}</p>
              </div>

              <div className="grid grid-cols-1 gap-3">
                <div className="p-5 bg-white rounded-xl border border-emerald-200/50 shadow-sm shadow-emerald-100 relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-4 opacity-5"><DollarSign className="w-24 h-24 text-emerald-900" /></div>
                  <p className="text-xs text-emerald-600 font-bold tracking-widest uppercase mb-1 drop-shadow-sm">Receita Líquida TotaL</p>
                  <p className="text-3xl font-extrabold text-emerald-600">{formatCurrency(selectedEvent.confirmadas.valor)}</p>
                  <p className="text-sm font-medium text-slate-500 mt-2">{selectedEvent.confirmadas.quantidade} transações finalizadas com sucesso no gatway.</p>
                </div>

                <div className="grid grid-cols-2 gap-3 mt-1">
                  <div className="p-4 bg-white rounded-xl border border-slate-200">
                    <p className="text-xs text-slate-500 font-medium mb-1">Volume Retido/Falha</p>
                    <p className="text-xl font-bold text-amber-500">{formatCurrency(selectedEvent.naoFinalizadas.valor)}</p>
                    <p className="text-[10px] text-slate-400 mt-1 uppercase font-bold tracking-wider">{selectedEvent.naoFinalizadas.quantidade} PENDÊNCIAS</p>
                  </div>
                  <div className="p-4 bg-white rounded-xl border border-slate-200">
                    <p className="text-xs text-slate-500 font-medium mb-1">Impacto Reembolsos</p>
                    <p className="text-xl font-bold text-purple-600">{formatCurrency(selectedEvent.reembolsadas.valor)}</p>
                    <p className="text-[10px] text-slate-400 mt-1 uppercase font-bold tracking-wider">{selectedEvent.reembolsadas.quantidade} PROCESSADOS</p>
                  </div>
                </div>

                <div className="p-5 bg-slate-900 rounded-xl mt-3 text-white">
                  <p className="text-xs text-slate-400 font-medium mb-1 line-clamp-1">Health Score Transacional</p>
                  <div className="flex items-end gap-3">
                    <p className="text-3xl font-bold text-white">{cxSaudavel}%</p>
                    <p className="text-sm text-slate-400 mb-1">Eficiência de Pagamento</p>
                  </div>
                </div>
              </div>

              <div className="pt-4 space-y-3 border-t border-slate-200/60 mt-4">
                <Link
                  href={`/admin/faturamento/${selectedEvent.id}`}
                  className="w-full py-3 bg-slate-900 text-white font-semibold flex items-center justify-center gap-2 rounded-xl shadow-lg shadow-slate-900/20 hover:bg-slate-800 transition-colors"
                  onClick={() => setSelectedEvent(null)}
                >
                  Abrir Conciliação Detalhada <ChevronRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          );
        })()}
      </Drawer>

    </div>
  );
}
