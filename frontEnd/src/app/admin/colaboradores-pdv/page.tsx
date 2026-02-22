"use client";

import { useEffect, useState } from "react";
import {
  Plus, Search, X, Loader2, MapPin, User,
  ChevronRight, Store,
} from "lucide-react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";

// ─── Tipos ───────────────────────────────────────────────────────────────────

interface Colaborador {
  id: string;
  nome: string;
  cpfCnpj: string;
  cidade: string;
  estado: string;
  criadoEm: string;
  eventos: { id: string }[];
}

const FORM_VAZIO = { nome: "", cpfCnpj: "", endereco: "", cep: "", cidade: "", estado: "" };

// ─── Helpers ─────────────────────────────────────────────────────────────────

function mascaraCpfCnpj(valor: string) {
  const d = valor.replace(/\D/g, "");
  if (d.length <= 11) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
}

// ─── Componente Principal ─────────────────────────────────────────────────────

export default function ColaboradoresPdvPage() {
  const [colaboradores, setColaboradores] = useState<Colaborador[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  // Modal Cadastro
  const [showCadastroModal, setShowCadastroModal] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [form, setForm] = useState(FORM_VAZIO);
  const [buscandoCep, setBuscandoCep] = useState(false);

  // ─── Fetch ─────────────────────────────────────────────────────────────────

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

  // ─── CEP auto-fill ─────────────────────────────────────────────────────────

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

  // ─── Criar Colaborador ─────────────────────────────────────────────────────

  function abrirCadastro() {
    setForm(FORM_VAZIO);
    setShowCadastroModal(true);
  }

  async function salvarColaborador() {
    setSalvando(true);
    try {
      const res = await apiFetch("/colaboradores-pdv", {
        method: "POST",
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setShowCadastroModal(false);
        await fetchColaboradores();
      }
    } catch {
      // silencia
    } finally {
      setSalvando(false);
    }
  }

  // ─── Filtro ────────────────────────────────────────────────────────────────

  const colaboradoresFiltrados = colaboradores.filter((c) =>
    !searchTerm ||
    c.nome.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.cidade.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.cpfCnpj.includes(searchTerm)
  );

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">Colaboradores PDV</h2>
          <p className="text-slate-500 text-sm mt-1">Gerencie os pontos de venda e suas remessas de inscrições</p>
        </div>
        <button
          onClick={abrirCadastro}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold rounded-xl hover:opacity-90 transition-opacity shadow-lg shadow-orange-500/25"
        >
          <Plus className="w-5 h-5" />
          Registrar Colaborador
        </button>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          placeholder="Buscar por nome, cidade ou CPF/CNPJ..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-9 pr-4 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424] bg-white"
        />
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 animate-spin text-[#ed7424]" />
        </div>
      ) : colaboradoresFiltrados.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100 text-center">
          <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mb-4">
            <Store className="w-8 h-8 text-slate-400" />
          </div>
          <h3 className="text-lg font-semibold text-slate-800 mb-1">
            {searchTerm ? "Nenhum resultado" : "Nenhum colaborador cadastrado"}
          </h3>
          <p className="text-slate-500 text-sm">
            {searchTerm ? "Tente outra busca." : "Clique em \"Registrar Colaborador\" para começar."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {colaboradoresFiltrados.map((c) => (
            <Link
              key={c.id}
              href={`/admin/colaboradores-pdv/${c.id}`}
              className="bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md hover:border-[#ed7424]/30 cursor-pointer transition-all duration-200 p-5 group block"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="w-11 h-11 bg-gradient-to-br from-[#ed7424] to-[#de5a1a] rounded-xl flex items-center justify-center shadow-lg shadow-orange-500/20 flex-shrink-0">
                  <User className="w-5 h-5 text-white" />
                </div>
                <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-[#ed7424] transition-colors mt-1" />
              </div>

              <h3 className="font-bold text-slate-900 mb-1 line-clamp-1">{c.nome}</h3>
              <p className="text-sm text-slate-500 mb-3">{mascaraCpfCnpj(c.cpfCnpj)}</p>

              <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-3">
                <MapPin className="w-3.5 h-3.5" />
                <span>{c.cidade} - {c.estado}</span>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <span className="text-xs text-slate-400">Eventos vinculados</span>
                <span className={`text-sm font-bold ${c.eventos.length > 0 ? "text-[#ed7424]" : "text-slate-400"}`}>
                  {c.eventos.length}
                </span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* ─── Modal Cadastro ──────────────────────────────────────────────────── */}
      {showCadastroModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => !salvando && setShowCadastroModal(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-slate-900">Registrar Colaborador</h3>
              <button onClick={() => setShowCadastroModal(false)} disabled={salvando} className="p-1 text-slate-400 hover:text-slate-600 transition-colors">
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
                onClick={() => setShowCadastroModal(false)}
                disabled={salvando}
                className="px-4 py-2.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                onClick={salvarColaborador}
                disabled={salvando || !form.nome || !form.cpfCnpj || !form.endereco || !form.cep || !form.cidade || !form.estado}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-gradient-to-r from-[#ed7424] to-[#de5a1a] rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                {salvando ? <><Loader2 className="w-4 h-4 animate-spin" />Salvando...</> : "Salvar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
