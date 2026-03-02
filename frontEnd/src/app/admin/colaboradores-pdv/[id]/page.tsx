"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft, User, MapPin, CalendarDays, Mail,
  Plus, X, Loader2, Trash2, AlertTriangle, FileText,
} from "lucide-react";
import { apiFetch } from "@/lib/api";

// ─── Tipos ───────────────────────────────────────────────────────────────────

interface EventoResumo {
  id: string;
  titulo: string;
  dataEvento: string;
  cidade: string;
  estado: string;
  status: string;
}

interface Vinculo {
  id: string;
  eventoId: string;
  criadoEm: string;
  evento: EventoResumo;
}

interface UsuarioInfo {
  id: string;
  nome: string;
  cpf: string;
  email: string;
  cidade?: string;
  estado?: string;
  avatar?: string | null;
}

interface Colaborador {
  id: string;
  criadoEm: string;
  usuario: UsuarioInfo;
  eventos: Vinculo[];
  _count: { inscricoes: number };
}

interface EventoAdmin {
  id: string;
  titulo: string;
  dataEvento: string;
  cidade: string;
  estado: string;
  status: string;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function mascaraCpf(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 11);
  return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
}

function formatarData(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR", { timeZone: "UTC", day: "2-digit", month: "short", year: "numeric" });
}

const STATUS_EVENTO: Record<string, { label: string; cls: string }> = {
  INSCRICOES_ABERTAS: { label: "Abertas", cls: "bg-emerald-100 text-emerald-700" },
  ULTIMAS_UNIDADES:   { label: "Últimas Vagas", cls: "bg-orange-100 text-orange-700" },
  PRE_VENDA:          { label: "Pré-Venda", cls: "bg-purple-100 text-purple-700" },
  INSCRICOES_ESGOTADAS: { label: "Esgotado", cls: "bg-red-100 text-red-700" },
  REALIZADO:          { label: "Realizado", cls: "bg-slate-100 text-slate-600" },
  PUBLICADO:          { label: "Publicado", cls: "bg-blue-100 text-blue-700" },
};

// ─── Componente Principal ─────────────────────────────────────────────────────

export default function ColaboradorDetalhe() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [colaborador, setColaborador] = useState<Colaborador | null>(null);
  const [inscricoesPorEvento, setInscricoesPorEvento] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  // Modal vincular evento
  const [showAddEvento, setShowAddEvento] = useState(false);
  const [eventos, setEventos] = useState<EventoAdmin[]>([]);
  const [loadingEventos, setLoadingEventos] = useState(false);
  const [selectedEventoId, setSelectedEventoId] = useState("");
  const [vinculando, setVinculando] = useState(false);

  // Modal remover colaborador
  const [showRemover, setShowRemover] = useState(false);
  const [removendo, setRemovendo] = useState(false);

  // Desvincular evento
  const [desvinculando, setDesvinculando] = useState<string | null>(null);

  // ─── Fetch ─────────────────────────────────────────────────────────────────

  async function fetchColaborador() {
    try {
      const res = await apiFetch(`/colaboradores-pdv/${id}`);
      if (res.ok) {
        const data = await res.json();
        setColaborador(data.colaborador);
        setInscricoesPorEvento(data.inscricoesPorEvento ?? {});
      } else if (res.status === 404) {
        router.push("/admin/colaboradores-pdv");
      }
    } catch {
      // silencia
    } finally {
      setLoading(false);
    }
  }

  async function fetchEventos() {
    setLoadingEventos(true);
    try {
      const res = await apiFetch("/eventos/admin/todos");
      if (res.ok) {
        const data = await res.json();
        setEventos(data.eventos ?? []);
      }
    } catch {
      // silencia
    } finally {
      setLoadingEventos(false);
    }
  }

  useEffect(() => {
    fetchColaborador();
  }, [id]);

  // ─── Ações ─────────────────────────────────────────────────────────────────

  async function vincularEvento() {
    if (!selectedEventoId) return;
    setVinculando(true);
    try {
      const res = await apiFetch(`/colaboradores-pdv/${id}/eventos`, {
        method: "POST",
        body: JSON.stringify({ eventoId: selectedEventoId }),
      });
      if (res.ok) {
        setShowAddEvento(false);
        setSelectedEventoId("");
        await fetchColaborador();
      }
    } catch {
      // silencia
    } finally {
      setVinculando(false);
    }
  }

  async function desvincularEvento(eventoId: string) {
    setDesvinculando(eventoId);
    try {
      await apiFetch(`/colaboradores-pdv/${id}/eventos/${eventoId}`, { method: "DELETE" });
      await fetchColaborador();
    } catch {
      // silencia
    } finally {
      setDesvinculando(null);
    }
  }

  async function removerColaborador() {
    setRemovendo(true);
    try {
      const res = await apiFetch(`/colaboradores-pdv/${id}`, { method: "DELETE" });
      if (res.ok) {
        router.push("/admin/colaboradores-pdv");
      }
    } catch {
      // silencia
    } finally {
      setRemovendo(false);
    }
  }

  // ─── Eventos disponíveis para vincular (sem duplicar) ────────────────────
  const eventosVinculadosIds = new Set(colaborador?.eventos.map((v) => v.eventoId) ?? []);
  const eventosDisponiveis = eventos.filter((e) => !eventosVinculadosIds.has(e.id));

  // ─── Render ────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-[#ed7424]" />
      </div>
    );
  }

  if (!colaborador) return null;

  const { usuario } = colaborador;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link
          href="/admin/colaboradores-pdv"
          className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Colaborador PDV</h2>
          <p className="text-slate-500 text-sm">Gerencie eventos autorizados e acompanhe inscrições</p>
        </div>
      </div>

      {/* Layout principal: perfil + eventos lado a lado */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">

        {/* ─── Coluna esquerda: perfil ─────────────────────────────────────── */}
        <div className="lg:col-span-1 space-y-4">
          {/* Card do colaborador */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
            <div className="flex flex-col items-center text-center gap-4">
              {usuario.avatar ? (
                <img src={usuario.avatar} alt="" className="w-20 h-20 rounded-2xl object-cover" />
              ) : (
                <div className="w-20 h-20 bg-gradient-to-br from-[#ed7424] to-[#de5a1a] rounded-2xl flex items-center justify-center shadow-lg shadow-orange-500/20">
                  <span className="text-white font-bold text-3xl">{usuario.nome.charAt(0).toUpperCase()}</span>
                </div>
              )}
              <div className="w-full">
                <h3 className="text-lg font-bold text-slate-900 mb-3">{usuario.nome}</h3>
                <div className="space-y-2 text-sm text-slate-500 text-left">
                  <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 rounded-xl">
                    <User className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="truncate">{mascaraCpf(usuario.cpf)}</span>
                  </div>
                  <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 rounded-xl">
                    <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="truncate">{usuario.email}</span>
                  </div>
                  {usuario.cidade && (
                    <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 rounded-xl">
                      <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>{usuario.cidade} - {usuario.estado}</span>
                    </div>
                  )}
                  <div className="flex items-center gap-2 px-3 py-2 bg-slate-50 rounded-xl">
                    <CalendarDays className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>Desde {formatarData(colaborador.criadoEm)}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Estatísticas */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 text-center">
              <p className="text-3xl font-bold text-[#ed7424]">{colaborador.eventos.length}</p>
              <p className="text-xs text-slate-400 mt-1">Eventos</p>
            </div>
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 text-center">
              <p className="text-3xl font-bold text-slate-900">{colaborador._count.inscricoes}</p>
              <p className="text-xs text-slate-400 mt-1">Inscrições</p>
            </div>
          </div>

          {/* Ação de remover */}
          <button
            onClick={() => setShowRemover(true)}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 text-red-500 bg-red-50 hover:bg-red-100 rounded-xl text-sm font-medium transition-colors border border-red-100"
          >
            <Trash2 className="w-4 h-4" />
            Remover Colaborador
          </button>
        </div>

        {/* ─── Coluna direita: eventos autorizados ─────────────────────────── */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
          <div className="flex items-center justify-between mb-5">
            <h4 className="text-base font-bold text-slate-900">Eventos Autorizados</h4>
            <button
              onClick={() => { setShowAddEvento(true); fetchEventos(); }}
              className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white text-sm font-semibold rounded-xl hover:opacity-90 transition-opacity"
            >
              <Plus className="w-4 h-4" />
              Vincular Evento
            </button>
          </div>

          {colaborador.eventos.length === 0 ? (
            <div className="text-center py-16 text-slate-400">
              <FileText className="w-12 h-12 mx-auto mb-3 text-slate-200" />
              <p className="text-sm">Nenhum evento vinculado ainda.</p>
              <p className="text-xs text-slate-300 mt-1">Clique em "Vincular Evento" para começar.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {colaborador.eventos.map((v) => {
                const statusInfo = STATUS_EVENTO[v.evento.status];
                const numInscricoes = inscricoesPorEvento[v.eventoId] ?? 0;
                return (
                  <div key={v.id} className="flex items-center gap-3 p-3 bg-slate-50 rounded-xl hover:bg-slate-100 transition-colors">
                    <Link
                      href={`/admin/colaboradores-pdv/${id}/eventos/${v.eventoId}`}
                      className="flex flex-1 items-center gap-3 min-w-0"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <p className="font-semibold text-slate-900 text-sm truncate">{v.evento.titulo}</p>
                          {statusInfo && (
                            <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusInfo.cls}`}>
                              {statusInfo.label}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-400">
                          {formatarData(v.evento.dataEvento)} · {v.evento.cidade} - {v.evento.estado}
                        </p>
                      </div>
                      <div className="text-center flex-shrink-0 px-4 py-2 bg-white rounded-xl border border-slate-100">
                        <p className="text-xl font-bold text-slate-900">{numInscricoes}</p>
                        <p className="text-xs text-slate-400">inscrições</p>
                      </div>
                    </Link>
                    <button
                      onClick={() => desvincularEvento(v.eventoId)}
                      disabled={desvinculando === v.eventoId}
                      className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50"
                      title="Desvincular evento"
                    >
                      {desvinculando === v.eventoId ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <X className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ─── Modal Vincular Evento ─────────────────────────────────────────────── */}
      {showAddEvento && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => !vinculando && setShowAddEvento(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-bold text-slate-900">Vincular Evento</h3>
              <button onClick={() => setShowAddEvento(false)} disabled={vinculando} className="p-1 text-slate-400 hover:text-slate-600 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            {loadingEventos ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-[#ed7424]" />
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Selecione o evento</label>
                  <select
                    value={selectedEventoId}
                    onChange={(e) => setSelectedEventoId(e.target.value)}
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424] bg-white"
                  >
                    <option value="">Escolha um evento...</option>
                    {eventosDisponiveis.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.titulo} — {formatarData(e.dataEvento)}
                      </option>
                    ))}
                  </select>
                  {eventosDisponiveis.length === 0 && (
                    <p className="text-xs text-slate-400 mt-2">Todos os eventos disponíveis já estão vinculados.</p>
                  )}
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-3 mt-6">
              <button
                onClick={() => setShowAddEvento(false)}
                disabled={vinculando}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                onClick={vincularEvento}
                disabled={!selectedEventoId || vinculando}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-[#ed7424] to-[#de5a1a] rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                {vinculando ? <><Loader2 className="w-4 h-4 animate-spin" />Vinculando...</> : <>
                  <Plus className="w-4 h-4" />
                  Vincular
                </>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Modal Remover Colaborador ─────────────────────────────────────────── */}
      {showRemover && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => !removendo && setShowRemover(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-red-100 rounded-xl flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-5 h-5 text-red-500" />
              </div>
              <h3 className="text-lg font-bold text-slate-900">Remover Colaborador</h3>
            </div>
            <p className="text-sm text-slate-500 mb-6">
              Tem certeza que deseja remover <strong>{usuario.nome}</strong> como colaborador PDV?
              As inscrições já realizadas serão mantidas.
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                onClick={() => setShowRemover(false)}
                disabled={removendo}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                onClick={removerColaborador}
                disabled={removendo}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-red-500 hover:bg-red-600 rounded-xl transition-colors disabled:opacity-50"
              >
                {removendo ? <><Loader2 className="w-4 h-4 animate-spin" />Removendo...</> : <>
                  <Trash2 className="w-4 h-4" />
                  Confirmar Remoção
                </>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
