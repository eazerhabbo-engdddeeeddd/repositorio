"use client";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";

// ─── Types ───────────────────────────────────────────────────────────────────

interface RateLimiterInfo {
  configuredRate: number;
  availableTokens: number;
}

interface EmailFailed {
  id: string;
  type: string;
  to: string;
  lastError: string | null;
  attempts: number;
  createdAt: string;
  scheduledAt: string;
}

interface EmailSent {
  id: string;
  type: string;
  to: string;
  sentAt: string;
  providerId: string | null;
}

interface PixTransfer {
  id: string;
  status: string;
  valorCentavos: number;
  erro: string | null;
  mpTransactionId: string | null;
  mpStatus: string | null;
  tentativas: number;
  criadoEm: string;
  executadoEm: string | null;
  confirmadoEm: string | null;
  despesa: {
    descricao: string;
    fornecedor: { nome: string };
  };
}

interface PixFailed {
  id: string;
  status: string;
  valorCentavos: number;
  erro: string | null;
  tentativas: number;
  criadoEm: string;
  despesa: {
    descricao: string;
    fornecedor: { nome: string };
  };
}

interface NotifFailed {
  id: string;
  tipo: string;
  usuarioId: string;
  attempts: number;
  lastError: string | null;
  createdAt: string;
}

interface QueuesData {
  email: {
    counts: { pending: number; processing: number; failed: number; sent: number };
    recentFailed: EmailFailed[];
    recentSent: EmailSent[];
    rateLimiter: RateLimiterInfo;
  };
  pix: {
    counts: { pendente: number; processando: number; aprovada: number; falha: number };
    recentTransfers: PixTransfer[];
    recentFailed: PixFailed[];
    rateLimiter: RateLimiterInfo;
  };
  claude: {
    rateLimiter: RateLimiterInfo;
  };
  notificacoes: {
    pending: number;
    processing: number;
    done: number;
    failed: number;
    recentFailed: NotifFailed[];
  };
}

// ─── Status Maps ──────────────────────────────────────────────────────────────

const PIX_STATUS_STYLES: Record<string, { bg: string; text: string }> = {
  PENDENTE: { bg: "bg-yellow-500/10", text: "text-yellow-400" },
  PROCESSANDO: { bg: "bg-blue-500/10", text: "text-blue-400" },
  APROVADA: { bg: "bg-emerald-500/10", text: "text-emerald-400" },
  REJEITADA: { bg: "bg-red-500/10", text: "text-red-400" },
  CANCELADA: { bg: "bg-slate-500/10", text: "text-slate-400" },
  FALHA: { bg: "bg-red-500/10", text: "text-red-400" },
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatDate(d: string) {
  return new Date(d).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function formatCentavos(c: number) {
  return `R$ ${(c / 100).toFixed(2).replace(".", ",")}`;
}

// ─── Component ────────────────────────────────────────────────────────────────

export default function DevQueuesPage() {
  const [data, setData] = useState<QueuesData | null>(null);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const load = useCallback(() => {
    apiFetch("/dev/queues").then((r) => r.json()).then(setData).finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);
  useAutoRefresh(load, 5_000, autoRefresh);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-8 space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-bold text-slate-100">Filas & Rate Limiters</h1>
          {autoRefresh && (
            <span className="flex items-center gap-1.5 text-xs text-emerald-500">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              LIVE 5s
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`text-xs px-2 py-1 rounded border transition-colors cursor-pointer ${
              autoRefresh ? "border-emerald-500/30 text-emerald-400 bg-emerald-500/10" : "border-slate-700 text-slate-500"
            }`}
          >
            {autoRefresh ? "Auto ●" : "Auto ○"}
          </button>
          <button onClick={load} className="text-xs text-slate-500 hover:text-slate-300 transition-colors cursor-pointer">
            ↻ Refresh
          </button>
        </div>
      </div>

      {data && (
        <>
          {/* Rate Limiters */}
          <div>
            <h2 className="text-xs text-slate-500 uppercase tracking-wider mb-3">Rate Limiters</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { name: "Email (Resend)", limiter: data.email.rateLimiter, textColor: "text-emerald-400", barColor: "bg-emerald-500" },
                { name: "Claude (Anthropic)", limiter: data.claude.rateLimiter, textColor: "text-violet-400", barColor: "bg-violet-500" },
                { name: "PIX (MercadoPago)", limiter: data.pix.rateLimiter, textColor: "text-amber-400", barColor: "bg-amber-500" },
              ].map(({ name, limiter, textColor, barColor }) => {
                const pct = Math.min(100, (limiter.availableTokens / Math.max(1, Math.ceil(limiter.configuredRate / 12))) * 100);
                return (
                  <div key={name} className="bg-slate-900 border border-slate-800 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-xs text-slate-500 uppercase tracking-wider">{name}</p>
                      <p className="text-xs text-slate-400 font-mono">{limiter.configuredRate}/min</p>
                    </div>
                    <div className="flex items-end gap-2 mb-2">
                      <p className={`text-2xl font-bold font-mono ${textColor}`}>
                        {limiter.availableTokens}
                      </p>
                      <p className="text-xs text-slate-500 mb-1">tokens</p>
                    </div>
                    <div className="w-full bg-slate-800 rounded-full h-1.5">
                      <div
                        className={`h-1.5 rounded-full transition-all ${barColor}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Email Queue */}
          <div>
            <h2 className="text-xs text-slate-500 uppercase tracking-wider mb-3">Email Queue</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: "Pending", value: data.email.counts.pending, color: data.email.counts.pending > 50 ? "text-red-400" : "text-yellow-400" },
                { label: "Processing", value: data.email.counts.processing, color: "text-blue-400" },
                { label: "Failed", value: data.email.counts.failed, color: data.email.counts.failed > 0 ? "text-red-400" : "text-slate-500" },
                { label: "Sent", value: data.email.counts.sent, color: "text-emerald-400" },
              ].map(({ label, value, color }) => (
                <div key={label} className="bg-slate-900 border border-slate-800 rounded-lg p-4">
                  <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">{label}</p>
                  <p className={`text-2xl font-bold font-mono ${color}`}>{value}</p>
                </div>
              ))}
            </div>

            {/* Email Recent Failed */}
            {data.email.recentFailed.length > 0 && (
              <div className="mt-4 bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-800">
                  <h3 className="text-xs text-red-400 uppercase tracking-wider">Falhas Recentes</h3>
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-500 text-xs uppercase tracking-wider">
                      <th className="text-left px-4 py-2">Tipo</th>
                      <th className="text-left px-4 py-2">Destinatário</th>
                      <th className="text-left px-4 py-2">Erro</th>
                      <th className="text-right px-4 py-2">Tentativas</th>
                      <th className="text-left px-4 py-2">Data</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.email.recentFailed.map((f) => (
                      <tr key={f.id} className="border-b border-slate-800/50">
                        <td className="px-4 py-2 text-xs font-mono text-slate-300">{f.type}</td>
                        <td className="px-4 py-2 text-xs text-slate-400">{f.to}</td>
                        <td className="px-4 py-2 text-xs text-red-400 max-w-[250px] truncate" title={f.lastError ?? ""}>
                          {f.lastError ?? "—"}
                        </td>
                        <td className="px-4 py-2 text-xs text-right font-mono text-slate-400">{f.attempts}</td>
                        <td className="px-4 py-2 text-xs text-slate-500">{formatDate(f.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Email Recent Sent */}
            {data.email.recentSent.length > 0 && (
              <div className="mt-4 bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-800">
                  <h3 className="text-xs text-emerald-400 uppercase tracking-wider">Enviados Recentes</h3>
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-500 text-xs uppercase tracking-wider">
                      <th className="text-left px-4 py-2">Tipo</th>
                      <th className="text-left px-4 py-2">Destinatário</th>
                      <th className="text-left px-4 py-2">Provider ID</th>
                      <th className="text-left px-4 py-2">Enviado em</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.email.recentSent.map((s) => (
                      <tr key={s.id} className="border-b border-slate-800/50">
                        <td className="px-4 py-2 text-xs font-mono text-slate-300">{s.type}</td>
                        <td className="px-4 py-2 text-xs text-slate-400">{s.to}</td>
                        <td className="px-4 py-2 text-xs font-mono text-slate-500">{s.providerId ?? "—"}</td>
                        <td className="px-4 py-2 text-xs text-slate-500">{formatDate(s.sentAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Fila de Notificações Claude */}
          <div>
            <h2 className="text-xs text-slate-500 uppercase tracking-wider mb-3">Fila de Notificações Claude</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: "Na fila", value: data.notificacoes.pending, color: data.notificacoes.pending > 0 ? "text-amber-400" : "text-slate-500" },
                { label: "Processando", value: data.notificacoes.processing, color: "text-blue-400" },
                { label: "Concluídas", value: data.notificacoes.done, color: "text-emerald-400" },
                { label: "Falhas", value: data.notificacoes.failed, color: data.notificacoes.failed > 0 ? "text-red-400" : "text-slate-500" },
              ].map(({ label, value, color }) => (
                <div key={label} className="bg-slate-900 border border-slate-800 rounded-lg p-4">
                  <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">{label}</p>
                  <p className={`text-2xl font-bold font-mono ${color}`}>{value}</p>
                </div>
              ))}
            </div>

            {/* Notificações Recent Failed */}
            {data.notificacoes.recentFailed.length > 0 && (
              <div className="mt-4 bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-800">
                  <h3 className="text-xs text-red-400 uppercase tracking-wider">Falhas Recentes</h3>
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-500 text-xs uppercase tracking-wider">
                      <th className="text-left px-4 py-2">Tipo</th>
                      <th className="text-left px-4 py-2">Usuário ID</th>
                      <th className="text-right px-4 py-2">Tentativas</th>
                      <th className="text-left px-4 py-2">Erro</th>
                      <th className="text-left px-4 py-2">Criado em</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.notificacoes.recentFailed.map((f) => (
                      <tr key={f.id} className="border-b border-slate-800/50">
                        <td className="px-4 py-2 text-xs font-mono text-slate-300">{f.tipo}</td>
                        <td className="px-4 py-2 text-xs font-mono text-slate-400">{f.usuarioId}</td>
                        <td className="px-4 py-2 text-xs text-right font-mono text-slate-400">{f.attempts}</td>
                        <td className="px-4 py-2 text-xs text-red-400 max-w-[250px] truncate" title={f.lastError ?? ""}>
                          {f.lastError ?? "—"}
                        </td>
                        <td className="px-4 py-2 text-xs text-slate-500">{formatDate(f.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* PIX Transfer Queue */}
          <div>
            <h2 className="text-xs text-slate-500 uppercase tracking-wider mb-3">PIX Transfer Queue</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: "Na fila", value: data.pix.counts.pendente, color: data.pix.counts.pendente > 0 ? "text-yellow-400" : "text-slate-500" },
                { label: "Processando", value: data.pix.counts.processando, color: "text-blue-400" },
                { label: "Aprovadas", value: data.pix.counts.aprovada, color: "text-emerald-400" },
                { label: "Falhas", value: data.pix.counts.falha, color: data.pix.counts.falha > 0 ? "text-red-400" : "text-slate-500" },
              ].map(({ label, value, color }) => (
                <div key={label} className="bg-slate-900 border border-slate-800 rounded-lg p-4">
                  <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">{label}</p>
                  <p className={`text-2xl font-bold font-mono ${color}`}>{value}</p>
                </div>
              ))}
            </div>

            {/* PIX Recent Transfers */}
            {data.pix.recentTransfers.length > 0 && (
              <div className="mt-4 bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-800">
                  <h3 className="text-xs text-slate-400 uppercase tracking-wider">Transferências Recentes</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-500 text-xs uppercase tracking-wider">
                        <th className="text-left px-4 py-2">Despesa</th>
                        <th className="text-left px-4 py-2">Fornecedor</th>
                        <th className="text-right px-4 py-2">Valor</th>
                        <th className="text-left px-4 py-2">Status</th>
                        <th className="text-left px-4 py-2">MP ID</th>
                        <th className="text-left px-4 py-2">Data</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.pix.recentTransfers.map((t) => {
                        const s = PIX_STATUS_STYLES[t.status] ?? PIX_STATUS_STYLES.FALHA;
                        return (
                          <tr key={t.id} className="border-b border-slate-800/50">
                            <td className="px-4 py-2 text-xs text-slate-300 max-w-[180px] truncate">{t.despesa.descricao}</td>
                            <td className="px-4 py-2 text-xs text-slate-400">{t.despesa.fornecedor.nome}</td>
                            <td className="px-4 py-2 text-xs text-right font-mono text-slate-300">{formatCentavos(t.valorCentavos)}</td>
                            <td className="px-4 py-2">
                              <span className={`text-xs font-mono px-1.5 py-0.5 rounded ${s.bg} ${s.text}`}>{t.status}</span>
                            </td>
                            <td className="px-4 py-2 text-xs font-mono text-slate-500">{t.mpTransactionId ?? "—"}</td>
                            <td className="px-4 py-2 text-xs text-slate-500">{formatDate(t.criadoEm)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* PIX Recent Failed */}
            {data.pix.recentFailed.length > 0 && (
              <div className="mt-4 bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-800">
                  <h3 className="text-xs text-red-400 uppercase tracking-wider">Falhas PIX</h3>
                </div>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-500 text-xs uppercase tracking-wider">
                      <th className="text-left px-4 py-2">Despesa</th>
                      <th className="text-left px-4 py-2">Fornecedor</th>
                      <th className="text-right px-4 py-2">Valor</th>
                      <th className="text-left px-4 py-2">Erro</th>
                      <th className="text-right px-4 py-2">Tentativas</th>
                      <th className="text-left px-4 py-2">Data</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.pix.recentFailed.map((f) => (
                      <tr key={f.id} className="border-b border-slate-800/50">
                        <td className="px-4 py-2 text-xs text-slate-300">{f.despesa.descricao}</td>
                        <td className="px-4 py-2 text-xs text-slate-400">{f.despesa.fornecedor.nome}</td>
                        <td className="px-4 py-2 text-xs text-right font-mono text-slate-300">{formatCentavos(f.valorCentavos)}</td>
                        <td className="px-4 py-2 text-xs text-red-400 max-w-[250px] truncate" title={f.erro ?? ""}>
                          {f.erro ?? "—"}
                        </td>
                        <td className="px-4 py-2 text-xs text-right font-mono text-slate-400">{f.tentativas}</td>
                        <td className="px-4 py-2 text-xs text-slate-500">{formatDate(f.criadoEm)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
