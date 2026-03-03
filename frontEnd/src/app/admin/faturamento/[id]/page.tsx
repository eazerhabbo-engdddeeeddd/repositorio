"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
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
  Phone,
  Mail,
  ReceiptText,
  AlertCircle,
} from "lucide-react";

interface VendasResumo {
  valor: number;
  quantidade: number;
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
    lote?: { nome: string } | null;
  };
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
    naoFinalizadas: VendasResumo;
    reembolsadas: VendasResumo;
  };
  transacoes: Transacao[];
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
      const res = await apiFetch(`/admin/inscricoes/${modalTransacao.inscricao.id}/reembolso`, {
        method: "POST",
        body: JSON.stringify({ motivo: motivoReembolso }),
      });
      const resData = await res.json();
      if (!res.ok) {
        setErroReembolso(resData.error || "Erro ao processar reembolso.");
        return;
      }
      setModalTransacao(null);
      setMotivoReembolso("");
      await fetchDetalhe();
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
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-[#ed7424]" />
      </div>
    );
  }

  if (!data) return null;

  const { evento, resumo, transacoes } = data;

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
    resumo.naoFinalizadas.valor +
    resumo.reembolsadas.valor;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <button
            onClick={() => router.back()}
            className="mt-1 p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{evento.titulo}</h1>
            <div className="flex items-center gap-4 text-sm text-slate-500 mt-1">
              <span className="flex items-center gap-1">
                <Calendar className="w-4 h-4" />
                {formatDate(evento.dataEvento)}
              </span>
              <span className="flex items-center gap-1">
                <MapPin className="w-4 h-4" />
                {evento.cidade}/{evento.estado}
              </span>
            </div>
          </div>
        </div>
        <button
          onClick={fetchDetalhe}
          className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 transition-colors text-sm font-medium shrink-0"
        >
          <RefreshCw className="w-4 h-4" />
          Atualizar
        </button>
      </div>

      {/* Cards de Resumo */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-100">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-emerald-600" />
            </div>
            <span className="text-slate-500 text-sm">Confirmadas</span>
          </div>
          <p className="text-2xl font-bold text-emerald-600">{formatCurrency(resumo.confirmadas.valor)}</p>
          <p className="text-xs text-slate-400 mt-1">{resumo.confirmadas.quantidade} transações</p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-100">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center">
              <XCircle className="w-5 h-5 text-red-500" />
            </div>
            <span className="text-slate-500 text-sm">Não Finalizadas</span>
          </div>
          <p className="text-2xl font-bold text-red-500">{formatCurrency(resumo.naoFinalizadas.valor)}</p>
          <p className="text-xs text-slate-400 mt-1">{resumo.naoFinalizadas.quantidade} transações</p>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-100">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-purple-50 rounded-xl flex items-center justify-center">
              <TrendingDown className="w-5 h-5 text-purple-600" />
            </div>
            <span className="text-slate-500 text-sm">Reembolsadas</span>
          </div>
          <p className="text-2xl font-bold text-purple-600">{formatCurrency(resumo.reembolsadas.valor)}</p>
          <p className="text-xs text-slate-400 mt-1">{resumo.reembolsadas.quantidade} transações</p>
        </div>
      </div>

      {/* Barra de distribuição */}
      {totalGeral > 0 && (
        <div className="bg-white rounded-2xl p-5 border border-slate-100">
          <p className="text-sm font-semibold text-slate-700 mb-3">Distribuição do Faturamento</p>
          <div className="flex h-3 rounded-full overflow-hidden bg-slate-100 mb-3">
            {resumo.confirmadas.valor > 0 && (
              <div className="bg-emerald-500" style={{ width: `${(resumo.confirmadas.valor / totalGeral) * 100}%` }} />
            )}
            {resumo.naoFinalizadas.valor > 0 && (
              <div className="bg-red-400" style={{ width: `${(resumo.naoFinalizadas.valor / totalGeral) * 100}%` }} />
            )}
            {resumo.reembolsadas.valor > 0 && (
              <div className="bg-purple-500" style={{ width: `${(resumo.reembolsadas.valor / totalGeral) * 100}%` }} />
            )}
          </div>
          <div className="flex flex-wrap gap-4 text-xs text-slate-500">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />Confirmadas</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-red-400 inline-block" />Não Finalizadas</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-purple-500 inline-block" />Reembolsadas</span>
          </div>
        </div>
      )}

      {/* Tabela de Transações */}
      <div className="bg-white rounded-2xl border border-slate-100">
        <div className="p-5 border-b border-slate-100">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">Últimas Transações</h2>
              <p className="text-sm text-slate-500 mt-0.5">As 50 transações mais recentes deste evento</p>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {(["TODOS", "CONFIRMADAS", "NAO_FINALIZADAS", "REEMBOLSADAS"] as const).map((f) => {
                const labels = { TODOS: "Todos", CONFIRMADAS: "Confirmadas", NAO_FINALIZADAS: "Não Finalizadas", REEMBOLSADAS: "Reembolsadas" };
                const idle = { TODOS: "bg-slate-100 text-slate-600 hover:bg-slate-200", CONFIRMADAS: "bg-emerald-50 text-emerald-700 hover:bg-emerald-100", NAO_FINALIZADAS: "bg-red-50 text-red-600 hover:bg-red-100", REEMBOLSADAS: "bg-purple-50 text-purple-700 hover:bg-purple-100" };
                const active = { TODOS: "bg-slate-700 text-white", CONFIRMADAS: "bg-emerald-600 text-white", NAO_FINALIZADAS: "bg-red-500 text-white", REEMBOLSADAS: "bg-purple-600 text-white" };
                return (
                  <button
                    key={f}
                    onClick={() => setFiltroStatus(f)}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition-all ${filtroStatus === f ? active[f] : idle[f]}`}
                  >
                    {labels[f]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {transacoes.length === 0 ? (
          <div className="p-8 text-center">
            <CreditCard className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500 text-sm">Nenhuma transação registrada para este evento</p>
          </div>
        ) : transacoesFiltradas.length === 0 ? (
          <div className="p-8 text-center">
            <CreditCard className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500 text-sm">Nenhuma transação nesta categoria</p>
          </div>
        ) : (
          <div>
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100">
                  <th className="text-left px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Data</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Atleta</th>
                  <th className="text-left px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider hidden md:table-cell">Método</th>
                  <th className="text-right px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Valor</th>
                  <th className="text-center px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {transacoesFiltradas.map((t) => {
                  const status = getTransacaoConfig(t);
                  return (
                    <tr
                      key={t.id}
                      onClick={() => { setModalTransacao(t); setMotivoReembolso(""); setErroReembolso(null); }}
                      className="hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <td className="px-5 py-3.5 text-slate-600 whitespace-nowrap">
                        {formatDateTime(t.criadoEm)}
                      </td>
                      <td className="px-5 py-3.5 font-medium text-slate-900">
                        {t.inscricao.nomeAtleta}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 hidden md:table-cell">
                        {formatMetodo(t.metodoPagamento)}
                      </td>
                      <td className="px-5 py-3.5 text-right font-semibold text-slate-900">
                        {formatCurrency(t.valor)}
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        <span className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium ${status.className}`}>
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

      {/* Modal de Detalhes da Transação */}
      {modalTransacao && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            {/* Header do modal */}
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Detalhes da Transação</h2>
                <p className="text-sm text-slate-500 mt-0.5">{formatDateTime(modalTransacao.criadoEm)}</p>
              </div>
              <button
                onClick={() => { setModalTransacao(null); setMotivoReembolso(""); setErroReembolso(null); }}
                className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {/* Dados do Atleta */}
              <div>
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Dados do Atleta</p>
                <div className="bg-slate-50 rounded-xl p-4 space-y-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-[#ed7424] to-[#de5a1a] rounded-xl flex items-center justify-center shrink-0">
                      <span className="text-white font-bold text-sm">
                        {modalTransacao.inscricao.nomeAtleta.charAt(0).toUpperCase()}
                      </span>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900">{modalTransacao.inscricao.nomeAtleta}</p>
                      <p className="text-sm text-slate-500">{formatCpf(modalTransacao.inscricao.cpf)}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 gap-2 pt-1">
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                      <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>{modalTransacao.inscricao.email}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                      <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>{formatTelefone(modalTransacao.inscricao.telefone)}</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                      <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                      <span>{modalTransacao.inscricao.cidade}/{modalTransacao.inscricao.estado}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Dados da Inscrição */}
              <div>
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Inscrição</p>
                <div className="bg-slate-50 rounded-xl p-4 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Categoria</span>
                    <span className="font-medium text-slate-900">{modalTransacao.inscricao.categoria.nome}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Distância</span>
                    <span className="font-medium text-slate-900">{modalTransacao.inscricao.categoria.distancia}</span>
                  </div>
                  {modalTransacao.inscricao.lote && (
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">Lote</span>
                      <span className="font-medium text-slate-900">{modalTransacao.inscricao.lote.nome}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Dados do Pagamento */}
              <div>
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Pagamento</p>
                <div className="bg-slate-50 rounded-xl p-4 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Status</span>
                    <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${getTransacaoConfig(modalTransacao).className}`}>
                      {getTransacaoConfig(modalTransacao).label}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Método</span>
                    <span className="font-medium text-slate-900">{formatMetodo(modalTransacao.metodoPagamento)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Valor Bruto</span>
                    <span className="font-semibold text-slate-900">{formatCurrency(modalTransacao.valor)}</span>
                  </div>
                  {modalTransacao.taxaGateway > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">Taxa Gateway</span>
                      <span className="font-medium text-red-500">- {formatCurrency(modalTransacao.taxaGateway)}</span>
                    </div>
                  )}
                  {modalTransacao.taxaGateway > 0 && (
                    <div className="flex justify-between text-sm border-t border-slate-200 pt-2 mt-1">
                      <span className="text-slate-500">Valor Líquido</span>
                      <span className="font-bold text-emerald-600">{formatCurrency(modalTransacao.valorLiquido)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm border-t border-slate-200 pt-2 mt-1">
                    <span className="text-slate-500">Criado em</span>
                    <span className="text-slate-700">{formatDateTime(modalTransacao.criadoEm)}</span>
                  </div>
                  {modalTransacao.pagamentoEm && (
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">Pago em</span>
                      <span className="text-slate-700">{formatDateTime(modalTransacao.pagamentoEm)}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Ações */}
              <div className="flex gap-3 pt-1">
                <a
                  href={`mailto:${modalTransacao.inscricao.email}`}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-medium transition-colors"
                >
                  <Mail className="w-4 h-4" />
                  Enviar Email
                </a>
                <a
                  href={`tel:${modalTransacao.inscricao.telefone}`}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-medium transition-colors"
                >
                  <Phone className="w-4 h-4" />
                  Ligar
                </a>
              </div>

              {/* Reembolso — só para pagamentos APROVADO */}
              {modalTransacao.status === "APROVADO" && (
                <div className="border-t border-slate-100 pt-4 space-y-3">
                  <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Reembolso</p>
                  {erroReembolso && (
                    <div className="flex items-center gap-2 px-3 py-2.5 bg-red-50 text-red-700 rounded-xl text-sm border border-red-100">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      {erroReembolso}
                    </div>
                  )}
                  <textarea
                    value={motivoReembolso}
                    onChange={(e) => setMotivoReembolso(e.target.value)}
                    placeholder="Motivo do reembolso (obrigatório)"
                    rows={2}
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-purple-500 resize-none text-sm"
                  />
                  <button
                    onClick={handleReembolsar}
                    disabled={reembolsando || !motivoReembolso.trim()}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-purple-600 text-white rounded-xl text-sm font-medium hover:bg-purple-700 transition-colors disabled:opacity-60"
                  >
                    {reembolsando ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ReceiptText className="w-4 h-4" />
                    )}
                    Confirmar Reembolso
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
