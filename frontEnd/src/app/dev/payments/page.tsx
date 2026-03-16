"use client";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";

type CardRejection = { motivo: string; count: number };
type MetodoBreakdown = { metodo: string; count: number };
type PaymentsData = {
  kpis: { criados: number; aprovados: number; recusados: number; reembolsados: number };
  inconsistencias: { aprovadoSemConfirmacao: number; confirmadaSemAprovado: number };
  recentes: Array<{ id: string; status: string; metodoPagamento: string; valor: number; criadoEm: string; inscricao: { nomeAtleta: string } }>;
  timing: {
    avgInscricaoToPagamentoMs: number | null;
    avgPagamentoToWebhookMs: number | null;
    avgWebhookToConfirmacaoMs: number | null;
    sampleSize: number;
  };
  cardRejections: CardRejection[];
  metodoBreakdown: MetodoBreakdown[];
};

const statusColor: Record<string, string> = {
  APROVADO: "text-emerald-400",
  PENDENTE: "text-yellow-400",
  RECUSADO: "text-red-400",
  REEMBOLSADO: "text-blue-400",
  EXPIRADO: "text-slate-500",
  CANCELADO: "text-slate-500",
};

const rejectionLabels: Record<string, string> = {
  rejected: "Recusado (genérico)",
  cc_rejected_insufficient_amount: "Saldo insuficiente",
  cc_rejected_bad_filled_card_number: "Número inválido",
  cc_rejected_bad_filled_security_code: "CVV inválido",
  cc_rejected_bad_filled_date: "Data inválida",
  cc_rejected_high_risk: "Alto risco",
  cc_rejected_call_for_authorize: "Requere autorização",
  cc_rejected_card_disabled: "Cartão desabilitado",
  cc_rejected_max_attempts: "Tentativas excedidas",
  cc_rejected_duplicated_payment: "Pagamento duplicado",
  cc_rejected_other_reason: "Outro motivo",
  unknown: "Desconhecido",
};

export default function DevPaymentsPage() {
  const [data, setData] = useState<PaymentsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const load = useCallback(() => {
    apiFetch("/dev/payments").then((r: any) => r.json()).then(setData).finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);
  useAutoRefresh(load, 10_000, autoRefresh);

  if (loading) return <div className="flex items-center justify-center h-64"><div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" /></div>;

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-bold text-slate-100">Pagamentos</h1>
          {autoRefresh && <span className="flex items-center gap-1.5 text-xs text-emerald-500"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />LIVE</span>}
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`text-xs px-2 py-1 rounded border transition-colors ${autoRefresh ? "border-emerald-500/30 text-emerald-400 bg-emerald-500/10" : "border-slate-700 text-slate-500"}`}
          >
            {autoRefresh ? "Auto ●" : "Auto ○"}
          </button>
          <button onClick={load} className="text-xs text-slate-500 hover:text-slate-300 transition-colors">↻ Refresh</button>
        </div>
      </div>

      {data && (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Criados 24h", value: data.kpis.criados, color: "text-slate-100" },
              { label: "Aprovados 24h", value: data.kpis.aprovados, color: "text-emerald-400" },
              { label: "Recusados 24h", value: data.kpis.recusados, color: "text-red-400" },
              { label: "Reembolsados 24h", value: data.kpis.reembolsados, color: "text-blue-400" },
            ].map(({ label, value, color }) => (
              <div key={label} className="bg-slate-900 border border-slate-800 rounded-lg p-4">
                <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">{label}</p>
                <p className={`text-2xl font-bold font-mono ${color}`}>{value}</p>
              </div>
            ))}
          </div>

          {/* Método Breakdown */}
          {data.metodoBreakdown && data.metodoBreakdown.length > 0 && (
            <div>
              <h2 className="text-xs text-slate-500 uppercase tracking-wider mb-3">Métodos de Pagamento (24h)</h2>
              <div className="flex gap-3">
                {data.metodoBreakdown.map(({ metodo, count }) => (
                  <div key={metodo} className="bg-slate-900 border border-slate-800 rounded-lg px-4 py-3">
                    <p className="text-xs text-slate-500">{metodo === "PIX" ? "PIX" : metodo === "CARTAO_CREDITO" ? "Cartão" : metodo}</p>
                    <p className="text-lg font-bold font-mono text-slate-200">{count}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Card Rejection Breakdown */}
          {data.cardRejections && data.cardRejections.length > 0 && (
            <div>
              <h2 className="text-xs text-slate-500 uppercase tracking-wider mb-3">Motivos de Recusa — Cartão (24h)</h2>
              <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-500 text-xs uppercase tracking-wider">
                      <th className="text-left px-4 py-3">Motivo</th>
                      <th className="text-right px-4 py-3">Ocorrências</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.cardRejections.map(({ motivo, count }) => (
                      <tr key={motivo} className="border-b border-slate-800/50">
                        <td className="px-4 py-3 text-slate-300 text-xs">
                          <span className="font-medium">{rejectionLabels[motivo] ?? motivo}</span>
                          <span className="ml-2 text-slate-600 font-mono text-[10px]">{motivo}</span>
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-red-400 font-bold">{count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Timing Cards */}
          <div>
            <h2 className="text-xs text-slate-500 uppercase tracking-wider mb-3">Timing Operacional (últimas 72h · {data.timing.sampleSize} amostras)</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { label: "Inscrição → Pagamento", value: data.timing.avgInscricaoToPagamentoMs },
                { label: "Pagamento → Webhook", value: data.timing.avgPagamentoToWebhookMs },
                { label: "Webhook → Confirmação", value: data.timing.avgWebhookToConfirmacaoMs },
              ].map(({ label, value }) => (
                <div key={label} className="bg-slate-900 border border-slate-800 rounded-lg p-4">
                  <p className="text-xs text-slate-500 mb-1">{label}</p>
                  <p className="text-xl font-bold font-mono text-slate-100">
                    {value !== null ? (value > 60000 ? `${(value / 60000).toFixed(1)}min` : `${(value / 1000).toFixed(1)}s`) : '—'}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {(data.inconsistencias.aprovadoSemConfirmacao > 0 || data.inconsistencias.confirmadaSemAprovado > 0) && (
            <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4">
              <h2 className="text-sm font-bold text-red-400 mb-3">Inconsistências Detectadas</h2>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-slate-500">Pagamento APROVADO + Inscrição ≠ CONFIRMADA</p>
                  <p className="text-xl font-bold font-mono text-red-400">{data.inconsistencias.aprovadoSemConfirmacao}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">Inscrição CONFIRMADA sem Pagamento APROVADO</p>
                  <p className="text-xl font-bold font-mono text-red-400">{data.inconsistencias.confirmadaSemAprovado}</p>
                </div>
              </div>
            </div>
          )}

          <div>
            <h2 className="text-xs text-slate-500 uppercase tracking-wider mb-3">Recentes (24h)</h2>
            <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-slate-800 text-slate-500 text-xs uppercase tracking-wider">
                  <th className="text-left px-4 py-3">Atleta</th>
                  <th className="text-left px-4 py-3">Método</th>
                  <th className="text-right px-4 py-3">Valor</th>
                  <th className="text-left px-4 py-3">Status</th>
                  <th className="text-left px-4 py-3">Data</th>
                </tr></thead>
                <tbody>
                  {data.recentes.map((p) => (
                    <tr key={p.id} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                      <td className="px-4 py-3 text-slate-300 text-xs">{p.inscricao.nomeAtleta}</td>
                      <td className="px-4 py-3 text-slate-400 text-xs font-mono">{p.metodoPagamento}</td>
                      <td className="px-4 py-3 text-right font-mono text-slate-200 text-xs">R$ {(p.valor / 100).toFixed(2)}</td>
                      <td className="px-4 py-3"><span className={`text-xs font-mono ${statusColor[p.status] ?? 'text-slate-400'}`}>{p.status}</span></td>
                      <td className="px-4 py-3 text-slate-500 text-xs">{new Date(p.criadoEm).toLocaleString('pt-BR')}</td>
                    </tr>
                  ))}
                  {data.recentes.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-600">Nenhum pagamento nas últimas 24h.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
