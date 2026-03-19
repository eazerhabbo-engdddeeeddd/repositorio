"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import Loading from "@/app/loading";
import {
  CheckCircle,
  XCircle,
  TrendingDown,
  Calendar,
  MapPin,
  ArrowLeft,
  Loader2,
  RefreshCw,
  X,
  CreditCard,
  ReceiptText,
  AlertCircle,
  DollarSign,
  Activity,
  Mail,
  Phone,
  Tag,
  Clock,
} from "lucide-react";
import { Drawer } from "@/components/admin/Drawer";

interface VendasResumo {
  valor: number;
  quantidade: number;
}

interface VendaCategoria {
  categoriaId: string;
  nome: string;
  distancia: string;
  quantidade: number;
  valorTotal: number;
}

interface Transacao {
  id: string;
  valor: number;
  valorLiquido: number;
  taxaGateway: number;
  metodoPagamento: string;
  status: string;
  criadoEm: string;
  pagamentoEm: string | null;
  inscricao: {
    id: string;
    nomeAtleta: string;
    cpf: string;
    email: string;
    telefone: string;
    dataNascimento: string;
    cidade: string;
    estado: string;
    categoria: { nome: string; distancia: string };
  } | null;
}

interface EventoDetalhe {
  evento: {
    id: string;
    titulo: string;
    dataEvento: string;
    cidade: string;
    estado: string;
  };
  resumo: {
    confirmadas: VendasResumo;
    pendentes: VendasResumo;
    naoFinalizadas: VendasResumo;
    reembolsadas: VendasResumo;
  };
  transacoes: Transacao[];
  vendasPorCategoria: VendaCategoria[];
}

function formatCurrency(valor: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(valor / 100);
}

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatDateTime(dateString: string) {
  return new Date(dateString).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatMetodo(metodo: string) {
  const map: Record<string, string> = {
    PIX: "PIX",
    CARTAO_CREDITO: "Cartão de Crédito",
    CARTAO_DEBITO: "Cartão de Débito",
    BOLETO: "Boleto",
  };
  return map[metodo] ?? metodo;
}

function formatCpf(cpf: string) {
  return cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
}

function formatTelefone(tel: string) {
  const d = tel.replace(/\D/g, "");
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return tel;
}

const statusConfig: Record<string, { label: string; className: string }> = {
  APROVADO: { label: "Aprovado", className: "bg-emerald-100 text-emerald-700" },
  PENDENTE: { label: "Pendente", className: "bg-yellow-100 text-yellow-700" },
  PROCESSANDO: { label: "Processando", className: "bg-blue-100 text-blue-700" },
  EXPIRADO: { label: "Expirado", className: "bg-red-100 text-red-600" },
  RECUSADO: { label: "Recusado", className: "bg-red-100 text-red-600" },
  CANCELADO: { label: "Cancelado", className: "bg-slate-100 text-slate-600" },
  REEMBOLSADO: { label: "Reembolsado", className: "bg-purple-100 text-purple-700" },
  ESTORNADO: { label: "Estornado", className: "bg-purple-100 text-purple-700" },
};

function getTransacaoConfig(t: Transacao): { label: string; className: string } {
  if (t.status === "EXPIRADO" && t.metodoPagamento === "PIX") {
    return { label: "PIX Expirado", className: "bg-orange-100 text-orange-700" };
  }
  if (t.status === "RECUSADO") {
    return { label: "Cartão Recusado", className: "bg-red-100 text-red-600" };
  }
  return statusConfig[t.status] ?? { label: t.status, className: "bg-slate-100 text-slate-600" };
}

export default function FaturamentoEventoPage() {
  const params = useParams();
  const router = useRouter();
  const eventoId = params.id as string;

  const [data, setData] = useState<EventoDetalhe | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalTransacao, setModalTransacao] = useState<Transacao | null>(null);
  const [filtroStatus, setFiltroStatus] = useState<"TODOS" | "CONFIRMADAS" | "NAO_FINALIZADAS" | "REEMBOLSADAS">("TODOS");

  // Reembolso
  const [motivoReembolso, setMotivoReembolso] = useState("");
  const [reembolsando, setReembolsando] = useState(false);
  const [erroReembolso, setErroReembolso] = useState<string | null>(null);

  useEffect(() => {
    fetchDetalhe();
  }, [eventoId]);

  async function handleReembolsar() {
    if (!modalTransacao || !motivoReembolso.trim()) return;
    setReembolsando(true);
    setErroReembolso(null);
    try {
      const res = await apiFetch(`/admin/inscricoes/${modalTransacao.inscricao?.id}/reembolso`, {
        method: "POST",
        body: JSON.stringify({ motivo: motivoReembolso }),
      });
      const resData = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErroReembolso(resData.error || "Erro ao processar reembolso.");
        return;
      }
      setModalTransacao(null);
      setMotivoReembolso("");
      await fetchDetalhe();
    } catch (err: any) {
      if (err.message !== "SESSION_EXPIRED") {
        setErroReembolso("Erro de rede. Tente novamente.");
      }
    } finally {
      setReembolsando(false);
    }
  }

  async function fetchDetalhe() {
    setLoading(true);
    try {
      const response = await apiFetch(`/pagamentos/admin/faturamento/${eventoId}`);
      if (response.ok) {
        const json = await response.json();
        setData(json);
      } else if (response.status === 404) {
        router.push("/admin/faturamento");
      }
    } catch (error) {
      console.error("Erro ao buscar faturamento do evento:", error);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return <Loading />;
  }

  if (!data) return null;

  const { evento, resumo, transacoes, vendasPorCategoria } = data;

  const STATUS_GRUPOS = {
    CONFIRMADAS: ["APROVADO"],
    NAO_FINALIZADAS: ["EXPIRADO", "RECUSADO", "CANCELADO", "PENDENTE", "PROCESSANDO"],
    REEMBOLSADAS: ["REEMBOLSADO", "ESTORNADO"],
  };

  const transacoesFiltradas =
    filtroStatus === "TODOS"
      ? transacoes
      : transacoes.filter((t) => STATUS_GRUPOS[filtroStatus].includes(t.status));

  const totalGeral =
    resumo.confirmadas.valor +
    resumo.pendentes.valor +
    resumo.naoFinalizadas.valor +
    resumo.reembolsadas.valor;

  return (
    <div className="space-y-6">
      {/* Header Premium */}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <button
            onClick={() => router.back()}
            className="mt-1 p-2 text-slate-400 hover:text-slate-900 hover:bg-white rounded-xl border border-transparent hover:border-slate-200 transition-all shadow-sm shadow-transparent hover:shadow-sm shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl md:text-3xl font-extrabold text-slate-900 tracking-tight">{evento.titulo}</h1>
              {new Date(evento.dataEvento) < new Date() && (
                <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[10px] font-bold bg-slate-200 text-slate-600 uppercase tracking-widest shrink-0">
                  <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                  Apurado
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-500 mt-2 font-medium">
              <span className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-md border border-slate-200 shadow-sm">
                <Calendar className="w-4 h-4 text-slate-400" />
                {formatDate(evento.dataEvento)}
              </span>
              <span className="flex items-center gap-1.5 bg-white px-2.5 py-1 rounded-md border border-slate-200 shadow-sm">
                <MapPin className="w-4 h-4 text-slate-400" />
                {evento.cidade}/{evento.estado}
              </span>
            </div>
          </div>
        </div>

        <button
          onClick={fetchDetalhe}
          disabled={loading}
          className="flex items-center justify-center gap-2 px-5 py-2.5 bg-white border border-slate-200 rounded-xl text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-all font-semibold shadow-sm w-full md:w-auto disabled:opacity-70 disabled:cursor-wait"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          Sincronizar Caixa
        </button>
      </div>

      {/* Faturamento (Receita Líquida Hero Card) */}
      <div className="bg-white rounded-2xl p-6 border border-emerald-100 shadow-sm relative overflow-hidden flex flex-col justify-between">
        <div className="absolute top-0 right-0 p-4 opacity-[0.03] pointer-events-none">
          <DollarSign className="w-40 h-40 text-emerald-900" />
        </div>
        <div>
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center shrink-0">
              <CheckCircle className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <span className="text-emerald-700 text-xs font-bold uppercase tracking-wider">Receita Líquida Estimada</span>
              <p className="text-slate-500 text-[10px] font-medium uppercase tracking-wider mt-0.5">Faturamento limpo de reembolsos</p>
            </div>
          </div>

          <div className="mt-4 flex items-end gap-3 z-10 relative">
            <p className="text-4xl md:text-5xl font-extrabold text-emerald-600 tracking-tight">{formatCurrency(resumo.confirmadas.valor)}</p>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 pt-4 border-t border-slate-100 relative z-10">
          <div>
            <p className="text-xs text-slate-500 font-medium uppercase tracking-wider mb-0.5">Volume Bruto</p>
            <p className="font-semibold text-slate-700">{formatCurrency(totalGeral)}</p>
          </div>
          <div className="hidden sm:block w-px h-8 bg-slate-200" />
          <div>
            <p className="text-xs text-slate-500 font-medium uppercase tracking-wider mb-0.5">TKT Médio</p>
            <p className="font-semibold text-slate-700">
              {resumo.confirmadas.quantidade > 0 ? formatCurrency(resumo.confirmadas.valor / resumo.confirmadas.quantidade) : "R$ 0,00"}
            </p>
          </div>
          <div className="hidden sm:block w-px h-8 bg-slate-200" />
          <div>
            <p className="text-xs text-slate-500 font-medium uppercase tracking-wider mb-0.5">Saúde / Conversão</p>
            <div className="flex items-center gap-2">
              <p className="font-semibold text-slate-700">
                {totalGeral > 0 ? ((resumo.confirmadas.valor / totalGeral) * 100).toFixed(1) : "0"}%
              </p>
              {totalGeral > 0 && (
                <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden flex justify-start">
                  <div className="bg-emerald-500 h-full" style={{ width: `${(resumo.confirmadas.valor / totalGeral) * 100}%` }} />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Pendentes + Pagamentos Suspensos + Reembolsos */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-amber-100 shadow-sm flex items-center justify-between group">
          <div>
            <div className="flex items-center gap-2.5 mb-1.5">
              <div className="w-8 h-8 bg-amber-50 rounded-lg flex items-center justify-center">
                <Clock className="w-4 h-4 text-amber-500" />
              </div>
              <span className="text-slate-500 text-xs font-bold uppercase tracking-wider">Pendentes</span>
            </div>
            <p className="text-2xl font-bold text-amber-500">{formatCurrency(resumo.pendentes.valor)}</p>
            <p className="text-xs text-slate-400 mt-0.5 font-medium">{resumo.pendentes.quantidade} aguardando pagamento</p>
          </div>
          <div className="hidden sm:flex text-slate-300 group-hover:text-amber-200 transition-colors">
            <Clock className="w-12 h-12 stroke-[1.5]" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm flex items-center justify-between group">
          <div>
            <div className="flex items-center gap-2.5 mb-1.5">
              <div className="w-8 h-8 bg-red-50 rounded-lg flex items-center justify-center">
                <XCircle className="w-4 h-4 text-red-500" />
              </div>
              <span className="text-slate-500 text-xs font-bold uppercase tracking-wider">Pagamentos Suspensos</span>
            </div>
            <p className="text-2xl font-bold text-red-500">{formatCurrency(resumo.naoFinalizadas.valor)}</p>
            <p className="text-xs text-slate-400 mt-0.5 font-medium">{resumo.naoFinalizadas.quantidade} recusas, abandonos ou expirações</p>
          </div>
          <div className="hidden sm:flex text-slate-300 group-hover:text-red-200 transition-colors">
            <Activity className="w-12 h-12 stroke-[1.5]" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm flex items-center justify-between group">
          <div>
            <div className="flex items-center gap-2.5 mb-1.5">
              <div className="w-8 h-8 bg-purple-50 rounded-lg flex items-center justify-center">
                <TrendingDown className="w-4 h-4 text-purple-600" />
              </div>
              <span className="text-slate-500 text-xs font-bold uppercase tracking-wider">Estornos & Reembolsos</span>
            </div>
            <p className="text-2xl font-bold text-purple-600">{formatCurrency(resumo.reembolsadas.valor)}</p>
            <p className="text-xs text-slate-400 mt-0.5 font-medium">{resumo.reembolsadas.quantidade} transações devolvidas aos clientes</p>
          </div>
          <div className="hidden sm:flex text-slate-300 group-hover:text-purple-200 transition-colors">
            <TrendingDown className="w-12 h-12 stroke-[1.5]" />
          </div>
        </div>
      </div>

      {/* Vendas por Categoria */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm flex flex-col overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2.5">
          <div className="w-8 h-8 bg-[#ed7424]/10 rounded-lg flex items-center justify-center shrink-0">
            <Tag className="w-4 h-4 text-[#ed7424]" />
          </div>
          <span className="text-slate-700 text-xs font-bold uppercase tracking-wider">Vendas por Categoria</span>
          {vendasPorCategoria.length > 0 && (
            <span className="ml-auto text-xs font-bold text-slate-400">{vendasPorCategoria.reduce((s, c) => s + c.quantidade, 0)} total</span>
          )}
        </div>

        {vendasPorCategoria.length === 0 ? (
          <div className="flex-1 flex items-center justify-center p-8">
            <p className="text-sm text-slate-400 text-center">Nenhuma venda confirmada</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-50 flex-1">
            {(() => {
              const totalVendas = vendasPorCategoria.reduce((s, c) => s + c.valorTotal, 0);
              return vendasPorCategoria.map((cat) => {
                const pct = totalVendas > 0 ? (cat.valorTotal / totalVendas) * 100 : 0;
                return (
                  <div key={cat.categoriaId} className="px-5 py-3.5 flex items-center justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-slate-800 text-sm truncate">{cat.nome}</p>
                      <div className="flex items-center gap-2 mt-1.5">
                        <div className="h-1.5 bg-slate-100 rounded-full w-24 overflow-hidden">
                          <div className="h-full bg-[#ed7424] rounded-full transition-all" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="text-xs text-slate-400 font-medium">{cat.quantidade} venda{cat.quantidade !== 1 ? "s" : ""}</span>
                      </div>
                    </div>
                    <span className="font-bold text-slate-900 text-sm shrink-0">{formatCurrency(cat.valorTotal)}</span>
                  </div>
                );
              });
            })()}
          </div>
        )}
      </div>

      {/* Tabela de Transações SaaS */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden mt-6">
        <div className="p-5 border-b border-slate-100 bg-slate-50/50">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Histórico de Transações</h2>
              <p className="text-sm text-slate-500 mt-0.5">As 50 operações mais recentes deste evento</p>
            </div>

            {/* Filter Pills */}
            <div className="flex bg-slate-100 p-1 rounded-xl overflow-x-auto hide-scrollbar max-w-full">
              {(["TODOS", "CONFIRMADAS", "NAO_FINALIZADAS", "REEMBOLSADAS"] as const).map((f) => {
                const labels = { TODOS: "Todas", CONFIRMADAS: "Pagas", NAO_FINALIZADAS: "Abandonos", REEMBOLSADAS: "Estornos" };
                return (
                  <button
                    key={f}
                    onClick={() => setFiltroStatus(f)}
                    className={`px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${filtroStatus === f
                      ? "bg-white text-slate-900 shadow-sm"
                      : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"
                      }`}
                  >
                    {labels[f]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {transacoes.length === 0 ? (
          <div className="p-12 flex flex-col items-center justify-center text-center">
            <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mb-4">
              <CreditCard className="w-8 h-8 text-slate-300" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-1">Nenhuma transação</h3>
            <p className="text-slate-500 text-sm max-w-xs">Este evento ainda não gerou nenhuma movimentação financeira no gateway.</p>
          </div>
        ) : transacoesFiltradas.length === 0 ? (
          <div className="p-12 flex flex-col items-center justify-center text-center">
            <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mb-4">
              <CreditCard className="w-8 h-8 text-slate-300" />
            </div>
            <h3 className="text-lg font-bold text-slate-900 mb-1">Nenhum resultado</h3>
            <p className="text-slate-500 text-sm max-w-xs">Não existem transações para o filtro selecionado.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[800px]">
              <thead>
                <tr className="bg-white border-b border-slate-100 text-xs font-bold text-slate-400 uppercase tracking-widest text-left">
                  <th className="px-6 py-4 rounded-tl-xl font-semibold">Cliente</th>
                  <th className="px-6 py-4 font-semibold">Pagamento</th>
                  <th className="px-6 py-4 font-semibold text-right">Líquido Recebido</th>
                  <th className="px-6 py-4 rounded-tr-xl font-semibold text-center">Situação Final</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {transacoesFiltradas.map((t) => {
                  const status = getTransacaoConfig(t);
                  return (
                    <tr
                      key={t.id}
                      onClick={() => { setModalTransacao(t); setMotivoReembolso(""); setErroReembolso(null); }}
                      className="group hover:bg-slate-50/80 transition-colors cursor-pointer"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center font-bold text-sm shrink-0 border border-orange-100">
                            {t.inscricao?.nomeAtleta?.charAt(0)?.toUpperCase() ?? '—'}
                          </div>
                          <div>
                            <p className="font-semibold text-slate-900 group-hover:text-[#ed7424] transition-colors">{t.inscricao?.nomeAtleta ?? 'Inscrição removida'}</p>
                            <p className="text-xs text-slate-500 mt-0.5">{t.inscricao?.email ?? '—'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <p className="font-medium text-slate-700 flex items-center gap-1.5">
                          {formatMetodo(t.metodoPagamento)}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-1 uppercase tracking-wider font-semibold">
                          {formatDateTime(t.criadoEm)}
                        </p>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex flex-col items-end">
                          <span className="font-bold text-slate-900">{formatCurrency(t.valorLiquido || t.valor)}</span>
                          {t.taxaGateway > 0 ? (
                            <span className="text-[10px] text-slate-400 font-semibold line-through mt-0.5">
                              Bruto: {formatCurrency(t.valor)}
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-400 font-semibold mt-0.5">
                              Bruto igual ao Líquido
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className={`inline-flex items-center justify-center px-3 py-1 rounded-md text-[11px] font-bold uppercase tracking-wider border border-current ${status.className} bg-white bg-opacity-10`}>
                          {status.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Drawer de Detalhes da Transação (Substitui Modal Antigo) */}
      <Drawer
        isOpen={modalTransacao !== null}
        onClose={() => { setModalTransacao(null); setMotivoReembolso(""); setErroReembolso(null); }}
        title="Recibo da Transação"
      >
        {modalTransacao && (
          <div className="space-y-6">

            {/* Cabecalho Simples */}
            <div className="text-center pb-6 border-b border-slate-100 border-dashed">
              <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mx-auto mb-3">
                <ReceiptText className="w-8 h-8 text-slate-300" />
              </div>
              <h3 className="text-2xl font-bold text-slate-900">{formatCurrency(modalTransacao.valorLiquido || modalTransacao.valor)}</h3>
              <p className="text-sm text-slate-500 font-medium mt-1">{formatMetodo(modalTransacao.metodoPagamento)}</p>
              <div className="mt-3">
                <span className={`inline-flex px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider ${getTransacaoConfig(modalTransacao).className}`}>
                  {getTransacaoConfig(modalTransacao).label}
                </span>
              </div>
            </div>

            {/* Dados do Atleta */}
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Emitido para</p>
              <div className="bg-slate-50 rounded-xl p-4 space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-gradient-to-br from-[#ed7424] to-[#de5a1a] rounded-xl flex items-center justify-center shrink-0">
                    <span className="text-white font-bold text-sm">
                      {modalTransacao.inscricao?.nomeAtleta?.charAt(0)?.toUpperCase() ?? '?'}
                    </span>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900">{modalTransacao.inscricao?.nomeAtleta ?? '—'}</p>
                    <p className="text-xs text-slate-500">{modalTransacao.inscricao?.cpf ? formatCpf(modalTransacao.inscricao.cpf) : '—'}</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-2 pt-1">
                  <div className="flex items-center gap-2 text-sm text-slate-600">
                    <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                    <span className="truncate">{modalTransacao.inscricao?.email ?? '—'}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-slate-600">
                    <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                    <span>{modalTransacao.inscricao?.telefone ? formatTelefone(modalTransacao.inscricao.telefone) : '—'}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Dados Financeiros */}
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Discriminação</p>
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Inscrição</span>
                  <span className="font-medium text-slate-900 border-b border-transparent">{modalTransacao.inscricao?.categoria?.nome ?? '—'}</span>
                </div>

                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Subtotal (Bruto)</span>
                  <span className="font-semibold text-slate-900">{formatCurrency(modalTransacao.valor)}</span>
                </div>

                {modalTransacao.taxaGateway > 0 && (
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Custo Financeiro</span>
                    <span className="font-medium text-red-500">- {formatCurrency(modalTransacao.taxaGateway)}</span>
                  </div>
                )}

                <div className="flex justify-between text-sm pt-3 border-t border-slate-100 border-dashed">
                  <span className="font-bold text-slate-700">Total Líquido</span>
                  <span className="font-bold text-emerald-600 text-base">{formatCurrency(modalTransacao.valorLiquido || modalTransacao.valor)}</span>
                </div>
              </div>
            </div>

            {/* Timeline */}
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Timeline</p>
              <div className="space-y-3 bg-slate-50 p-4 rounded-xl">
                <div className="flex justify-between text-sm">
                  <span className="text-slate-500">Emissão</span>
                  <span className="text-slate-700 font-medium tracking-tight">{formatDateTime(modalTransacao.criadoEm)}</span>
                </div>
                {modalTransacao.pagamentoEm && (
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Confirmação</span>
                    <span className="text-emerald-700 font-medium tracking-tight">{formatDateTime(modalTransacao.pagamentoEm)}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Ações Extra & Reembolso */}
            <div className="pt-4 border-t border-slate-100 space-y-4">
              {/* Contato Direto */}
              <div className="flex gap-3">
                <a
                  href={`mailto:${modalTransacao.inscricao?.email ?? ''}`}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-semibold transition-colors"
                >
                  <Mail className="w-4 h-4" /> E-mail
                </a>
                <a
                  href={`https://wa.me/55${(modalTransacao.inscricao?.telefone ?? '').replace(/\D/g, "")}`}
                  target="_blank"
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-xl text-sm font-semibold transition-colors"
                >
                  <Phone className="w-4 h-4" /> WhatsApp
                </a>
              </div>

              {/* Bloco de Risco / Reembolso */}
              {modalTransacao.status === "APROVADO" && (
                <div className="bg-red-50 border border-red-100 rounded-xl p-5 mt-4">
                  <p className="text-xs font-bold text-red-800 uppercase tracking-wider mb-1 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4" /> Solicitar Reembolso
                  </p>
                  <p className="text-xs text-red-600 mb-4 opacity-80">
                    Ao processar, o valor líquido será estornado da conta e devolvido ao atleta. Esta ação não pode ser desfeita.
                  </p>

                  {erroReembolso && (
                    <div className="flex items-center gap-2 px-3 py-2.5 bg-red-100 text-red-700 rounded-lg text-sm mb-3">
                      {erroReembolso}
                    </div>
                  )}

                  <textarea
                    value={motivoReembolso}
                    onChange={(e) => setMotivoReembolso(e.target.value)}
                    placeholder="Especifique o motivo do estorno..."
                    rows={2}
                    className="w-full px-4 py-2.5 border border-red-200 bg-white rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:border-red-400 resize-none text-sm mb-3 shadow-sm"
                  />
                  <button
                    onClick={handleReembolsar}
                    disabled={reembolsando || !motivoReembolso.trim()}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-red-600 text-white rounded-lg text-sm font-bold hover:bg-red-700 transition-colors disabled:opacity-60 shadow-sm shadow-red-600/20"
                  >
                    {reembolsando ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ReceiptText className="w-4 h-4" />
                    )}
                    Efetivar Devolução
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
