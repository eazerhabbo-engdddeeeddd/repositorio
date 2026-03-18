"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import Loading from "@/app/loading";
import {
  Plus,
  Search,
  Calendar,
  MapPin,
  Users,
  Eye,
  Edit,
  Trash2,
  MoreVertical,
  UserCheck,
  ChevronRight,
  ChevronDown,
  RefreshCw,
  AlertTriangle,
  XCircle,
  X,
  TrendingUp,
  Filter,
  Ticket,
  Ban,
  Archive,
  Loader2,
  CheckCircle,
  Clock,
  Flame
} from "lucide-react";

interface Evento {
  id: string;
  titulo: string;
  slug: string;
  dataEvento: string;
  cidade: string;
  estado: string;
  status: string;
  destaque: boolean;
  criadoEm: string;
  cardImagemUrl?: string | null;
  _count: {
    inscricoes: number;
    categorias: number;
  };
}

interface FaturamentoEvento {
  id: string;
  titulo: string;
  confirmadas: { valor: number; quantidade: number };
  naoFinalizadas: { valor: number; quantidade: number };
  reembolsadas: { valor: number; quantidade: number };
}

// ----------------------------------------------------------------------
// DESIGN SYSTEM: Status Badges mapeados profissionalmente
// ----------------------------------------------------------------------
const statusBadgeStyles: Record<string, { label: string; twClass: string; twHoverClass: string; icon?: React.ElementType }> = {
  RASCUNHO: { label: "Rascunho", twClass: "bg-slate-100 text-slate-600 ring-1 ring-slate-500/10", twHoverClass: "hover:bg-slate-100", icon: Archive },
  PRE_VENDA: { label: "Pré-Venda", twClass: "bg-purple-50 text-purple-700 ring-1 ring-purple-600/20", twHoverClass: "hover:bg-purple-50", icon: Clock },
  INSCRICOES_ABERTAS: { label: "Abertas", twClass: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20", twHoverClass: "hover:bg-emerald-50", icon: Ticket },
  ULTIMAS_UNIDADES: { label: "Últimas Vagas", twClass: "bg-orange-50 text-orange-700 ring-1 ring-orange-600/20", twHoverClass: "hover:bg-orange-50", icon: Flame },
};

function formatCurrency(valor: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(valor / 100);
}

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString("pt-BR", {
    day: "2-digit", month: "short", year: "numeric", timeZone: "UTC"
  });
}

// ----------------------------------------------------------------------
// PAGE COMPONENT MAIN
// ----------------------------------------------------------------------
export default function EventosAdminPage() {
  const router = useRouter();
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filtroId, setFiltroId] = useState("");
  const [filtroAberto, setFiltroAberto] = useState(false);
  const filtroRef = useRef<HTMLDivElement>(null);
  const [menuAberto, setMenuAberto] = useState<string | null>(null);
  const [submenuStatus, setSubmenuStatus] = useState<string | null>(null);
  const [modalConfirmar, setModalConfirmar] = useState<string | null>(null);
  const [modalErro, setModalErro] = useState<string | null>(null);
  const [deletando, setDeletando] = useState(false);
  const [criandoNovo, setCriandoNovo] = useState(false);

  // Faturamento States
  const [totalConfirmadas, setTotalConfirmadas] = useState<{ valor: number; quantidade: number } | null>(null);
  const [faturamentoEventos, setFaturamentoEventos] = useState<FaturamentoEvento[]>([]);

  useEffect(() => {
    fetchEventos();
    fetchResumo();
  }, []);

  useEffect(() => {
    function handleClickFora(e: MouseEvent) {
      if (filtroRef.current && !filtroRef.current.contains(e.target as Node)) {
        setFiltroAberto(false);
      }
    }
    document.addEventListener("mousedown", handleClickFora);
    return () => document.removeEventListener("mousedown", handleClickFora);
  }, []);

  async function fetchResumo() {
    try {
      const res = await apiFetch("/pagamentos/admin/faturamento");
      if (res.ok) {
        const json = await res.json();
        setTotalConfirmadas(json.totais.confirmadas);
        setFaturamentoEventos(json.eventos ?? []);
      }
    } catch { }
  }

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

  function handleDelete(id: string) {
    setModalConfirmar(id);
    setMenuAberto(null);
  }

  async function confirmarDelete() {
    if (!modalConfirmar) return;
    setDeletando(true);
    try {
      const response = await apiFetch(`/eventos/${modalConfirmar}`, { method: "DELETE" });
      if (response.ok) {
        setEventos(eventos.filter((e) => e.id !== modalConfirmar));
        setModalConfirmar(null);
      } else {
        const data = await response.json();
        setModalConfirmar(null);
        setModalErro(data.error || "Não foi possível excluir o evento.");
      }
    } catch {
      setModalConfirmar(null);
      setModalErro("Erro de conexão ao tentar excluir o evento.");
    } finally {
      setDeletando(false);
    }
  }

  async function handleChangeStatus(id: string, novoStatus: string) {
    try {
      const response = await apiFetch(`/eventos/${id}`, {
        method: "PUT",
        body: JSON.stringify({ status: novoStatus }),
      });
      if (response.ok) {
        setEventos(eventos.map((e) => e.id === id ? { ...e, status: novoStatus } : e));
        setMenuAberto(null);
        setSubmenuStatus(null);
      } else {
        const data = await response.json();
        alert(data.error || "Erro ao atualizar status");
      }
    } catch {
      alert("Erro ao atualizar status");
    }
  }

  async function handleNovoEvento() {
    setCriandoNovo(true);
    try {
      const response = await apiFetch("/eventos", {
        method: "POST",
        body: JSON.stringify({
          titulo: "Novo Evento",
          descricao: "Descrição do evento",
          regulamento: "Regulamento do evento",
          dataEvento: new Date().toISOString(),
          localNome: "Local",
          endereco: "Endereço",
          cidade: "Cidade",
          estado: "DF",
          status: "RASCUNHO",
        }),
      });
      if (response.ok) {
        const data = await response.json();
        router.push(`/admin/eventos/${data.evento.id}/editar`);
        // O estado permanece 'true' intencionalmente durante a transição de rota
      } else {
        const data = await response.json();
        alert(data.error || "Erro ao criar evento");
        setCriandoNovo(false);
      }
    } catch {
      alert("Erro ao criar evento");
      setCriandoNovo(false);
    }
  }

  // Lógica de Filtros e KPIs preservada integralmente
  const statsAtivas = (() => {
    if (!filtroId || filtroId === "RASCUNHO") {
      if (filtroId === "RASCUNHO") return { quantidade: 0, valor: 0 };
      return totalConfirmadas ?? { quantidade: 0, valor: 0 };
    }
    const fat = faturamentoEventos.find((f) => f.id === filtroId);
    return fat?.confirmadas ?? { quantidade: 0, valor: 0 };
  })();

  const inscricoesAtivas = (() => {
    if (!filtroId) return eventos.reduce((a, e) => a + e._count.inscricoes, 0);
    if (filtroId === "RASCUNHO") return 0;
    return eventos.find((e) => e.id === filtroId)?._count.inscricoes ?? 0;
  })();

  const eventosFiltrados = eventos.filter((evento) => {
    const term = searchTerm.toLowerCase();
    const matchSearch = evento.titulo.toLowerCase().includes(term) || evento.cidade.toLowerCase().includes(term);
    if (!matchSearch) return false;
    if (!filtroId) return true;
    if (filtroId === "RASCUNHO") return evento.status === "RASCUNHO";
    return evento.id === filtroId;
  });

  const eventoParaDeletar = eventos.find((e) => e.id === modalConfirmar);
  const eventosParaFiltro = eventos.filter((e) => e.status !== "RASCUNHO");

  const filtroLabel = (() => {
    if (!filtroId) return "Todos os eventos ativos";
    if (filtroId === "RASCUNHO") return "Rascunhos";
    return eventosParaFiltro.find((e) => e.id === filtroId)?.titulo ?? "Filtro Ativo";
  })();

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-12">

      {/* 1. Header & Actions */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Painel de Eventos</h1>
          <p className="text-slate-500 mt-1 text-base">Gerencie competições, status e inscrições da plataforma</p>
        </div>
        <button
          onClick={handleNovoEvento}
          disabled={criandoNovo}
          className="inline-flex cursor-pointer items-center justify-center gap-2 px-5 py-3 bg-slate-900 text-white font-semibold rounded-xl shadow-sm hover:bg-slate-800 transition-all focus:ring-2 focus:ring-slate-900 focus:ring-offset-2 disabled:opacity-70 disabled:cursor-not-allowed"
        >
          {criandoNovo ? <Loader2 className="w-5 h-5 text-slate-300 animate-spin" /> : <Plus className="w-5 h-5 text-slate-300" />}
          {criandoNovo ? "Carregando..." : "Configurar Novo Evento"}
        </button>
      </header>

      {/* 2. Resumo Operacional (KPI Rows) */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-start justify-between mb-4">
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5">Volumetria</p>
              <h3 className="text-3xl font-black text-slate-900 tabular-nums">
                {totalConfirmadas !== null ? inscricoesAtivas : "—"}
              </h3>
            </div>
            <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center">
              <Ticket className="w-6 h-6" />
            </div>
          </div>
          <p className="text-sm text-slate-500 font-medium">
            {filtroId && filtroId !== "RASCUNHO" ? "Inscrições pagas e confirmadas neste evento" : "Total de ingressos confirmados na plataforma"}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-sm flex flex-col justify-between">
          <div className="flex items-start justify-between mb-4">
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1.5">Caixa Confirmado</p>
              <h3 className="text-3xl font-black text-emerald-600 tabular-nums">
                {totalConfirmadas !== null ? formatCurrency(statsAtivas.valor) : "—"}
              </h3>
            </div>
            <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center">
              <TrendingUp className="w-6 h-6" />
            </div>
          </div>
          <p className="text-sm text-slate-500 font-medium">
            {totalConfirmadas !== null ? `Baseado em ${statsAtivas.quantidade} transações pagas` : "Calculando..."}
          </p>
        </div>
      </div>

      {/* 3. Toolbar (Pesquisa e Filtros alinhados) */}
      <div className="flex flex-col sm:flex-row items-center gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text"
            placeholder="Procurar evento por nome ou cidade..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-12 pr-4 py-2.5 bg-slate-50/50 border-none rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 text-sm font-medium transition-shadow"
          />
        </div>

        <div className="w-px h-8 bg-slate-200 hidden sm:block"></div>

        <div ref={filtroRef} className="relative w-full sm:w-auto">
          <button
            onClick={() => setFiltroAberto(!filtroAberto)}
            className={`w-full sm:w-auto flex items-center justify-between gap-3 px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-semibold transition-colors hover:bg-slate-50 ${filtroAberto ? "border-slate-300 ring-4 ring-slate-100" : ""}`}
            style={{ minHeight: '44px' }}
          >
            <div className="flex items-center gap-2">
              <Filter className={`w-4 h-4 ${filtroId ? "text-[#ed7424]" : "text-slate-400"}`} />
              <span className="text-slate-700">{filtroLabel}</span>
            </div>
            <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${filtroAberto ? "rotate-180" : ""}`} />
          </button>

          {filtroAberto && (
            <div className="absolute right-0 top-full mt-2 w-64 bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden py-2 animate-in fade-in zoom-in-95 duration-150">
              <button
                onClick={() => { setFiltroId(""); setFiltroAberto(false); }}
                className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${!filtroId ? "bg-slate-50 font-bold text-[#ed7424]" : "text-slate-700 hover:bg-slate-50 font-medium"}`}
              >
                Todos os eventos ativos
              </button>
              <button
                onClick={() => { setFiltroId("RASCUNHO"); setFiltroAberto(false); }}
                className={`w-full text-left px-4 py-2.5 text-sm transition-colors ${filtroId === "RASCUNHO" ? "bg-slate-50 font-bold text-[#ed7424]" : "text-slate-700 hover:bg-slate-50 font-medium"}`}
              >
                Apenas Rascunhos
              </button>

              {eventosParaFiltro.length > 0 && <div className="mx-4 my-2 border-t border-slate-100" />}

              <div className="max-h-60 overflow-y-auto custom-scrollbar">
                {eventosParaFiltro.map((e) => (
                  <button
                    key={e.id}
                    onClick={() => { setFiltroId(e.id); setFiltroAberto(false); }}
                    className={`w-full flex items-center px-4 py-2.5 text-sm transition-colors truncate ${filtroId === e.id ? "bg-slate-50 font-bold text-[#ed7424]" : "text-slate-700 hover:bg-slate-50 font-medium"}`}
                    title={e.titulo}
                  >
                    <span className="truncate">{e.titulo}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 4. Data Table Dinâmica */}
      {loading ? (
        <Loading />
      ) : eventosFiltrados.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 px-4 bg-white rounded-2xl border border-slate-200 border-dashed text-center">
          <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mb-4">
            <Search className="w-8 h-8 text-slate-400" />
          </div>
          <h3 className="text-xl font-bold text-slate-900 mb-2">Nenhum evento encontrado</h3>
          <p className="text-slate-500 max-w-md">
            {searchTerm || filtroId
              ? `Não encontramos resultados para sua busca${searchTerm ? ` "${searchTerm}"` : ''}. Tente alterar os filtros.`
              : "Parece que você ainda não configurou nenhum evento no sistema."}
          </p>
          {!searchTerm && !filtroId && (
            <button
              onClick={handleNovoEvento}
              className="mt-6 inline-flex items-center gap-2 px-6 py-3 bg-[#ed7424] text-white font-bold rounded-xl hover:bg-[#de5a1a] transition-all shadow-md shadow-[#ed7424]/20"
            >
              <Plus className="w-5 h-5 text-white/80" />
              Criar Primeiro Evento
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-visible">
          <div className="overflow-x-auto sm:overflow-visible" style={{ paddingBottom: menuAberto ? '120px' : '0' }}>
            <table className="w-full text-left whitespace-nowrap">
              <thead className="bg-slate-50/80 border-b border-slate-200">
                <tr>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider rounded-tl-2xl">Identificação do Evento</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Local & Data</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Status Operacional</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">Inscritos</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right rounded-tr-2xl">Ações Rápidas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {eventosFiltrados.map((evento) => (
                  <tr
                    key={evento.id}
                    onClick={() => router.push(`/admin/eventos/${evento.id}`)}
                    className={`hover:bg-orange-50/40 transition-colors group cursor-pointer ${menuAberto === evento.id ? "relative z-10" : "relative z-0"}`}
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 flex-shrink-0">
                          {evento.cardImagemUrl ? (
                            <img src={evento.cardImagemUrl} alt={evento.titulo} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <Ticket className="w-5 h-5 text-slate-400" />
                            </div>
                          )}
                        </div>
                        <div>
                          <p className="font-bold text-slate-900 text-sm group-hover:text-[#ed7424] transition-colors flex items-center">
                            {evento.titulo}
                            {evento.destaque && (
                              <span className="ml-2 px-2 py-0.5 bg-yellow-100 text-yellow-800 text-[10px] font-bold uppercase rounded-md tracking-wider">
                                ★ Destaque
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5 font-medium">{evento._count.categorias} modalidades ativas</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col gap-1 text-sm">
                        <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                          <Calendar className="w-4 h-4 text-slate-400" />
                          {formatDate(evento.dataEvento)}
                        </span>
                        <span className="text-xs text-slate-500 flex items-center gap-1.5 ml-0.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-300" /> {evento.cidade}/{evento.estado}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-full ${statusBadgeStyles[evento.status]?.twClass || "bg-slate-100 text-slate-600 ring-1 ring-slate-200"}`}>
                        {statusBadgeStyles[evento.status]?.label || evento.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex flex-col items-end">
                        <span className="text-slate-900 font-bold tabular-nums text-sm">
                          {evento._count.inscricoes} <span className="text-slate-400 text-xs ml-0.5 font-medium">atletas</span>
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-right border-l border-slate-50" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1.5 relative flex-wrap">
                        <Link
                          href={`/admin/eventos/${evento.id}/inscritos`}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 hover:border-slate-300 text-slate-600 hover:text-slate-900 text-xs font-bold rounded-lg transition-all shadow-sm"
                          title="Gerenciar lista de inscritos"
                        >
                          <Users className="w-3.5 h-3.5" /> Atletas
                        </Link>

                        <div className="w-px h-6 bg-slate-200 mx-1 hidden sm:block"></div>

                        <Link
                          href={`/eventos/${evento.slug}`}
                          target="_blank"
                          className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                          title="Página Pública"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        <Link
                          href={`/admin/eventos/${evento.id}/editar`}
                          className="p-1.5 text-slate-400 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                          title="Editar Setup"
                        >
                          <Edit className="w-4 h-4" />
                        </Link>
                        <button
                          onClick={() => setMenuAberto(menuAberto === evento.id ? null : evento.id)}
                          className={`p-1.5 rounded-md transition-colors focus:outline-none ${menuAberto === evento.id ? "bg-slate-100 text-slate-900" : "text-slate-400 hover:text-slate-900 hover:bg-slate-100"}`}
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>

                        {/* Menu Kebab Flutuante */}
                        {menuAberto === evento.id && (
                          <div className="absolute right-0 top-full mt-2 w-52 bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden text-left">
                            <div className="px-3 py-2 border-b border-slate-100 bg-slate-50/50">
                              <p className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">Status do Evento</p>
                            </div>
                            <div className="py-1">
                              {["PRE_VENDA", "INSCRICOES_ABERTAS", "ULTIMAS_UNIDADES"].map((status) => {
                                const styles = statusBadgeStyles[status];
                                const Icon = styles?.icon || Ticket;
                                const isSelected = evento.status === status;

                                return (
                                  <button
                                    key={status}
                                    onClick={() => handleChangeStatus(evento.id, status)}
                                    className={`w-full text-left px-3 py-2 text-sm transition-colors flex items-center justify-between ${isSelected ? "bg-slate-50" : `hover:bg-slate-50`}`}
                                  >
                                    <div className="flex items-center gap-2.5">
                                      <div className={`w-6 h-6 rounded-lg bg-white shadow-sm border border-slate-100 flex items-center justify-center shrink-0 ${isSelected ? styles.twClass.split(" ")[1] : "text-slate-500"}`}>
                                        <Icon className="w-3.5 h-3.5" />
                                      </div>
                                      <span className={`font-medium ${isSelected ? 'text-slate-900 font-bold' : 'text-slate-600'}`}>
                                        {styles?.label}
                                      </span>
                                    </div>
                                    {isSelected && <div className="w-2 h-2 rounded-full bg-[#ed7424] mr-1" />}
                                  </button>
                                );
                              })}
                            </div>
                            <div className="border-t border-slate-100 p-1">
                              <button
                                onClick={() => handleDelete(evento.id)}
                                className="w-full flex items-center gap-2 px-3 py-2 text-red-600 hover:bg-red-50 rounded-lg text-sm font-bold transition-colors"
                              >
                                <Trash2 className="w-4 h-4" /> Deletar Evento
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* --- Modais --- */}
      {modalConfirmar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => !deletando && setModalConfirmar(null)} />
          <div className="relative bg-white rounded-2xl shadow-xl border border-slate-200 w-full max-w-sm p-6 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="absolute top-0 left-0 w-full h-1 bg-red-500"></div>
            <div className="flex flex-col items-center text-center gap-3 pt-2">
              <div className="w-14 h-14 rounded-full bg-red-50 ring-4 ring-red-50/50 flex items-center justify-center mb-1">
                <AlertTriangle className="w-7 h-7 text-red-500" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-slate-900">Confirma a exclusão?</h3>
                <p className="text-slate-500 mt-2 text-sm leading-relaxed">
                  Você está prestes a deletar o evento <br /><span className="font-bold text-slate-700">"{eventoParaDeletar?.titulo}"</span>.<br />Esta ação não pode ser revertida.
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-2 mt-8">
              <button
                onClick={confirmarDelete}
                disabled={deletando}
                className="w-full px-4 py-3 text-sm font-bold text-white bg-red-500 hover:bg-red-600 rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center gap-2 shadow-sm"
              >
                {deletando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                {deletando ? "Excluindo..." : "Sim, deletar para sempre"}
              </button>
              <button
                onClick={() => setModalConfirmar(null)}
                disabled={deletando}
                className="w-full px-4 py-3 text-sm font-bold text-slate-600 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition-colors disabled:opacity-50"
              >
                Cancelar operação
              </button>
            </div>
          </div>
        </div>
      )}

      {modalErro && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setModalErro(null)} />
          <div className="relative bg-white rounded-2xl shadow-xl w-full max-w-sm p-6 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-orange-50 rounded-full flex items-center justify-center">
                <XCircle className="w-5 h-5 text-orange-500" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">Ação Negada</h3>
            </div>
            <p className="text-slate-600 text-sm mb-6 leading-relaxed">{modalErro}</p>
            <button onClick={() => setModalErro(null)} className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl text-sm transition-colors shadow-sm">
              Entendido
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
