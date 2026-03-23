"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import Link from "next/link";
import {
  Users,
  Plus,
  Loader2,
  AlertCircle,
  Pencil,
  X,
  CheckCircle,
  ArrowLeft,
} from "lucide-react";
import Loading from "@/app/loading";

type TipoChavePix = "CPF" | "EMAIL" | "TELEFONE" | "CHAVE_ALEATORIA";

interface Fornecedor {
  id: string;
  nome: string;
  documento: string | null;
  email: string | null;
  telefone: string | null;
  pixTipoChave: TipoChavePix;
  pixChave: string;
  observacoes: string | null;
  ativo: boolean;
  criadoEm: string;
  _count: { despesas: number };
}

const PIX_LABELS: Record<TipoChavePix, string> = {
  CPF: "CPF",
  EMAIL: "E-mail",
  TELEFONE: "Telefone",
  CHAVE_ALEATORIA: "Chave Aleatória",
};

function formatDate(d: string) {
  return new Date(d).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export default function FornecedoresPage() {
  const [fornecedores, setFornecedores] = useState<Fornecedor[]>([]);
  const [loading, setLoading] = useState(true);
  const [mostrarInativos, setMostrarInativos] = useState(false);

  // Form
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [pixTipoChave, setPixTipoChave] = useState<TipoChavePix>("CPF");
  const [pixChave, setPixChave] = useState("");
  const [email, setEmail] = useState("");
  const [telefone, setTelefone] = useState("");
  const [documento, setDocumento] = useState("");
  const [observacoes, setObservacoes] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Desativar modal
  const [modalDesativar, setModalDesativar] = useState<Fornecedor | null>(null);
  const [desativando, setDesativando] = useState(false);
  const [erroDesativar, setErroDesativar] = useState<string | null>(null);

  useEffect(() => {
    fetchFornecedores();
  }, [mostrarInativos]);

  async function fetchFornecedores() {
    setLoading(true);
    try {
      const ativo = mostrarInativos ? "" : "true";
      const res = await apiFetch(`/admin/fornecedores${ativo ? `?ativo=${ativo}` : ""}`);
      if (res.ok) {
        const data = await res.json();
        setFornecedores(data.fornecedores);
      }
    } finally {
      setLoading(false);
    }
  }

  function resetForm() {
    setShowForm(false);
    setEditId(null);
    setNome("");
    setPixTipoChave("CPF");
    setPixChave("");
    setEmail("");
    setTelefone("");
    setDocumento("");
    setObservacoes("");
    setErro(null);
  }

  function abrirEdicao(f: Fornecedor) {
    setEditId(f.id);
    setNome(f.nome);
    setPixTipoChave(f.pixTipoChave);
    setPixChave(f.pixChave);
    setEmail(f.email || "");
    setTelefone(f.telefone || "");
    setDocumento(f.documento || "");
    setObservacoes(f.observacoes || "");
    setShowForm(true);
    setErro(null);
  }

  async function handleSalvar() {
    if (!nome.trim() || !pixChave.trim()) {
      setErro("Nome e Chave PIX são obrigatórios.");
      return;
    }
    setSalvando(true);
    setErro(null);
    try {
      const body = {
        nome: nome.trim(),
        pixTipoChave,
        pixChave: pixChave.trim(),
        email: email.trim() || undefined,
        telefone: telefone.trim() || undefined,
        documento: documento.trim() || undefined,
        observacoes: observacoes.trim() || undefined,
      };

      const res = editId
        ? await apiFetch(`/admin/fornecedores/${editId}`, { method: "PUT", body: JSON.stringify(body) })
        : await apiFetch("/admin/fornecedores", { method: "POST", body: JSON.stringify(body) });

      if (!res.ok) {
        const data = await res.json();
        setErro(data.error || "Erro ao salvar fornecedor.");
        return;
      }

      resetForm();
      await fetchFornecedores();
    } finally {
      setSalvando(false);
    }
  }

  async function confirmarDesativar() {
    if (!modalDesativar) return;
    setDesativando(true);
    setErroDesativar(null);
    try {
      const res = await apiFetch(`/admin/fornecedores/${modalDesativar.id}`, { method: "DELETE" });
      if (res.ok) {
        setModalDesativar(null);
        await fetchFornecedores();
      } else {
        const data = await res.json();
        setErroDesativar(data.error || "Erro ao desativar.");
      }
    } finally {
      setDesativando(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link
            href="/admin/despesas"
            className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-2"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar para Despesas
          </Link>
          <h1 className="text-2xl font-bold text-slate-900">Fornecedores</h1>
          <p className="text-slate-500 mt-1">Gerencie os fornecedores e suas chaves PIX para pagamento.</p>
        </div>
        <button
          onClick={() => { resetForm(); setShowForm(true); }}
          className="cursor-pointer inline-flex items-center gap-2 px-5 py-2.5 bg-[#ed7424] text-white font-semibold rounded-xl hover:bg-[#d4671f] transition-colors"
        >
          <Plus className="w-4 h-4" />
          Novo Fornecedor
        </button>
      </div>

      {/* Form */}
      {showForm && (
        <div className="bg-white rounded-2xl border border-slate-100 p-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
            <Users className="w-5 h-5 text-[#ed7424]" />
            {editId ? "Editar Fornecedor" : "Cadastrar Fornecedor"}
          </h2>

          {erro && (
            <div className="flex items-center gap-3 px-4 py-3 bg-red-50 text-red-700 rounded-xl border border-red-100 text-sm mb-4">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {erro}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Nome *</label>
              <input
                type="text"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Nome do fornecedor"
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Tipo da Chave PIX *</label>
              <select
                value={pixTipoChave}
                onChange={(e) => setPixTipoChave(e.target.value as TipoChavePix)}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424] bg-white"
              >
                <option value="CPF">CPF</option>
                <option value="EMAIL">E-mail</option>
                <option value="TELEFONE">Telefone</option>
                <option value="CHAVE_ALEATORIA">Chave Aleatória</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Chave PIX *</label>
              <input
                type="text"
                value={pixChave}
                onChange={(e) => setPixChave(e.target.value)}
                placeholder="Informe a chave PIX"
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Documento (CPF/CNPJ)</label>
              <input
                type="text"
                value={documento}
                onChange={(e) => setDocumento(e.target.value)}
                placeholder="Opcional"
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">E-mail</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Opcional"
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Telefone</label>
              <input
                type="text"
                value={telefone}
                onChange={(e) => setTelefone(e.target.value)}
                placeholder="Opcional"
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">Observações</label>
              <textarea
                value={observacoes}
                onChange={(e) => setObservacoes(e.target.value)}
                placeholder="Opcional"
                rows={2}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424] resize-none"
              />
            </div>
          </div>

          <div className="flex gap-3 mt-4">
            <button
              onClick={resetForm}
              className="cursor-pointer px-5 py-2.5 bg-slate-100 text-slate-700 font-semibold rounded-xl hover:bg-slate-200 transition-colors"
            >
              Cancelar
            </button>
            <button
              onClick={handleSalvar}
              disabled={salvando}
              className="cursor-pointer inline-flex items-center gap-2 px-5 py-2.5 bg-[#ed7424] text-white font-semibold rounded-xl hover:bg-[#d4671f] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {salvando ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
              {editId ? "Salvar Alterações" : "Cadastrar"}
            </button>
          </div>
        </div>
      )}

      {/* Lista */}
      <div className="bg-white rounded-2xl border border-slate-100">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            Fornecedores
            <span className="ml-2 text-sm font-normal text-slate-400">({fornecedores.length})</span>
          </h2>
          <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-600">
            <input
              type="checkbox"
              checked={mostrarInativos}
              onChange={(e) => setMostrarInativos(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-[#ed7424] focus:ring-[#ed7424]"
            />
            Mostrar inativos
          </label>
        </div>

        {loading ? (
          <Loading />
        ) : fornecedores.length === 0 ? (
          <div className="text-center py-12 text-slate-400">
            <Users className="w-10 h-10 mx-auto mb-2" />
            <p className="text-sm">Nenhum fornecedor cadastrado</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="text-left py-3 px-6 text-sm font-medium text-slate-500">Nome</th>
                  <th className="text-left py-3 px-6 text-sm font-medium text-slate-500">Chave PIX</th>
                  <th className="text-left py-3 px-6 text-sm font-medium text-slate-500">Tipo</th>
                  <th className="text-left py-3 px-6 text-sm font-medium text-slate-500">Contato</th>
                  <th className="text-left py-3 px-6 text-sm font-medium text-slate-500">Despesas</th>
                  <th className="text-left py-3 px-6 text-sm font-medium text-slate-500">Status</th>
                  <th className="py-3 px-6" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {fornecedores.map((f) => (
                  <tr key={f.id} className="hover:bg-slate-50/50">
                    <td className="py-3 px-6 text-sm text-slate-900 font-medium">{f.nome}</td>
                    <td className="py-3 px-6 text-sm text-slate-700 font-mono">{f.pixChave}</td>
                    <td className="py-3 px-6 text-sm text-slate-600">{PIX_LABELS[f.pixTipoChave]}</td>
                    <td className="py-3 px-6 text-sm text-slate-600">
                      {f.email || f.telefone || <span className="text-slate-400">-</span>}
                    </td>
                    <td className="py-3 px-6 text-sm text-slate-600">{f._count.despesas}</td>
                    <td className="py-3 px-6">
                      {f.ativo ? (
                        <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium bg-emerald-50 text-emerald-700 rounded-full">
                          Ativo
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 text-xs font-medium bg-slate-100 text-slate-500 rounded-full">
                          Inativo
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-6 text-right">
                      <div className="flex items-center gap-2 justify-end">
                        {f.ativo && (
                          <>
                            <button
                              onClick={() => abrirEdicao(f)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              Editar
                            </button>
                            <button
                              onClick={() => { setModalDesativar(f); setErroDesativar(null); }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                              Desativar
                            </button>
                          </>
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

      {/* Modal Desativar */}
      {modalDesativar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60" onClick={() => !desativando && setModalDesativar(null)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="bg-red-600 px-6 py-5 flex items-start gap-4">
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                <X className="w-5 h-5 text-white" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-white">Desativar Fornecedor</h3>
                <p className="text-red-50 text-sm mt-0.5">
                  O fornecedor &quot;{modalDesativar.nome}&quot; será desativado.
                </p>
              </div>
            </div>

            <div className="p-6 space-y-5">
              {erroDesativar && (
                <div className="flex items-center gap-2 px-4 py-3 bg-red-50 text-red-700 rounded-xl text-sm border border-red-100">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {erroDesativar}
                </div>
              )}

              <div className="flex gap-3">
                <button
                  onClick={() => setModalDesativar(null)}
                  disabled={desativando}
                  className="cursor-pointer flex-1 px-4 py-3 bg-slate-100 text-slate-700 font-semibold rounded-xl hover:bg-slate-200 transition-colors disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  onClick={confirmarDesativar}
                  disabled={desativando}
                  className="cursor-pointer flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 bg-red-600 text-white font-semibold rounded-xl hover:bg-red-700 transition-colors disabled:opacity-60"
                >
                  {desativando ? <Loader2 className="w-4 h-4 animate-spin" /> : <X className="w-4 h-4" />}
                  Desativar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
