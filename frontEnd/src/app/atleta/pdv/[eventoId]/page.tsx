"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft, Plus, X, Loader2, CheckCircle, AlertCircle,
  Clock, CalendarDays, MapPin, ShoppingCart, UserPlus, ChevronDown,
} from "lucide-react";
import { apiFetch } from "@/lib/api";

// ─── Tipos ───────────────────────────────────────────────────────────────────

interface Categoria {
  id: string;
  nome: string;
  distancia: string;
  genero: string;
}

interface TamanhoItem {
  id: string;
  nome: string;
  ordem: number;
}

interface ItemKit {
  id: string;
  nome: string;
  descricao: string | null;
  temTamanhos: boolean;
  preco: number | null;
  tamanhos: TamanhoItem[];
}

interface Kit {
  id: string;
  nome: string;
  itens: ItemKit[];
}

interface Evento {
  id: string;
  titulo: string;
  dataEvento: string;
  cidade: string;
  estado: string;
  categorias: Categoria[];
  possuiKit: boolean;
  tamanhosDisponiveis: string[];
  kits: Kit[];
}

interface Inscricao {
  id: string;
  numero: number | null;
  nomeAtleta: string;
  cpf: string;
  email: string;
  sexo: string;
  tamanhoKit: string | null;
  status: string;
  criadoEm: string;
  categoria: { id: string; nome: string; distancia: string; genero: string };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function mascaraCpf(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 11);
  return d
    .replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4")
    .replace(/(\d{3})(\d{3})(\d{3})/, "$1.$2.$3")
    .replace(/(\d{3})(\d{3})/, "$1.$2")
    .replace(/(\d{3})/, "$1");
}

function mascaraTel(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length === 11) return d.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3");
  return d.replace(/(\d{2})(\d{4})(\d{0,4})/, "($1) $2-$3");
}

const STATUS_CONFIG: Record<string, { label: string; cls: string; icon: React.ElementType }> = {
  CONFIRMADA:         { label: "Confirmada", cls: "bg-emerald-100 text-emerald-700", icon: CheckCircle },
  CANCELADA:          { label: "Cancelada",  cls: "bg-red-100 text-red-700",         icon: AlertCircle },
  EXPIRADA:           { label: "Expirada",   cls: "bg-slate-100 text-slate-500",     icon: Clock },
  RESERVADA:          { label: "Reservada",  cls: "bg-yellow-100 text-yellow-700",   icon: Clock },
  PENDENTE_PAGAMENTO: { label: "Pendente",   cls: "bg-orange-100 text-orange-700",   icon: Clock },
};

const UFS = [
  "AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG",
  "PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO",
];

const FORM_VAZIO = {
  categoriaId: "", nomeAtleta: "", cpf: "", email: "", telefone: "",
  dataNascimento: "", sexo: "", cidade: "", estado: "",
};

// ─── Componente Principal ─────────────────────────────────────────────────────

export default function AtletaPdvEventoPage() {
  const params = useParams();
  const eventoId = params.eventoId as string;

  const [evento, setEvento] = useState<Evento | null>(null);
  const [inscricoes, setInscricoes] = useState<Inscricao[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal nova inscrição
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(FORM_VAZIO);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Kit
  const [kitSelecionadoId, setKitSelecionadoId] = useState("");
  const [kitSelecoes, setKitSelecoes] = useState<Record<string, string>>({});
  const [extrasSelecao, setExtrasSelecao] = useState<Record<string, boolean>>({});
  const [kitAberto, setKitAberto] = useState(false);
  const kitRef = useRef<HTMLDivElement>(null);

  // Categoria dropdown
  const [categoriaCriarAberta, setCategoriaCriarAberta] = useState(false);
  const categoriaCriarRef = useRef<HTMLDivElement>(null);

  // ─── Click outside ──────────────────────────────────────────────────────────

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (categoriaCriarRef.current && !categoriaCriarRef.current.contains(e.target as Node)) {
        setCategoriaCriarAberta(false);
      }
      if (kitRef.current && !kitRef.current.contains(e.target as Node)) {
        setKitAberto(false);
      }
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // ─── Fetch ─────────────────────────────────────────────────────────────────

  async function fetchDados() {
    try {
      const res = await apiFetch(`/colaboradores-pdv/me/eventos/${eventoId}/inscricoes`);
      if (res.ok) {
        const data = await res.json();
        setEvento(data.evento);
        setInscricoes(data.inscricoes);
      }
    } catch {
      // silencia
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchDados();
  }, [eventoId]);

  // ─── Criar Inscrição ────────────────────────────────────────────────────────

  function abrirModal() {
    setForm(FORM_VAZIO);
    setKitSelecionadoId("");
    setKitSelecoes({});
    setExtrasSelecao({});
    setKitAberto(false);
    setCategoriaCriarAberta(false);
    setErro(null);
    setShowModal(true);
  }

  function fecharModal() {
    setShowModal(false);
    setKitSelecionadoId("");
    setKitSelecoes({});
    setExtrasSelecao({});
  }

  async function salvarInscricao() {
    if (!form.categoriaId || !form.nomeAtleta || !form.cpf || !form.email ||
        !form.telefone || !form.dataNascimento || !form.sexo || !form.cidade || !form.estado) {
      setErro("Preencha todos os campos obrigatórios.");
      return;
    }

    setSalvando(true);
    setErro(null);

    try {
      // Montar extras do kit selecionado
      const extras: { itemId: string; tamanho?: string }[] = [];
      if (kitSelecionadoId && evento?.kits) {
        const kitSel = evento.kits.find((k) => k.id === kitSelecionadoId);
        if (kitSel) {
          for (const item of kitSel.itens) {
            const checked = extrasSelecao[item.id] !== undefined ? extrasSelecao[item.id] : item.preco === null;
            if (checked) {
              extras.push({ itemId: item.id, tamanho: kitSelecoes[item.id] || undefined });
            }
          }
        }
      }

      const res = await apiFetch("/inscricoes/colaborador-create", {
        method: "POST",
        body: JSON.stringify({
          eventoId,
          categoriaId: form.categoriaId,
          nomeAtleta: form.nomeAtleta,
          cpf: form.cpf.replace(/\D/g, ""),
          email: form.email,
          telefone: form.telefone.replace(/\D/g, ""),
          dataNascimento: form.dataNascimento,
          sexo: form.sexo,
          cidade: form.cidade,
          estado: form.estado,
          extras: extras.length > 0 ? extras : [],
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        const msg =
          data.code === "CPF_DUPLICADO" ? "CPF já cadastrado com outro e-mail." :
          data.code === "INSCRICAO_DUPLICADA" ? "Atleta já inscrito nesta categoria." :
          data.error ?? "Erro ao criar inscrição.";
        setErro(msg);
        return;
      }

      fecharModal();
      alert(`Inscrição criada! Número de peito: #${data.inscricao.numero}`);
      await fetchDados();
    } catch {
      setErro("Erro de conexão. Tente novamente.");
    } finally {
      setSalvando(false);
    }
  }

  const categoriasVisiveis = evento?.categorias ?? [];
  const kitsEvento = evento?.kits ?? [];

  // ─── Render ────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-[#ed7424]" />
      </div>
    );
  }

  if (!evento) {
    return (
      <div className="text-center py-20 text-slate-400">
        <p>Evento não encontrado ou acesso não autorizado.</p>
        <Link href="/atleta/pdv" className="text-[#ed7424] underline mt-2 block">
          Voltar
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start gap-4">
        <Link
          href="/atleta/pdv"
          className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors mt-0.5"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="flex-1">
          <h2 className="text-xl font-bold text-slate-900 line-clamp-2">{evento.titulo}</h2>
          <div className="flex flex-wrap gap-3 mt-1 text-sm text-slate-400">
            <span className="flex items-center gap-1.5">
              <CalendarDays className="w-3.5 h-3.5" />
              {new Date(evento.dataEvento).toLocaleDateString("pt-BR", { timeZone: "UTC", day: "2-digit", month: "long", year: "numeric" })}
            </span>
            <span className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" />
              {evento.cidade} - {evento.estado}
            </span>
          </div>
        </div>
        <button
          onClick={abrirModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white text-sm font-semibold rounded-xl hover:opacity-90 transition-opacity shadow-lg shadow-orange-500/25 flex-shrink-0"
        >
          <Plus className="w-4 h-4" />
          Nova Inscrição
        </button>
      </div>

      {/* Lista de inscrições */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        {inscricoes.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <ShoppingCart className="w-12 h-12 text-slate-200 mb-3" />
            <p className="text-slate-500 font-medium">Nenhuma inscrição ainda</p>
            <p className="text-slate-400 text-sm mt-1">Clique em &quot;Nova Inscrição&quot; para começar.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="text-left py-3.5 px-4 text-xs font-semibold text-slate-500 uppercase tracking-wide">#</th>
                  <th className="text-left py-3.5 px-4 text-xs font-semibold text-slate-500 uppercase tracking-wide">Atleta</th>
                  <th className="text-left py-3.5 px-4 text-xs font-semibold text-slate-500 uppercase tracking-wide">Categoria</th>
                  <th className="text-left py-3.5 px-4 text-xs font-semibold text-slate-500 uppercase tracking-wide">Status</th>
                  <th className="text-left py-3.5 px-4 text-xs font-semibold text-slate-500 uppercase tracking-wide">Data</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {inscricoes.map((ins) => {
                  const cfg = STATUS_CONFIG[ins.status] ?? { label: ins.status, cls: "bg-slate-100 text-slate-600", icon: Clock };
                  const Icon = cfg.icon;
                  return (
                    <tr key={ins.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-3.5 px-4 font-mono text-sm text-slate-500">{ins.numero ?? "—"}</td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-slate-900 text-sm">{ins.nomeAtleta}</p>
                        <p className="text-xs text-slate-400">{ins.email}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-sm text-slate-900">{ins.categoria.nome}</p>
                        <p className="text-xs text-slate-400">{ins.categoria.distancia}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-full ${cfg.cls}`}>
                          <Icon className="w-3 h-3" />
                          {cfg.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-400">
                        {new Date(ins.criadoEm).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ─── Modal Nova Inscrição ─────────────────────────────────────────────── */}
      {showModal && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => !salvando && fecharModal()}
        >
          <div
            className="bg-white rounded-2xl border border-slate-100 w-full max-w-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header sticky */}
            <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <UserPlus className="w-5 h-5 text-[#ed7424]" />
                <h2 className="text-xl font-bold text-slate-900">Criar Inscrição Manual</h2>
              </div>
              <button
                onClick={fecharModal}
                disabled={salvando}
                className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {erro && (
                <div className="flex items-center gap-3 px-4 py-3 bg-red-50 text-red-700 rounded-xl border border-red-100 text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {erro}
                </div>
              )}

              {/* Categoria */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Categoria</label>
                <div ref={categoriaCriarRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setCategoriaCriarAberta((v) => !v)}
                    className={`w-full flex items-center gap-2 px-4 py-2.5 bg-white border rounded-xl text-sm font-medium transition-all ${
                      categoriaCriarAberta
                        ? "border-[#ed7424] ring-1 ring-[#ed7424] text-[#ed7424]"
                        : form.categoriaId
                        ? "border-[#ed7424]/50 text-slate-700"
                        : "border-slate-200 text-slate-700 hover:border-slate-300"
                    }`}
                  >
                    <span className="flex-1 text-left truncate">
                      {form.categoriaId
                        ? categoriasVisiveis.find((c) => c.id === form.categoriaId)?.nome ?? "Selecione uma categoria"
                        : "Selecione uma categoria"}
                    </span>
                    <ChevronDown className={`w-4 h-4 flex-shrink-0 text-slate-400 transition-transform ${categoriaCriarAberta ? "rotate-180" : ""}`} />
                  </button>
                  {categoriaCriarAberta && (
                    <div className="absolute left-0 top-full mt-2 w-full bg-white border border-slate-200 rounded-2xl shadow-xl shadow-slate-200/60 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                      <div className="p-1.5">
                        {categoriasVisiveis.map((cat, idx) => (
                          <div key={cat.id}>
                            {idx > 0 && <div className="mx-3 border-t border-slate-100" />}
                            <button
                              type="button"
                              onClick={() => { setForm((f) => ({ ...f, categoriaId: cat.id })); setCategoriaCriarAberta(false); }}
                              className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors text-left ${
                                form.categoriaId === cat.id
                                  ? "bg-[#ed7424]/10 text-[#ed7424] font-semibold"
                                  : "text-slate-700 hover:bg-slate-50"
                              }`}
                            >
                              {form.categoriaId === cat.id && (
                                <span className="w-1.5 h-1.5 rounded-full bg-[#ed7424] flex-shrink-0" />
                              )}
                              <span className={form.categoriaId === cat.id ? "" : "pl-3.5"}>{cat.nome}</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Kit */}
              {kitsEvento.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Kit <span className="text-slate-400 font-normal text-xs">(opcional)</span>
                  </label>
                  <div ref={kitRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setKitAberto((v) => !v)}
                      className={`w-full flex items-center gap-2 px-4 py-2.5 bg-white border rounded-xl text-sm font-medium transition-all ${
                        kitAberto
                          ? "border-[#ed7424] ring-1 ring-[#ed7424] text-[#ed7424]"
                          : kitSelecionadoId
                          ? "border-[#ed7424]/50 text-slate-700"
                          : "border-slate-200 text-slate-700 hover:border-slate-300"
                      }`}
                    >
                      <span className="flex-1 text-left truncate">
                        {kitSelecionadoId
                          ? kitsEvento.find((k) => k.id === kitSelecionadoId)?.nome
                          : "Selecione um kit (opcional)"}
                      </span>
                      <ChevronDown className={`w-4 h-4 flex-shrink-0 text-slate-400 transition-transform ${kitAberto ? "rotate-180" : ""}`} />
                    </button>
                    {kitAberto && (
                      <div className="absolute left-0 top-full mt-2 w-full bg-white border border-slate-200 rounded-2xl shadow-xl shadow-slate-200/60 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                        <div className="p-1.5">
                          <button
                            type="button"
                            onClick={() => { setKitSelecionadoId(""); setKitSelecoes({}); setExtrasSelecao({}); setKitAberto(false); }}
                            className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors text-left ${
                              !kitSelecionadoId ? "bg-[#ed7424]/10 text-[#ed7424] font-semibold" : "text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            {!kitSelecionadoId
                              ? <span className="w-1.5 h-1.5 rounded-full bg-[#ed7424] flex-shrink-0" />
                              : <span className="w-1.5 h-1.5 flex-shrink-0" />}
                            <span className="pl-2">Nenhum kit</span>
                          </button>
                          {kitsEvento.map((kit) => (
                            <div key={kit.id}>
                              <div className="mx-3 border-t border-slate-100" />
                              <button
                                type="button"
                                onClick={() => { setKitSelecionadoId(kit.id); setKitSelecoes({}); setExtrasSelecao({}); setKitAberto(false); }}
                                className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors text-left ${
                                  kitSelecionadoId === kit.id ? "bg-[#ed7424]/10 text-[#ed7424] font-semibold" : "text-slate-700 hover:bg-slate-50"
                                }`}
                              >
                                {kitSelecionadoId === kit.id
                                  ? <span className="w-1.5 h-1.5 rounded-full bg-[#ed7424] flex-shrink-0" />
                                  : <span className="w-1.5 h-1.5 flex-shrink-0" />}
                                <span className="pl-2">{kit.nome}</span>
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Itens do kit selecionado */}
                  {kitSelecionadoId && (() => {
                    const kit = kitsEvento.find((k) => k.id === kitSelecionadoId)!;
                    const isChecked = (item: ItemKit) =>
                      extrasSelecao[item.id] !== undefined ? extrasSelecao[item.id] : item.preco === null;
                    return (
                      <div className="mt-2 rounded-xl border border-slate-200 overflow-hidden">
                        {kit.itens.map((item, idx) => {
                          const checked = isChecked(item);
                          return (
                            <div
                              key={item.id}
                              className={`px-4 py-3 transition-colors ${
                                checked ? "bg-white" : "bg-slate-50"
                              } ${idx > 0 ? "border-t border-slate-100" : ""}`}
                            >
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => setExtrasSelecao((s) => ({ ...s, [item.id]: !checked }))}
                                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                                      checked ? "bg-[#ed7424]" : "bg-slate-300"
                                    }`}
                                  >
                                    <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                                      checked ? "translate-x-4" : "translate-x-0.5"
                                    }`} />
                                  </button>
                                  <span className={`text-sm font-medium truncate transition-colors ${
                                    checked ? "text-slate-800" : "text-slate-400"
                                  }`}>{item.nome}</span>
                                </div>
                                {item.preco === null
                                  ? <span className="text-xs px-2 py-0.5 bg-slate-100 text-slate-400 rounded-full shrink-0">incluído</span>
                                  : <span className="text-xs px-2 py-0.5 bg-emerald-50 text-emerald-600 rounded-full font-medium shrink-0">Gratuito</span>
                                }
                              </div>
                              {checked && item.temTamanhos && (
                                <div className="flex flex-wrap gap-1.5 mt-2.5 ml-11">
                                  {item.tamanhos.map((t) => (
                                    <button
                                      key={t.id}
                                      type="button"
                                      onClick={() => setKitSelecoes((s) => ({ ...s, [item.id]: t.nome }))}
                                      className={`h-8 min-w-[2rem] px-2 rounded-lg text-xs font-semibold border transition-all ${
                                        kitSelecoes[item.id] === t.nome
                                          ? "border-[#ed7424] bg-[#ed7424]/10 text-[#ed7424]"
                                          : "border-slate-200 text-slate-500 hover:border-slate-300 bg-white"
                                      }`}
                                    >{t.nome}</button>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Nome + CPF */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Nome completo</label>
                  <input
                    type="text"
                    value={form.nomeAtleta}
                    onChange={(e) => setForm((f) => ({ ...f, nomeAtleta: e.target.value }))}
                    placeholder="Nome do atleta"
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">CPF</label>
                  <input
                    type="text"
                    value={form.cpf}
                    onChange={(e) => setForm((f) => ({ ...f, cpf: mascaraCpf(e.target.value) }))}
                    placeholder="000.000.000-00"
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>
              </div>

              {/* Email + Telefone */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">E-mail</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    placeholder="atleta@email.com"
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Telefone</label>
                  <input
                    type="text"
                    value={form.telefone}
                    onChange={(e) => setForm((f) => ({ ...f, telefone: mascaraTel(e.target.value) }))}
                    placeholder="(00) 00000-0000"
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>
              </div>

              {/* Data nascimento + Sexo */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Data de nascimento</label>
                  <input
                    type="date"
                    value={form.dataNascimento}
                    onChange={(e) => setForm((f) => ({ ...f, dataNascimento: e.target.value }))}
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Sexo</label>
                  <select
                    value={form.sexo}
                    onChange={(e) => setForm((f) => ({ ...f, sexo: e.target.value }))}
                    className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424]"
                  >
                    <option value="">Selecione</option>
                    <option value="M">Masculino</option>
                    <option value="F">Feminino</option>
                  </select>
                </div>
              </div>

              {/* Cidade + Estado */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Cidade</label>
                  <input
                    type="text"
                    value={form.cidade}
                    onChange={(e) => setForm((f) => ({ ...f, cidade: e.target.value }))}
                    placeholder="Cidade"
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Estado</label>
                  <select
                    value={form.estado}
                    onChange={(e) => setForm((f) => ({ ...f, estado: e.target.value }))}
                    className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424]"
                  >
                    <option value="">Selecione</option>
                    {UFS.map((uf) => (
                      <option key={uf} value={uf}>{uf}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Aviso */}
              <div className="flex items-start gap-3 px-4 py-3 bg-amber-50 rounded-xl border border-amber-100 text-sm text-amber-800">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                <span>A inscrição será criada com status <strong>Confirmada</strong> e valor <strong>R$ 0,00</strong>. O número do peito será gerado automaticamente.</span>
              </div>

              {/* Botões */}
              <div className="flex gap-3 pt-2 border-t border-slate-100">
                <button
                  onClick={fecharModal}
                  disabled={salvando}
                  className="flex-1 px-4 py-3 bg-slate-100 text-slate-700 font-semibold rounded-xl hover:bg-slate-200 transition-colors disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  onClick={salvarInscricao}
                  disabled={salvando}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 bg-[#ed7424] text-white font-semibold rounded-xl hover:bg-[#de5a1a] transition-colors disabled:opacity-60"
                >
                  {salvando ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Criando...
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" />
                      Criar inscrição
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
