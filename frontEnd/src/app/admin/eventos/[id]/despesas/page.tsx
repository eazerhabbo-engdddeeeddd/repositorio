"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import Link from "next/link";
import {
  ArrowLeft,
  DollarSign,
  Plus,
  Loader2,
  AlertCircle,
  CheckCircle,
  Trash2,
  Users,
  Calendar,
  MapPin,
  Send,
  RefreshCw,
} from "lucide-react";
import Loading from "@/app/loading";

// ─── Types ───────────────────────────────────────────────────────────────────

type StatusTransferencia = "PENDENTE" | "PROCESSANDO" | "APROVADA" | "REJEITADA" | "CANCELADA" | "FALHA";
type CategoriaDespesa = "LOGISTICA" | "ALIMENTACAO" | "MATERIAL" | "PREMIACAO" | "MARKETING" | "INFRAESTRUTURA" | "SERVICOS" | "OUTROS";

interface Fornecedor {
  id: string;
  nome: string;
  pixTipoChave: string;
  pixChave: string;
}

interface Transferencia {
  id: string;
  status: StatusTransferencia;
  mpTransactionId: string | null;
  erro: string | null;
  executadoEm: string | null;
  confirmadoEm: string | null;
}

interface Despesa {
  id: string;
  descricao: string;
  valorCentavos: number;
  categoria: CategoriaDespesa;
  observacoes: string | null;
  criadoEm: string;
  fornecedor: Fornecedor;
  evento: { id: string; titulo: string } | null;
  transferencia: Transferencia | null;
}

interface FornecedorOption {
  id: string;
  nome: string;
  pixTipoChave: string;
  pixChave: string;
  ativo: boolean;
}

interface EventoInfo {
  id: string;
  titulo: string;
  dataEvento: string;
  cidade: string;
  estado: string;
}

// ─── Constants ──────────────────────────────────────────────────────────────

const STATUS_STYLES: Record<string, { bg: string; text: string; label: string }> = {
  SEM_TRANSFERENCIA: { bg: "bg-slate-100", text: "text-slate-600", label: "Pendente" },
  PENDENTE: { bg: "bg-amber-50", text: "text-amber-700", label: "Na fila" },
  PROCESSANDO: { bg: "bg-blue-50", text: "text-blue-700", label: "Processando" },
  APROVADA: { bg: "bg-emerald-50", text: "text-emerald-700", label: "Paga" },
  REJEITADA: { bg: "bg-red-50", text: "text-red-700", label: "Rejeitada" },
  CANCELADA: { bg: "bg-slate-100", text: "text-slate-500", label: "Cancelada" },
  FALHA: { bg: "bg-red-50", text: "text-red-700", label: "Falha" },
};

const CATEGORIA_LABELS: Record<CategoriaDespesa, string> = {
  LOGISTICA: "Logística",
  ALIMENTACAO: "Alimentação",
  MATERIAL: "Material",
  PREMIACAO: "Premiação",
  MARKETING: "Marketing",
  INFRAESTRUTURA: "Infraestrutura",
  SERVICOS: "Serviços",
  OUTROS: "Outros",
};

function formatarPreco(centavos: number) {
  return `R$ ${(centavos / 100).toFixed(2).replace(".", ",")}`;
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatDateLong(d: string) {
  return new Date(d).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function getStatusKey(d: Despesa): string {
  return d.transferencia?.status ?? "SEM_TRANSFERENCIA";
}

// ─── Component ──────────────────────────────────────────────────────────────

export default function EventoDespesasPage() {
  const params = useParams();
  const router = useRouter();
  const eventoId = params.id as string;

  const [eventoInfo, setEventoInfo] = useState<EventoInfo | null>(null);
  const [despesas, setDespesas] = useState<Despesa[]>([]);
  const [totais, setTotais] = useState({ total: 0, pagas: 0, pendentes: 0, quantidade: 0 });
  const [loading, setLoading] = useState(true);
  const [filtroCategoria, setFiltroCategoria] = useState("");
  const [filtroBusca, setFiltroBusca] = useState("");

  // Form nova despesa
  const [showForm, setShowForm] = useState(false);
  const [fornecedores, setFornecedores] = useState<FornecedorOption[]>([]);
  const [formDescricao, setFormDescricao] = useState("");
  const [formValor, setFormValor] = useState("");
  const [formFornecedorId, setFormFornecedorId] = useState("");
  const [formCategoria, setFormCategoria] = useState<CategoriaDespesa>("OUTROS");
  const [formObservacoes, setFormObservacoes] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erroForm, setErroForm] = useState<string | null>(null);

  // Modal pagar via PIX
  const [modalPagar, setModalPagar] = useState<Despesa | null>(null);
  const [pagando, setPagando] = useState(false);
  const [erroPagar, setErroPagar] = useState<string | null>(null);

  const [verificandoId, setVerificandoId] = useState<string | null>(null);

  // Modal deletar
  const [modalDeletar, setModalDeletar] = useState<Despesa | null>(null);
  const [deletando, setDeletando] = useState(false);

  useEffect(() => {
    fetchEventoInfo();
  }, [eventoId]);

  useEffect(() => {
    fetchDespesas();
  }, [eventoId, filtroCategoria]);

  useEffect(() => {
    if (showForm) fetchFornecedores();
  }, [showForm]);

  async function fetchEventoInfo() {
    try {
      const res = await apiFetch(`/eventos/admin/${eventoId}/stats`);
      if (!res.ok) throw new Error("evento_error");
      const data = await res.json();
      setEventoInfo({
        id: data.evento.id,
        titulo: data.evento.titulo,
        dataEvento: data.evento.dataEvento,
        cidade: data.evento.cidade,
        estado: data.evento.estado,
      });
    } catch {
      router.push("/admin/eventos");
    }
  }

  async function fetchDespesas() {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("eventoId", eventoId);
      if (filtroCategoria) params.set("categoria", filtroCategoria);
      const res = await apiFetch(`/admin/despesas?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setDespesas(data.despesas);
        setTotais(data.totais);
      }
    } finally {
      setLoading(false);
    }
  }

  async function fetchFornecedores() {
    const res = await apiFetch("/admin/fornecedores?ativo=true");
    if (res.ok) {
      const data = await res.json();
      setFornecedores(data.fornecedores);
    }
  }

  function resetForm() {
    setShowForm(false);
    setFormDescricao("");
    setFormValor("");
    setFormFornecedorId("");
    setFormCategoria("OUTROS");
    setFormObservacoes("");
    setErroForm(null);
  }

  async function handleCriarDespesa() {
    const valorNum = parseFloat(formValor.replace(",", "."));
    if (!formDescricao.trim()) { setErroForm("Descrição é obrigatória."); return; }
    if (!valorNum || valorNum <= 0) { setErroForm("Valor deve ser positivo."); return; }
    if (!formFornecedorId) { setErroForm("Selecione um fornecedor."); return; }

    setSalvando(true);
    setErroForm(null);
    try {
      const res = await apiFetch("/admin/despesas", {
        method: "POST",
        body: JSON.stringify({
          descricao: formDescricao.trim(),
          valorCentavos: Math.round(valorNum * 100),
          fornecedorId: formFornecedorId,
          eventoId,
          categoria: formCategoria,
          observacoes: formObservacoes.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        setErroForm(data.error || "Erro ao criar despesa.");
        return;
      }
      resetForm();
      await fetchDespesas();
    } finally {
      setSalvando(false);
    }
  }

  async function handlePagarPix() {
    if (!modalPagar) return;
    setPagando(true);
    setErroPagar(null);
    try {
      const res = await apiFetch(`/admin/despesas/${modalPagar.id}/pagar`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        setErroPagar(data.error || "Erro ao enfileirar transferência PIX.");
        return;
      }
      setModalPagar(null);
      await fetchDespesas();
    } finally {
      setPagando(false);
    }
  }

  async function handleVerificarStatus(despesaId: string) {
    setVerificandoId(despesaId);
    try {
      const res = await apiFetch(`/admin/despesas/${despesaId}/verificar`, { method: "POST" });
      if (res.ok) {
        await fetchDespesas();
      }
    } finally {
      setVerificandoId(null);
    }
  }

  async function handleDeletar() {
    if (!modalDeletar) return;
    setDeletando(true);
    try {
      const res = await apiFetch(`/admin/despesas/${modalDeletar.id}`, { method: "DELETE" });
      if (res.ok) {
        setModalDeletar(null);
        await fetchDespesas();
      }
    } finally {
      setDeletando(false);
    }
  }

  // Filtro busca local
  const despesasFiltradas = filtroBusca
    ? despesas.filter(
        (d) =>
          d.descricao.toLowerCase().includes(filtroBusca.toLowerCase()) ||
          d.fornecedor.nome.toLowerCase().includes(filtroBusca.toLowerCase())
      )
    : despesas;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <Link
            href={`/admin/eventos/${eventoId}`}
            className="mt-1 p-2 text-slate-400 hover:text-slate-900 hover:bg-white rounded-xl border border-transparent hover:border-slate-200 transition-all shadow-sm shadow-transparent hover:shadow-sm shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight">
              Despesas
            </h1>
            {eventoInfo && (
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-500 mt-2 font-medium">
                <span className="font-semibold text-slate-700">{eventoInfo.titulo}</span>
                <span className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-md border border-slate-200 shadow-sm">
                  <Calendar className="w-4 h-4 text-slate-400" />
                  {formatDateLong(eventoInfo.dataEvento)}
                </span>
                <span className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-md border border-slate-200 shadow-sm">
                  <MapPin className="w-4 h-4 text-slate-400" />
                  {eventoInfo.cidade}/{eventoInfo.estado}
                </span>
              </div>
            )}
          </div>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <Link
            href="/admin/despesas/fornecedores"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white text-slate-700 font-semibold rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors"
          >
            <Users className="w-4 h-4" />
            Fornecedores
          </Link>
          <button
            onClick={() => { resetForm(); setShowForm(true); }}
            className="cursor-pointer inline-flex items-center gap-2 px-5 py-2.5 bg-[#ed7424] text-white font-semibold rounded-xl hover:bg-[#d4671f] transition-colors"
          >
            <Plus className="w-4 h-4" />
            Nova Despesa
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-100 p-5">
          <p className="text-sm font-medium text-slate-500">Total de Despesas</p>
          <p className="text-2xl font-bold text-slate-900 mt-1">{formatarPreco(totais.total)}</p>
          <p className="text-xs text-slate-400 mt-1">{totais.quantidade} despesa(s)</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-100 p-5">
          <p className="text-sm font-medium text-emerald-600">Pagas</p>
          <p className="text-2xl font-bold text-emerald-700 mt-1">{formatarPreco(totais.pagas)}</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-100 p-5">
          <p className="text-sm font-medium text-amber-600">Pendentes</p>
          <p className="text-2xl font-bold text-amber-700 mt-1">{formatarPreco(totais.pendentes)}</p>
        </div>
      </div>

      {/* Form Nova Despesa */}
      {showForm && (
        <div className="bg-white rounded-2xl border border-slate-100 p-6">
          <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-[#ed7424]" />
            Nova Despesa
          </h2>

          {erroForm && (
            <div className="flex items-center gap-3 px-4 py-3 bg-red-50 text-red-700 rounded-xl border border-red-100 text-sm mb-4">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {erroForm}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Descrição *</label>
              <input
                type="text"
                value={formDescricao}
                onChange={(e) => setFormDescricao(e.target.value)}
                placeholder="Ex: Medalhas 5KM"
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Valor (R$) *</label>
              <input
                type="text"
                value={formValor}
                onChange={(e) => setFormValor(e.target.value.replace(/[^0-9.,]/g, ""))}
                placeholder="0,00"
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Fornecedor *</label>
              <select
                value={formFornecedorId}
                onChange={(e) => setFormFornecedorId(e.target.value)}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424] bg-white"
              >
                <option value="">Selecione...</option>
                {fornecedores.map((f) => (
                  <option key={f.id} value={f.id}>{f.nome} ({f.pixChave})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Categoria</label>
              <select
                value={formCategoria}
                onChange={(e) => setFormCategoria(e.target.value as CategoriaDespesa)}
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424] bg-white"
              >
                {Object.entries(CATEGORIA_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-slate-700 mb-1">Observações</label>
              <input
                type="text"
                value={formObservacoes}
                onChange={(e) => setFormObservacoes(e.target.value)}
                placeholder="Opcional"
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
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
              onClick={handleCriarDespesa}
              disabled={salvando}
              className="cursor-pointer inline-flex items-center gap-2 px-5 py-2.5 bg-[#ed7424] text-white font-semibold rounded-xl hover:bg-[#d4671f] transition-colors disabled:opacity-60"
            >
              {salvando ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
              Criar Despesa
            </button>
          </div>
        </div>
      )}

      {/* Filtros */}
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          value={filtroBusca}
          onChange={(e) => setFiltroBusca(e.target.value)}
          placeholder="Buscar por descrição ou fornecedor..."
          className="flex-1 px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424] bg-white"
        />
        <select
          value={filtroCategoria}
          onChange={(e) => setFiltroCategoria(e.target.value)}
          className="px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424] bg-white"
        >
          <option value="">Todas as categorias</option>
          {Object.entries(CATEGORIA_LABELS).map(([key, label]) => (
            <option key={key} value={key}>{label}</option>
          ))}
        </select>
      </div>

      {/* Tabela */}
      <div className="bg-white rounded-2xl border border-slate-100">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="text-lg font-semibold text-slate-900">
            Despesas
            <span className="ml-2 text-sm font-normal text-slate-400">({despesasFiltradas.length})</span>
          </h2>
        </div>

        {loading ? (
          <Loading />
        ) : despesasFiltradas.length === 0 ? (
          <div className="text-center py-12 text-slate-400">
            <DollarSign className="w-10 h-10 mx-auto mb-2" />
            <p className="text-sm">Nenhuma despesa encontrada para este evento</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="text-left py-3 px-6 text-sm font-medium text-slate-500">Descrição</th>
                  <th className="text-left py-3 px-6 text-sm font-medium text-slate-500">Fornecedor</th>
                  <th className="text-left py-3 px-6 text-sm font-medium text-slate-500">Valor</th>
                  <th className="text-left py-3 px-6 text-sm font-medium text-slate-500">Categoria</th>
                  <th className="text-left py-3 px-6 text-sm font-medium text-slate-500">Status</th>
                  <th className="text-left py-3 px-6 text-sm font-medium text-slate-500">Data</th>
                  <th className="py-3 px-6" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {despesasFiltradas.map((d) => {
                  const statusKey = getStatusKey(d);
                  const style = STATUS_STYLES[statusKey] || STATUS_STYLES.SEM_TRANSFERENCIA;
                  const podePagar = !d.transferencia || ["FALHA", "REJEITADA", "CANCELADA"].includes(d.transferencia.status);
                  const podeDeletar = !d.transferencia || !["PENDENTE", "PROCESSANDO", "APROVADA"].includes(d.transferencia.status);

                  return (
                    <tr key={d.id} className="hover:bg-slate-50/50">
                      <td className="py-3 px-6">
                        <p className="text-sm font-medium text-slate-900">{d.descricao}</p>
                      </td>
                      <td className="py-3 px-6 text-sm text-slate-700">{d.fornecedor.nome}</td>
                      <td className="py-3 px-6 text-sm font-semibold text-slate-900">{formatarPreco(d.valorCentavos)}</td>
                      <td className="py-3 px-6 text-sm text-slate-600">{CATEGORIA_LABELS[d.categoria]}</td>
                      <td className="py-3 px-6">
                        <span className={`inline-flex items-center px-2 py-0.5 text-xs font-medium rounded-full ${style.bg} ${style.text}`}>
                          {style.label}
                        </span>
                        {d.transferencia?.erro && statusKey === "FALHA" && (
                          <p className="text-xs text-red-500 mt-1 max-w-[200px] truncate" title={d.transferencia.erro}>
                            {d.transferencia.erro}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-6 text-sm text-slate-500">{formatDate(d.criadoEm)}</td>
                      <td className="py-3 px-6 text-right">
                        <div className="flex items-center gap-1.5 justify-end">
                          {podePagar && (
                            <button
                              onClick={() => { setModalPagar(d); setErroPagar(null); }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-[#ed7424] hover:bg-[#d4671f] rounded-lg transition-colors cursor-pointer"
                            >
                              <Send className="w-3 h-3" />
                              Pagar PIX
                            </button>
                          )}
                          {d.transferencia?.mpTransactionId &&
                            ["PENDENTE", "PROCESSANDO"].includes(d.transferencia.status) && (
                              <button
                                onClick={() => handleVerificarStatus(d.id)}
                                disabled={verificandoId === d.id}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                              >
                                <RefreshCw className={`w-3 h-3 ${verificandoId === d.id ? "animate-spin" : ""}`} />
                                Verificar
                              </button>
                            )}
                          {podeDeletar && (
                            <button
                              onClick={() => setModalDeletar(d)}
                              className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Pagar via PIX */}
      {modalPagar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/60"
            onClick={() => !pagando && setModalPagar(null)}
          />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="bg-[#ed7424] px-6 py-5 flex items-start gap-4">
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                <Send className="w-5 h-5 text-white" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-white">Enfileirar Transferência PIX</h3>
                <p className="text-orange-50 text-sm mt-0.5">
                  A transferência será processada automaticamente pela fila.
                </p>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <div className="flex justify-between">
                  <span className="text-xs text-slate-500 font-medium uppercase">Despesa</span>
                  <span className="text-sm font-medium text-slate-900">{modalPagar.descricao}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs text-slate-500 font-medium uppercase">Fornecedor</span>
                  <span className="text-sm font-medium text-slate-900">{modalPagar.fornecedor.nome}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs text-slate-500 font-medium uppercase">Tipo Chave</span>
                  <span className="text-sm text-slate-700">{modalPagar.fornecedor.pixTipoChave}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-xs text-slate-500 font-medium uppercase">Chave PIX</span>
                  <span className="text-sm font-mono text-slate-700">{modalPagar.fornecedor.pixChave}</span>
                </div>
                <div className="flex justify-between border-t border-slate-200 pt-3">
                  <span className="text-xs text-slate-500 font-medium uppercase">Valor</span>
                  <span className="text-lg font-bold text-[#ed7424]">
                    {formatarPreco(modalPagar.valorCentavos)}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2 px-3 py-2.5 bg-amber-50 text-amber-800 rounded-xl text-xs border border-amber-100">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Esta ação irá transferir dinheiro da conta MercadoPago. Confira os dados antes de confirmar.
                </span>
              </div>

              {erroPagar && (
                <div className="flex items-center gap-2 px-4 py-3 bg-red-50 text-red-700 rounded-xl text-sm border border-red-100">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {erroPagar}
                </div>
              )}

              <div className="flex gap-3">
                <button
                  onClick={() => setModalPagar(null)}
                  disabled={pagando}
                  className="cursor-pointer flex-1 px-4 py-3 bg-slate-100 text-slate-700 font-semibold rounded-xl hover:bg-slate-200 transition-colors disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  onClick={handlePagarPix}
                  disabled={pagando}
                  className="cursor-pointer flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 bg-[#ed7424] text-white font-semibold rounded-xl hover:bg-[#d4671f] transition-colors disabled:opacity-60"
                >
                  {pagando ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Processando...
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      Enfileirar PIX
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Deletar */}
      {modalDeletar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60" onClick={() => !deletando && setModalDeletar(null)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="bg-red-600 px-6 py-5 flex items-start gap-4">
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                <Trash2 className="w-5 h-5 text-white" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-white">Excluir Despesa</h3>
                <p className="text-red-50 text-sm mt-0.5">Esta ação não pode ser desfeita.</p>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-sm text-slate-600">
                Deseja excluir a despesa <strong>&quot;{modalDeletar.descricao}&quot;</strong> no valor de{" "}
                <strong>{formatarPreco(modalDeletar.valorCentavos)}</strong>?
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => setModalDeletar(null)}
                  disabled={deletando}
                  className="cursor-pointer flex-1 px-4 py-3 bg-slate-100 text-slate-700 font-semibold rounded-xl hover:bg-slate-200 transition-colors disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleDeletar}
                  disabled={deletando}
                  className="cursor-pointer flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 bg-red-600 text-white font-semibold rounded-xl hover:bg-red-700 transition-colors disabled:opacity-60"
                >
                  {deletando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                  Excluir
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
