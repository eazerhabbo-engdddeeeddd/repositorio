"use client";

import { useEffect, useState, Suspense } from "react";
import {
  Plus, Search, X, Loader2, MapPin, User,
  ChevronRight, Store, CheckCircle, ArrowLeft,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { apiFetch } from "@/lib/api";
import Loading from "@/app/loading";

// ─── Tipos ───────────────────────────────────────────────────────────────────

interface UsuarioPreview {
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
  usuario: UsuarioPreview;
  eventos: { id: string }[];
  _count: { inscricoes: number };
}

function mascaraCpf(valor: string) {
  const d = valor.replace(/\D/g, "").slice(0, 11);
  return d
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
}

// ─── Componente Principal ─────────────────────────────────────────────────────

function ColaboradoresPdvContent() {
  const searchParams = useSearchParams();
  const from = searchParams.get("from");
  const fromLabel = searchParams.get("fromLabel");

  const [colaboradores, setColaboradores] = useState<Colaborador[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [cpfInput, setCpfInput] = useState("");
  const [buscando, setBuscando] = useState(false);
  const [atletaEncontrado, setAtletaEncontrado] = useState<UsuarioPreview | null>(null);
  const [erroModal, setErroModal] = useState("");
  const [salvando, setSalvando] = useState(false);

  async function fetchColaboradores() {
    try {
      const res = await apiFetch("/colaboradores-pdv");
      if (res.ok) {
        const data = await res.json();
        setColaboradores(data.colaboradores);
      }
    } catch {
      // silencia
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchColaboradores();
  }, []);

  function abrirModal() {
    setCpfInput("");
    setAtletaEncontrado(null);
    setErroModal("");
    setShowModal(true);
  }

  async function buscarAtleta() {
    const cpf = cpfInput.replace(/\D/g, "");
    if (cpf.length !== 11) { setErroModal("Digite um CPF válido com 11 dígitos."); return; }
    setBuscando(true);
    setErroModal("");
    setAtletaEncontrado(null);
    try {
      const res = await apiFetch(`/colaboradores-pdv/buscar-cpf?cpf=${cpf}`);
      if (res.ok) {
        const data = await res.json();
        setAtletaEncontrado(data.usuario);
      } else {
        const err = await res.json();
        setErroModal(err.error ?? "Atleta não encontrado.");
      }
    } catch {
      setErroModal("Erro ao buscar. Tente novamente.");
    } finally {
      setBuscando(false);
    }
  }

  async function confirmarVinculo() {
    if (!atletaEncontrado) return;
    setSalvando(true);
    try {
      const res = await apiFetch("/colaboradores-pdv", {
        method: "POST",
        body: JSON.stringify({ cpf: atletaEncontrado.cpf.replace(/\D/g, "") }),
      });
      if (res.ok) {
        setShowModal(false);
        await fetchColaboradores();
      } else {
        const err = await res.json();
        setErroModal(err.error ?? "Erro ao vincular colaborador.");
      }
    } catch {
      setErroModal("Erro ao vincular. Tente novamente.");
    } finally {
      setSalvando(false);
    }
  }

  const filtrados = colaboradores.filter((c) =>
    !searchTerm ||
    c.usuario.nome.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.usuario.cidade?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.usuario.cpf.includes(searchTerm.replace(/\D/g, ""))
  );

  return (
    <div className="space-y-6">
      {/* Back button */}
      {from && (
        <Link
          href={from}
          className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          {fromLabel ?? "Voltar"}
        </Link>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Colaboradores PDV</h2>
          <p className="text-slate-500 text-sm mt-1">Atletas autorizados a registrar inscrições manuais</p>
        </div>
        <button
          onClick={abrirModal}
          className="cursor-pointer inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold rounded-xl hover:opacity-90 transition-opacity shadow-lg shadow-orange-500/25"
        >
          <Plus className="w-5 h-5" />
          Adicionar Colaborador
        </button>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          placeholder="Buscar por nome, cidade ou CPF..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-9 pr-4 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424] bg-white"
        />
      </div>

      {loading ? (
        <Loading />
      ) : filtrados.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100 text-center">
          <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mb-4">
            <Store className="w-8 h-8 text-slate-400" />
          </div>
          <h3 className="text-lg font-semibold text-slate-800 mb-1">
            {searchTerm ? "Nenhum resultado" : "Nenhum colaborador cadastrado"}
          </h3>
          <p className="text-slate-500 text-sm">
            {searchTerm ? "Tente outra busca." : "Clique em \"Adicionar Colaborador\" para começar."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtrados.map((c) => (
            <Link
              key={c.id}
              href={`/admin/colaboradores-pdv/${c.id}`}
              className="bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md hover:border-[#ed7424]/30 transition-all duration-200 p-5 group block"
            >
              <div className="flex items-start justify-between mb-3">
                {c.usuario.avatar ? (
                  <img src={c.usuario.avatar} alt="" className="w-11 h-11 rounded-xl object-cover flex-shrink-0" />
                ) : (
                  <div className="w-11 h-11 bg-gradient-to-br from-[#ed7424] to-[#de5a1a] rounded-xl flex items-center justify-center shadow-lg shadow-orange-500/20 flex-shrink-0">
                    <span className="text-white font-bold">{c.usuario.nome.charAt(0).toUpperCase()}</span>
                  </div>
                )}
                <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-[#ed7424] transition-colors mt-1" />
              </div>

              <h3 className="font-bold text-slate-900 mb-0.5 line-clamp-1">{c.usuario.nome}</h3>
              <p className="text-sm text-slate-500 mb-3">{mascaraCpf(c.usuario.cpf)}</p>

              {c.usuario.cidade && (
                <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-3">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{c.usuario.cidade} - {c.usuario.estado}</span>
                </div>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <span className="text-xs text-slate-400">Eventos · Inscrições</span>
                <span className="text-sm font-bold text-[#ed7424]">
                  {c.eventos.length} · {c._count.inscricoes}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* ─── Modal ───────────────────────────────────────────────────────── */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50" onClick={() => !salvando && !buscando && setShowModal(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-slate-900">Adicionar Colaborador PDV</h3>
              <button onClick={() => setShowModal(false)} disabled={salvando || buscando} className="p-1 text-slate-400 hover:text-slate-600 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">CPF do Atleta</label>
                <p className="text-xs text-slate-400 mb-2">O atleta deve ter uma conta cadastrada no sistema.</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={cpfInput}
                    onChange={(e) => { setCpfInput(mascaraCpf(e.target.value)); setAtletaEncontrado(null); setErroModal(""); }}
                    onKeyDown={(e) => e.key === "Enter" && buscarAtleta()}
                    placeholder="000.000.000-00"
                    maxLength={14}
                    className="flex-1 px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424]"
                  />
                  <button
                    onClick={buscarAtleta}
                    disabled={buscando || cpfInput.replace(/\D/g, "").length !== 11}
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium rounded-xl transition-colors disabled:opacity-50"
                  >
                    {buscando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                    Buscar
                  </button>
                </div>
                {erroModal && <p className="text-xs text-red-500 mt-2">{erroModal}</p>}
              </div>

              {atletaEncontrado && (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 flex items-center gap-3">
                  {atletaEncontrado.avatar ? (
                    <img src={atletaEncontrado.avatar} alt="" className="w-12 h-12 rounded-xl object-cover flex-shrink-0" />
                  ) : (
                    <div className="w-12 h-12 bg-gradient-to-br from-[#ed7424] to-[#de5a1a] rounded-xl flex items-center justify-center flex-shrink-0">
                      <span className="text-white font-bold text-lg">{atletaEncontrado.nome.charAt(0).toUpperCase()}</span>
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-slate-900 truncate">{atletaEncontrado.nome}</p>
                    <p className="text-xs text-slate-500 truncate">{atletaEncontrado.email}</p>
                    {atletaEncontrado.cidade && (
                      <p className="text-xs text-slate-400">{atletaEncontrado.cidade} - {atletaEncontrado.estado}</p>
                    )}
                  </div>
                  <CheckCircle className="w-5 h-5 text-emerald-500 flex-shrink-0" />
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-3 mt-6">
              <button
                onClick={() => setShowModal(false)}
                disabled={salvando}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                onClick={confirmarVinculo}
                disabled={!atletaEncontrado || salvando}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-[#ed7424] to-[#de5a1a] rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                {salvando
                  ? <><Loader2 className="w-4 h-4 animate-spin" />Salvando...</>
                  : <><User className="w-4 h-4" />Confirmar Vinculação</>
                }
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ColaboradoresPdvPage() {
  return (
    <Suspense>
      <ColaboradoresPdvContent />
    </Suspense>
  );
}
