"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft, User, MapPin, Building2, CalendarDays,
  Plus, X, Loader2, Trash2, AlertTriangle, Pencil,
  Hash, Package,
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
  remessa: number;
  criadoEm: string;
  evento: EventoResumo;
}

interface Colaborador {
  id: string;
  nome: string;
  cpfCnpj: string;
  endereco: string;
  cep: string;
  cidade: string;
  estado: string;
  criadoEm: string;
  eventos: Vinculo[];
}

interface EventoAdmin {
  id: string;
  titulo: string;
  dataEvento: string;
  cidade: string;
  estado: string;
  status: string;
}

const FORM_VAZIO = { nome: "", cpfCnpj: "", endereco: "", cep: "", cidade: "", estado: "" };
const ADD_EVENTO_VAZIO = { eventoId: "", remessa: 0 };

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatarData(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR", {
    day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC",
  });
}

function mascaraCpfCnpj(valor: string) {
  const d = valor.replace(/\D/g, "");
  if (d.length <= 11) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
}

const STATUS_LABEL: Record<string, { label: string; color: string }> = {
  PRE_VENDA:            { label: "Pré-venda",      color: "bg-blue-100 text-blue-700" },
  INSCRICOES_ABERTAS:   { label: "Abertas",         color: "bg-green-100 text-green-700" },
  ULTIMAS_UNIDADES:     { label: "Últimas vagas",   color: "bg-yellow-100 text-yellow-700" },
  INSCRICOES_ESGOTADAS: { label: "Esgotado",        color: "bg-red-100 text-red-700" },
  EM_BREVE:             { label: "Em breve",        color: "bg-purple-100 text-purple-700" },
  RASCUNHO:             { label: "Rascunho",        color: "bg-slate-100 text-slate-600" },
};

// ─── Componente ──────────────────────────────────────────────────────────────

export default function ColaboradorDetalhePage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [colaborador, setColaborador] = useState<Colaborador | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // Modal Editar
  const [showEditModal, setShowEditModal] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [form, setForm] = useState(FORM_VAZIO);
  const [buscandoCep, setBuscandoCep] = useState(false);

  // Modal Deletar
  const [showDeletarModal, setShowDeletarModal] = useState(false);
  const [deletando, setDeletando] = useState(false);

  // Modal Adicionar Evento
  const [showAddEventoModal, setShowAddEventoModal] = useState(false);
  const [eventosAdmin, setEventosAdmin] = useState<EventoAdmin[]>([]);
  const [addEventoForm, setAddEventoForm] = useState(ADD_EVENTO_VAZIO);
  const [adicionandoEvento, setAdicionandoEvento] = useState(false);

  // Remover vínculo
  const [removendoVinculo, setRemovendoVinculo] = useState<string | null>(null);

  // ─── Fetch ───────────────────────────────────────────────────────────────

  async function fetchColaborador() {
    try {
      const res = await apiFetch(`/colaboradores-pdv/${id}`);
      if (res.status === 404) { setNotFound(true); return; }
      if (res.ok) {
        const data = await res.json();
        setColaborador(data.colaborador);
      }
    } catch {
      // silencia
    } finally {
      setLoading(false);
    }
  }

  async function fetchEventosAdmin() {
    try {
      const res = await apiFetch("/eventos/admin/todos");
      if (res.ok) {
        const data = await res.json();
        setEventosAdmin(data.eventos);
      }
    } catch {
      // silencia
    }
  }

  useEffect(() => {
    fetchColaborador();
  }, [id]);

  // ─── CEP auto-fill ───────────────────────────────────────────────────────

  async function buscarCep(cep: string) {
    const c = cep.replace(/\D/g, "");
    if (c.length !== 8) return;
    setBuscandoCep(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${c}/json/`);
      const data = await res.json();
      if (!data.erro) {
        setForm((f) => ({
          ...f,
          endereco: data.logradouro ? `${data.logradouro}, ${data.bairro}` : f.endereco,
          cidade: data.localidade || f.cidade,
          estado: data.uf || f.estado,
        }));
      }
    } catch {
      // silencia
    } finally {
      setBuscandoCep(false);
    }
  }

  // ─── Editar ──────────────────────────────────────────────────────────────

  function abrirEditar() {
    if (!colaborador) return;
    setForm({
      nome:     colaborador.nome,
      cpfCnpj:  colaborador.cpfCnpj,
      endereco: colaborador.endereco,
      cep:      colaborador.cep,
      cidade:   colaborador.cidade,
      estado:   colaborador.estado,
    });
    setShowEditModal(true);
  }

  async function salvarEdicao() {
    setSalvando(true);
    try {
      const res = await apiFetch(`/colaboradores-pdv/${id}`, {
        method: "PUT",
        body: JSON.stringify(form),
      });
      if (res.ok) {
        const data = await res.json();
        setColaborador(data.colaborador);
        setShowEditModal(false);
      }
    } catch {
      // silencia
    } finally {
      setSalvando(false);
    }
  }

  // ─── Deletar ─────────────────────────────────────────────────────────────

  async function confirmarDeletar() {
    setDeletando(true);
    try {
      const res = await apiFetch(`/colaboradores-pdv/${id}`, { method: "DELETE" });
      if (res.ok) {
        router.push("/admin/colaboradores-pdv");
      }
    } catch {
      // silencia
    } finally {
      setDeletando(false);
    }
  }

  // ─── Eventos ─────────────────────────────────────────────────────────────

  async function abrirAddEvento() {
    await fetchEventosAdmin();
    setAddEventoForm(ADD_EVENTO_VAZIO);
    setShowAddEventoModal(true);
  }

  async function adicionarEvento() {
    if (!addEventoForm.eventoId) return;
    setAdicionandoEvento(true);
    try {
      const res = await apiFetch(`/colaboradores-pdv/${id}/eventos`, {
        method: "POST",
        body: JSON.stringify({ eventoId: addEventoForm.eventoId, remessa: addEventoForm.remessa }),
      });
      if (res.ok) {
        setShowAddEventoModal(false);
        await fetchColaborador();
      }
    } catch {
      // silencia
    } finally {
      setAdicionandoEvento(false);
    }
  }

  async function removerVinculo(eventoId: string) {
    setRemovendoVinculo(eventoId);
    try {
      const res = await apiFetch(`/colaboradores-pdv/${id}/eventos/${eventoId}`, { method: "DELETE" });
      if (res.ok) {
        await fetchColaborador();
      }
    } catch {
      // silencia
    } finally {
      setRemovendoVinculo(null);
    }
  }

  const eventosDisponiveis = eventosAdmin.filter(
    (e) => !colaborador?.eventos.some((v) => v.eventoId === e.id)
  );

  const totalRemessa = colaborador?.eventos.reduce((acc, v) => acc + v.remessa, 0) ?? 0;

  // ─── Render ──────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <Loader2 className="w-8 h-8 animate-spin text-[#ed7424]" />
      </div>
    );
  }

  if (notFound || !colaborador) {
    return (
      <div className="flex flex-col items-center justify-center py-32 text-center">
        <p className="text-lg font-semibold text-slate-800 mb-2">Colaborador não encontrado</p>
        <Link href="/admin/colaboradores-pdv" className="text-sm text-[#ed7424] hover:underline">
          Voltar para a lista
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Breadcrumb */}
      <Link
        href="/admin/colaboradores-pdv"
        className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-700 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        Colaboradores PDV
      </Link>

      {/* Hero header */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="h-2 bg-gradient-to-r from-[#ed7424] to-[#de5a1a]" />
        <div className="p-6 flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="w-16 h-16 bg-gradient-to-br from-[#ed7424] to-[#de5a1a] rounded-2xl flex items-center justify-center shadow-lg shadow-orange-500/20 flex-shrink-0">
            <User className="w-8 h-8 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-2xl font-bold text-slate-900 truncate">{colaborador.nome}</h2>
            <p className="text-slate-500 mt-0.5 flex items-center gap-1.5">
              <Hash className="w-3.5 h-3.5" />
              {mascaraCpfCnpj(colaborador.cpfCnpj)}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            <button
              onClick={abrirEditar}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
            >
              <Pencil className="w-4 h-4" />
              Editar
            </button>
            <button
              onClick={() => setShowDeletarModal(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 rounded-xl transition-colors"
            >
              <Trash2 className="w-4 h-4" />
              Excluir
            </button>
          </div>
        </div>
      </div>

      {/* Grid: info lateral + eventos */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Coluna esquerda */}
        <div className="space-y-4">
          {/* Localização */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
            <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-4">Localização</h3>
            <div className="space-y-3">
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-orange-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <MapPin className="w-4 h-4 text-[#ed7424]" />
                </div>
                <div>
                  <p className="text-xs text-slate-400 mb-0.5">Endereço</p>
                  <p className="text-sm text-slate-700 font-medium">{colaborador.endereco}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-orange-50 flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Building2 className="w-4 h-4 text-[#ed7424]" />
                </div>
                <div>
                  <p className="text-xs text-slate-400 mb-0.5">Cidade / Estado</p>
                  <p className="text-sm text-slate-700 font-medium">{colaborador.cidade} - {colaborador.estado}</p>
                  <p className="text-xs text-slate-400 mt-0.5">CEP {colaborador.cep}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Estatísticas */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-5">
            <h3 className="text-sm font-bold text-slate-500 uppercase tracking-wider mb-4">Resumo</h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-blue-100 flex items-center justify-center">
                    <CalendarDays className="w-3.5 h-3.5 text-blue-600" />
                  </div>
                  <span className="text-sm text-slate-600">Eventos</span>
                </div>
                <span className="text-lg font-bold text-slate-900">{colaborador.eventos.length}</span>
              </div>
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-orange-100 flex items-center justify-center">
                    <Package className="w-3.5 h-3.5 text-[#ed7424]" />
                  </div>
                  <span className="text-sm text-slate-600">Total remessa</span>
                </div>
                <span className="text-lg font-bold text-[#ed7424]">{totalRemessa}</span>
              </div>
            </div>
          </div>

          {/* Cadastrado em */}
          <p className="text-xs text-slate-400 text-center px-2">
            Cadastrado em {formatarData(colaborador.criadoEm)}
          </p>
        </div>

        {/* Coluna direita — Eventos */}
        <div className="lg:col-span-2">
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm h-full">
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <div>
                <h3 className="text-base font-bold text-slate-900">Eventos Vinculados</h3>
                <p className="text-sm text-slate-400 mt-0.5">
                  {colaborador.eventos.length === 0
                    ? "Nenhum evento associado ainda"
                    : `${colaborador.eventos.length} evento${colaborador.eventos.length !== 1 ? "s" : ""} associado${colaborador.eventos.length !== 1 ? "s" : ""}`}
                </p>
              </div>
              <button
                onClick={abrirAddEvento}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-[#ed7424] to-[#de5a1a] rounded-xl hover:opacity-90 transition-opacity shadow-lg shadow-orange-500/20"
              >
                <Plus className="w-4 h-4" />
                Adicionar Evento
              </button>
            </div>

            <div className="p-6">
              {colaborador.eventos.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center">
                  <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mb-4">
                    <CalendarDays className="w-7 h-7 text-slate-400" />
                  </div>
                  <p className="text-sm font-semibold text-slate-700 mb-1">Nenhum evento vinculado</p>
                  <p className="text-xs text-slate-400 max-w-xs">
                    Clique em "Adicionar Evento" para associar um evento e definir a remessa de inscrições deste PDV.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {colaborador.eventos.map((v) => {
                    const status = STATUS_LABEL[v.evento.status] ?? { label: v.evento.status, color: "bg-slate-100 text-slate-600" };
                    return (
                      <div
                        key={v.id}
                        className="flex items-center gap-4 p-4 border border-slate-100 rounded-xl hover:border-slate-200 hover:bg-slate-50/50 transition-colors group"
                      >
                        <div className="w-10 h-10 bg-orange-50 rounded-xl flex items-center justify-center flex-shrink-0">
                          <CalendarDays className="w-5 h-5 text-[#ed7424]" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-semibold text-slate-900 truncate">{v.evento.titulo}</p>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${status.color}`}>
                              {status.label}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {formatarData(v.evento.dataEvento)} &bull; {v.evento.cidade}/{v.evento.estado}
                          </p>
                        </div>
                        <div className="text-right flex-shrink-0 mr-2">
                          <p className="text-[10px] font-medium text-slate-400 uppercase tracking-wide">Remessa</p>
                          <p className="text-xl font-bold text-[#ed7424] leading-tight">{v.remessa}</p>
                        </div>
                        <button
                          onClick={() => removerVinculo(v.eventoId)}
                          disabled={removendoVinculo === v.eventoId}
                          className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50 opacity-0 group-hover:opacity-100"
                          title="Remover vínculo"
                        >
                          {removendoVinculo === v.eventoId
                            ? <Loader2 className="w-4 h-4 animate-spin" />
                            : <X className="w-4 h-4" />
                          }
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* ─── Modal Editar ────────────────────────────────────────────────────── */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => !salvando && setShowEditModal(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-slate-900">Editar Colaborador</h3>
              <button onClick={() => setShowEditModal(false)} disabled={salvando} className="p-1 text-slate-400 hover:text-slate-600 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Nome do Colaborador / Local *</label>
                <input
                  type="text"
                  value={form.nome}
                  onChange={(e) => setForm((f) => ({ ...f, nome: e.target.value }))}
                  placeholder="Ex: João Silva — Mercado Central"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">CPF / CNPJ *</label>
                <input
                  type="text"
                  value={form.cpfCnpj}
                  onChange={(e) => setForm((f) => ({ ...f, cpfCnpj: e.target.value.replace(/\D/g, "").slice(0, 14) }))}
                  placeholder="000.000.000-00 ou 00.000.000/0000-00"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">CEP *</label>
                <div className="relative">
                  <input
                    type="text"
                    value={form.cep}
                    onChange={(e) => setForm((f) => ({ ...f, cep: e.target.value.replace(/\D/g, "").slice(0, 8) }))}
                    onBlur={(e) => buscarCep(e.target.value)}
                    placeholder="00000-000"
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424] pr-10"
                  />
                  {buscandoCep && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-[#ed7424]" />}
                </div>
                <p className="text-xs text-slate-400 mt-1">Endereço, cidade e estado serão preenchidos automaticamente.</p>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Endereço *</label>
                <input
                  type="text"
                  value={form.endereco}
                  onChange={(e) => setForm((f) => ({ ...f, endereco: e.target.value }))}
                  placeholder="Rua, número, bairro"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Cidade *</label>
                  <input
                    type="text"
                    value={form.cidade}
                    onChange={(e) => setForm((f) => ({ ...f, cidade: e.target.value }))}
                    placeholder="Brasília"
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">Estado *</label>
                  <input
                    type="text"
                    value={form.estado}
                    onChange={(e) => setForm((f) => ({ ...f, estado: e.target.value.toUpperCase().slice(0, 2) }))}
                    placeholder="DF"
                    maxLength={2}
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424]"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 mt-6">
              <button
                onClick={() => setShowEditModal(false)}
                disabled={salvando}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                onClick={salvarEdicao}
                disabled={salvando || !form.nome || !form.cpfCnpj || !form.endereco || !form.cep || !form.cidade || !form.estado}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-[#ed7424] to-[#de5a1a] rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                {salvando ? <><Loader2 className="w-4 h-4 animate-spin" />Salvando...</> : "Salvar alterações"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Modal Adicionar Evento ───────────────────────────────────────────── */}
      {showAddEventoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => !adicionandoEvento && setShowAddEventoModal(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between mb-5">
              <h3 className="text-lg font-bold text-slate-900">Adicionar Evento</h3>
              <button onClick={() => setShowAddEventoModal(false)} disabled={adicionandoEvento} className="p-1 text-slate-400 hover:text-slate-600 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">Evento *</label>
                {eventosDisponiveis.length === 0 ? (
                  <p className="text-sm text-slate-500 py-3 text-center bg-slate-50 rounded-xl">
                    Todos os eventos já estão vinculados.
                  </p>
                ) : (
                  <select
                    value={addEventoForm.eventoId}
                    onChange={(e) => setAddEventoForm((f) => ({ ...f, eventoId: e.target.value }))}
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424] bg-white"
                    style={{ color: "#0f172a" }}
                  >
                    <option value="" className="text-slate-900">Selecione um evento...</option>
                    {eventosDisponiveis.map((e) => (
                      <option key={e.id} value={e.id} className="text-slate-900" style={{ color: "#000" }}>
                        {e.titulo} — {e.cidade}/{e.estado}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Remessa de inscrições
                  <span className="text-slate-400 font-normal ml-1">(quantidade reservada para este PDV)</span>
                </label>
                <input
                  type="number"
                  min={0}
                  value={addEventoForm.remessa}
                  onChange={(e) => setAddEventoForm((f) => ({ ...f, remessa: parseInt(e.target.value) || 0 }))}
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 mt-6">
              <button
                onClick={() => setShowAddEventoModal(false)}
                disabled={adicionandoEvento}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                onClick={adicionarEvento}
                disabled={adicionandoEvento || !addEventoForm.eventoId}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-[#ed7424] to-[#de5a1a] rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                {adicionandoEvento ? <><Loader2 className="w-4 h-4 animate-spin" />Adicionando...</> : "Confirmar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Modal Confirmar Exclusão ─────────────────────────────────────────── */}
      {showDeletarModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => !deletando && setShowDeletarModal(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 rounded-full bg-red-100 flex items-center justify-center flex-shrink-0">
                <AlertTriangle className="w-6 h-6 text-red-600" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-slate-900">Excluir colaborador</h3>
                <p className="text-slate-500 mt-1 text-sm">
                  Tem certeza que deseja excluir <span className="font-semibold text-slate-700">"{colaborador.nome}"</span>?
                  Todos os vínculos com eventos serão removidos. Esta ação não pode ser desfeita.
                </p>
              </div>
              <button onClick={() => setShowDeletarModal(false)} disabled={deletando} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex items-center justify-end gap-3 mt-6">
              <button
                onClick={() => setShowDeletarModal(false)}
                disabled={deletando}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                onClick={confirmarDeletar}
                disabled={deletando}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-red-600 hover:bg-red-700 rounded-xl transition-colors disabled:opacity-50"
              >
                {deletando ? <><Loader2 className="w-4 h-4 animate-spin" />Excluindo...</> : <><Trash2 className="w-4 h-4" />Excluir</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
