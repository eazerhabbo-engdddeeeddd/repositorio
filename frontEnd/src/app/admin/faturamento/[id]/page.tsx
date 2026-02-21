"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import {
  CheckCircle,
  CreditCard,
  XCircle,
  TrendingDown,
  Calendar,
  MapPin,
  ArrowLeft,
  Loader2,
  RefreshCw,
} from "lucide-react";

interface VendasResumo {
  valor: number;
  quantidade: number;
}

interface Transacao {
  id: string;
  valor: number;
  metodoPagamento: string;
  status: string;
  criadoEm: string;
  pagamentoEm: string | null;
  inscricao: {
    nomeAtleta: string;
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
    pendentes: VendasResumo;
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

const statusConfig: Record<string, { label: string; className: string }> = {
  APROVADO: { label: "Aprovado", className: "bg-emerald-100 text-emerald-700" },
  PENDENTE: { label: "Pendente", className: "bg-yellow-100 text-yellow-700" },
  PROCESSANDO: { label: "Processando", className: "bg-blue-100 text-blue-700" },
  EXPIRADO: { label: "Expirado", className: "bg-red-100 text-red-600" },
  RECUSADO: { label: "Recusado", className: "bg-red-100 text-red-600" },
  REEMBOLSADO: { label: "Reembolsado", className: "bg-purple-100 text-purple-700" },
  ESTORNADO: { label: "Estornado", className: "bg-purple-100 text-purple-700" },
};

export default function FaturamentoEventoPage() {
  const params = useParams();
  const router = useRouter();
  const eventoId = params.id as string;

  const [data, setData] = useState<EventoDetalhe | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDetalhe();
  }, [eventoId]);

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
  const totalGeral =
    resumo.confirmadas.valor +
    resumo.pendentes.valor +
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
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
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
            <div className="w-10 h-10 bg-yellow-50 rounded-xl flex items-center justify-center">
              <CreditCard className="w-5 h-5 text-yellow-600" />
            </div>
            <span className="text-slate-500 text-sm">Pendentes</span>
          </div>
          <p className="text-2xl font-bold text-yellow-600">{formatCurrency(resumo.pendentes.valor)}</p>
          <p className="text-xs text-slate-400 mt-1">{resumo.pendentes.quantidade} transações</p>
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
            {resumo.pendentes.valor > 0 && (
              <div className="bg-yellow-500" style={{ width: `${(resumo.pendentes.valor / totalGeral) * 100}%` }} />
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
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-yellow-500 inline-block" />Pendentes</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-red-400 inline-block" />Não Finalizadas</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-purple-500 inline-block" />Reembolsadas</span>
          </div>
        </div>
      )}

      {/* Tabela de Transações */}
      <div className="bg-white rounded-2xl border border-slate-100">
        <div className="p-5 border-b border-slate-100">
          <h2 className="text-base font-bold text-slate-900">Últimas Transações</h2>
          <p className="text-sm text-slate-500 mt-0.5">As 50 transações mais recentes deste evento</p>
        </div>

        {transacoes.length === 0 ? (
          <div className="p-8 text-center">
            <CreditCard className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-500 text-sm">Nenhuma transação registrada para este evento</p>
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
                {transacoes.map((t) => {
                  const status = statusConfig[t.status] ?? { label: t.status, className: "bg-slate-100 text-slate-600" };
                  return (
                    <tr key={t.id} className="hover:bg-slate-50/50 transition-colors">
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
    </div>
  );
}
