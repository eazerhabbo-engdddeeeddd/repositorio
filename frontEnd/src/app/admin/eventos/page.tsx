"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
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
  CheckCircle,
  TrendingUp,
  Filter,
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

const statusLabels: Record<string, { label: string; color: string }> = {
  RASCUNHO: { label: "Rascunho", color: "bg-slate-400" },
  PRE_VENDA: { label: "Pré-Venda", color: "bg-purple-500" },
  INSCRICOES_ABERTAS: { label: "Inscrições Abertas", color: "bg-emerald-500" },
  ULTIMAS_UNIDADES: { label: "Últimas Vagas", color: "bg-orange-500" },
  EM_BREVE: { label: "Em Breve", color: "bg-blue-500" },
  INSCRICOES_ESGOTADAS: { label: "Esgotado", color: "bg-red-500" },
  INSCRICOES_CANCELADAS: { label: "Cancelado", color: "bg-slate-500" },
};

function formatCurrency(valor: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(valor / 100);
}

export default function EventosAdminPage() {
  const router = useRouter();
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [filtroId, setFiltroId] = useState(""); // "" | "RASCUNHO" | eventoId
  const [filtroAberto, setFiltroAberto] = useState(false);
  const filtroRef = useRef<HTMLDivElement>(null);
  const [menuAberto, setMenuAberto] = useState<string | null>(null);
  const [submenuStatus, setSubmenuStatus] = useState<string | null>(null);
  const [modalConfirmar, setModalConfirmar] = useState<string | null>(null);
  const [modalErro, setModalErro] = useState<string | null>(null);
  const [deletando, setDeletando] = useState(false);

  // Faturamento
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
    } catch {
      // silencioso
    }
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
      } else {
        const data = await response.json();
        alert(data.error || "Erro ao criar evento");
      }
    } catch {
      alert("Erro ao criar evento");
    }
  }

  function formatDate(dateString: string) {
    return new Date(dateString).toLocaleDateString("pt-BR", {
      day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC",
    });
  }

  // ─── Stats filtradas ──────────────────────────────────────────────────────

  const statsAtivas = (() => {
    if (!filtroId || filtroId === "RASCUNHO") {
      // Rascunhos não têm faturamento
      if (filtroId === "RASCUNHO") return { quantidade: 0, valor: 0 };
      return totalConfirmadas ?? { quantidade: 0, valor: 0 };
    }
    const fat = faturamentoEventos.find((f) => f.id === filtroId);
    return fat?.confirmadas ?? { quantidade: 0, valor: 0 };
  })();

  // Inscrições confirmadas pelo evento selecionado (do _count já filtrado pelo backend)
  const inscricoesAtivas = (() => {
    if (!filtroId) return eventos.reduce((a, e) => a + e._count.inscricoes, 0);
    if (filtroId === "RASCUNHO") return 0;
    return eventos.find((e) => e.id === filtroId)?._count.inscricoes ?? 0;
  })();

  // ─── Filtro da lista ──────────────────────────────────────────────────────

  const eventosFiltrados = eventos.filter((evento) => {
    const matchSearch = evento.titulo.toLowerCase().includes(searchTerm.toLowerCase());
    if (!matchSearch) return false;
    if (!filtroId) return true;
    if (filtroId === "RASCUNHO") return evento.status === "RASCUNHO";
    return evento.id === filtroId;
  });

  const eventoParaDeletar = eventos.find((e) => e.id === modalConfirmar);

  // Eventos não-rascunho para o select
  const eventosParaFiltro = eventos.filter((e) => e.status !== "RASCUNHO");

  const filtroLabel = (() => {
    if (!filtroId) return "Todos os eventos";
    if (filtroId === "RASCUNHO") return "Rascunhos";
    return eventosParaFiltro.find((e) => e.id === filtroId)?.titulo ?? "Todos os eventos";
  })();

  return (
    <div className="space-y-6">

      {/* Modal de Confirmação de Delete */}
      {modalConfirmar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => !deletando && setModalConfirmar(null)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-6 h-6 text-red-600" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-slate-900">Excluir evento</h3>
                <p className="text-slate-500 mt-1 text-sm">
                  Tem certeza que deseja excluir{" "}
                  <span className="font-semibold text-slate-700">"{eventoParaDeletar?.titulo}"</span>?
                  Esta ação não pode ser desfeita.
                </p>
              </div>
              <button onClick={() => setModalConfirmar(null)} disabled={deletando} className="p-1 text-slate-400 hover:text-slate-600 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex items-center justify-end gap-3 mt-6">
              <button onClick={() => setModalConfirmar(null)} disabled={deletando} className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors disabled:opacity-50">
                Cancelar
              </button>
              <button onClick={confirmarDelete} disabled={deletando} className="px-4 py-2.5 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors disabled:opacity-50 flex items-center gap-2">
                {deletando ? (
                  <><span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />Excluindo...</>
                ) : (
                  <><Trash2 className="w-4 h-4" />Sim, excluir</>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Erro ao Deletar */}
      {modalErro && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setModalErro(null)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-full bg-orange-100 flex items-center justify-center flex-shrink-0">
                <XCircle className="w-6 h-6 text-orange-600" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-slate-900">Não foi possível excluir</h3>
                <p className="text-slate-500 mt-1 text-sm">{modalErro}</p>
              </div>
              <button onClick={() => setModalErro(null)} className="p-1 text-slate-400 hover:text-slate-600 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex justify-end mt-6">
              <button onClick={() => setModalErro(null)} className="px-5 py-2.5 text-sm font-semibold text-white bg-[#ed7424] hover:bg-[#d96a20] rounded-xl transition-colors">
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Eventos</h1>
        <p className="text-slate-500 mt-1">Gerencie os eventos da plataforma</p>
      </div>

      {/* Cards de resumo */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-100">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-emerald-600" />
            </div>
            <span className="text-slate-500 text-sm">Inscrições Confirmadas</span>
          </div>
          <p className="text-3xl font-bold text-emerald-600">
            {totalConfirmadas !== null ? inscricoesAtivas : "—"}
          </p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-100">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-emerald-600" />
            </div>
            <span className="text-slate-500 text-sm">Faturamento</span>
          </div>
          <p className="text-2xl font-bold text-emerald-600">
            {totalConfirmadas !== null ? formatCurrency(statsAtivas.valor) : "—"}
          </p>
          <p className="text-xs text-slate-400 mt-1">
            {totalConfirmadas !== null ? `${statsAtivas.quantidade} transações` : ""}
          </p>
        </div>
      </div>

      {/* Barra de pesquisa + filtro */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar evento..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424]"
          />
        </div>

        <button
          onClick={handleNovoEvento}
          className="flex-shrink-0 inline-flex items-center gap-2 px-4 py-3 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white text-sm font-semibold rounded-xl shadow-lg shadow-orange-500/25 hover:shadow-orange-500/40 transition-all"
        >
          <Plus className="w-4 h-4" />
          Novo Evento
        </button>

        <div ref={filtroRef} className="relative flex-shrink-0">
          <button
            onClick={() => setFiltroAberto((v) => !v)}
            className={`flex items-center gap-2 pl-3 pr-3 py-3 bg-white border rounded-xl text-sm font-medium transition-all min-w-[190px] ${
              filtroAberto
                ? "border-[#ed7424] ring-1 ring-[#ed7424] text-[#ed7424]"
                : filtroId
                ? "border-[#ed7424]/50 text-slate-700"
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
                {[
                  { value: "", label: "Todos os eventos" },
                  { value: "RASCUNHO", label: "Rascunhos" },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => { setFiltroId(opt.value); setFiltroAberto(false); }}
                    className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors text-left ${
                      filtroId === opt.value
                        ? "bg-[#ed7424]/10 text-[#ed7424] font-semibold"
                        : "text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {filtroId === opt.value && <span className="w-1.5 h-1.5 rounded-full bg-[#ed7424] flex-shrink-0" />}
                    <span className={filtroId === opt.value ? "" : "pl-3.5"}>{opt.label}</span>
                  </button>
                ))}

                {eventosParaFiltro.length > 0 && (
                  <div className="mx-2 my-1.5 border-t border-slate-100" />
                )}

                {eventosParaFiltro.map((e) => (
                  <button
                    key={e.id}
                    onClick={() => { setFiltroId(e.id); setFiltroAberto(false); }}
                    className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors text-left ${
                      filtroId === e.id
                        ? "bg-[#ed7424]/10 text-[#ed7424] font-semibold"
                        : "text-slate-700 hover:bg-slate-50"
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

      {/* Lista de eventos */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-8 h-8 border-4 border-slate-200 border-t-[#ed7424] rounded-full animate-spin"></div>
        </div>
      ) : eventosFiltrados.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-2xl border border-slate-100">
          <Calendar className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-lg font-medium text-slate-900 mb-1">Nenhum evento encontrado</h3>
          <p className="text-slate-500 mb-4">
            {searchTerm || filtroId ? "Tente uma busca ou filtro diferente" : "Comece criando seu primeiro evento"}
          </p>
          {!searchTerm && !filtroId && (
            <button
              onClick={handleNovoEvento}
              className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold rounded-xl hover:opacity-90 transition-opacity"
            >
              <Plus className="w-5 h-5" />
              Criar Evento
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-100">
          <table className="w-full">
            <thead className="bg-slate-50 border-b border-slate-100">
              <tr>
                <th className="text-left py-4 px-6 text-sm font-semibold text-slate-600">Evento</th>
                <th className="text-left py-4 px-6 text-sm font-semibold text-slate-600">Data</th>
                <th className="text-left py-4 px-6 text-sm font-semibold text-slate-600">Local</th>
                <th className="text-left py-4 px-6 text-sm font-semibold text-slate-600">Status</th>
                <th className="text-left py-4 px-6 text-sm font-semibold text-slate-600">Inscrições</th>
                <th className="text-right py-4 px-6 text-sm font-semibold text-slate-600">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {eventosFiltrados.map((evento) => (
                <tr
                  key={evento.id}
                  className="hover:bg-slate-50 transition-colors cursor-pointer"
                  onClick={() => router.push(`/admin/eventos/${evento.id}/editar`)}
                >
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-3">
                      <div>
                        <p className="font-semibold text-slate-900">{evento.titulo}</p>
                        <p className="text-sm text-slate-500">{evento._count.categorias} categorias</p>
                      </div>
                      {evento.destaque && (
                        <span className="px-2 py-0.5 bg-yellow-100 text-yellow-700 text-xs font-medium rounded-full">
                          Destaque
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-2 text-slate-600">
                      <Calendar className="w-4 h-4 text-slate-400" />
                      {formatDate(evento.dataEvento)}
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-2 text-slate-600">
                      <MapPin className="w-4 h-4 text-slate-400" />
                      {evento.cidade}/{evento.estado}
                    </div>
                  </td>
                  <td className="py-4 px-6">
                    <span className={`inline-flex px-2.5 py-1 text-xs font-semibold text-white rounded-full ${statusLabels[evento.status]?.color || "bg-slate-500"}`}>
                      {statusLabels[evento.status]?.label || evento.status}
                    </span>
                  </td>
                  <td className="py-4 px-6">
                    <div className="flex items-center gap-2 text-slate-600">
                      <Users className="w-4 h-4 text-slate-400" />
                      {evento._count.inscricoes}
                    </div>
                  </td>
                  <td className="py-4 px-6" onClick={(e) => e.stopPropagation()}>
                    <div className="flex items-center justify-end gap-1 relative">
                      <Link
                        href={`/admin/eventos/${evento.id}/inscritos`}
                        className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                        title="Ver Inscritos"
                      >
                        <UserCheck className="w-4 h-4" />
                      </Link>
                      <Link
                        href={`/eventos/${evento.slug}`}
                        target="_blank"
                        className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                        title="Visualizar"
                      >
                        <Eye className="w-4 h-4" />
                      </Link>
                      <Link
                        href={`/admin/eventos/${evento.id}/editar`}
                        className="p-2 text-slate-400 hover:text-[#ed7424] hover:bg-orange-50 rounded-lg transition-colors"
                        title="Editar"
                      >
                        <Edit className="w-4 h-4" />
                      </Link>
                      <button
                        onClick={() => setMenuAberto(menuAberto === evento.id ? null : evento.id)}
                        className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {menuAberto === evento.id && (
                        <div className="absolute right-0 top-full mt-1 w-48 bg-white border border-slate-200 rounded-xl shadow-lg z-50">
                          <div
                            className="relative"
                            onMouseEnter={() => setSubmenuStatus(evento.id)}
                            onMouseLeave={() => setSubmenuStatus(null)}
                          >
                            <button className="w-full flex items-center justify-between gap-2 px-4 py-2.5 text-slate-700 hover:bg-slate-50 transition-colors rounded-t-xl">
                              <div className="flex items-center gap-2">
                                <RefreshCw className="w-4 h-4" />
                                Mudar Status
                              </div>
                              <ChevronRight className="w-4 h-4" />
                            </button>

                            {submenuStatus === evento.id && (
                              <div className="absolute right-full top-0 mr-1 w-48 bg-white border border-slate-200 rounded-xl shadow-lg z-50">
                                <div className="py-1">
                                  <div className="px-3 py-1.5 text-xs font-semibold text-slate-400 uppercase">Inscrições Abertas</div>
                                  {["PRE_VENDA", "INSCRICOES_ABERTAS", "ULTIMAS_UNIDADES"].map((status) => (
                                    <button
                                      key={status}
                                      onClick={() => handleChangeStatus(evento.id, status)}
                                      className={`w-full flex items-center gap-2 px-4 py-2 text-sm hover:bg-slate-50 transition-colors ${evento.status === status ? "bg-slate-100 font-semibold" : ""}`}
                                    >
                                      <span className={`w-2 h-2 rounded-full ${statusLabels[status]?.color}`}></span>
                                      {statusLabels[status]?.label}
                                    </button>
                                  ))}
                                  <div className="border-t border-slate-100 my-1"></div>
                                  <div className="px-3 py-1.5 text-xs font-semibold text-slate-400 uppercase">Inscrições Fechadas</div>
                                  {["EM_BREVE", "INSCRICOES_ESGOTADAS", "INSCRICOES_CANCELADAS"].map((status) => (
                                    <button
                                      key={status}
                                      onClick={() => handleChangeStatus(evento.id, status)}
                                      className={`w-full flex items-center gap-2 px-4 py-2 text-sm hover:bg-slate-50 transition-colors ${evento.status === status ? "bg-slate-100 font-semibold" : ""}`}
                                    >
                                      <span className={`w-2 h-2 rounded-full ${statusLabels[status]?.color}`}></span>
                                      {statusLabels[status]?.label}
                                    </button>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>

                          <button
                            onClick={() => handleDelete(evento.id)}
                            className="w-full flex items-center gap-2 px-4 py-2.5 text-red-600 hover:bg-red-50 transition-colors rounded-b-xl border-t border-slate-100"
                          >
                            <Trash2 className="w-4 h-4" />
                            Deletar
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
