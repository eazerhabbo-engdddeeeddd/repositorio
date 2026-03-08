"use client";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

type WebhookEntry = { id: string; timestamp: string; externalId: string; mpStatus: string | null; statusBefore: string | null; statusAfter: string | null; durationMs: number | null; isDuplicate: boolean; result: string; errorMessage: string | null };
type WebhooksData = { logs: WebhookEntry[]; total: number; page: number; limit: number; kpis: { total24h: number; processados: number; ignorados: number; erros: number } };

const resultColor: Record<string, string> = {
  processed: "text-emerald-400",
  ignored: "text-slate-500",
  error: "text-red-400",
};

export default function DevWebhooksPage() {
  const [data, setData] = useState<WebhooksData | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const load = (p = page) => {
    setLoading(true);
    apiFetch(`/dev/webhooks?page=${p}&limit=20`).then((r: any) => r.json()).then(setData).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [page]);

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-100">Webhooks</h1>
        <button onClick={() => load(page)} className="text-xs text-slate-500 hover:text-slate-300 transition-colors">↻ Refresh</button>
      </div>

      {data && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Total 24h", value: data.kpis.total24h, color: "text-slate-100" },
              { label: "Processados", value: data.kpis.processados, color: "text-emerald-400" },
              { label: "Ignorados", value: data.kpis.ignorados, color: "text-slate-500" },
              { label: "Erros", value: data.kpis.erros, color: data.kpis.erros > 0 ? "text-red-400" : "text-slate-500" },
            ].map(({ label, value, color }) => (
              <div key={label} className="bg-slate-900 border border-slate-800 rounded-lg p-4">
                <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">{label}</p>
                <p className={`text-2xl font-bold font-mono ${color}`}>{value}</p>
              </div>
            ))}
          </div>

          {loading ? <div className="flex items-center justify-center h-32"><div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" /></div> : (
            <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-slate-800 text-slate-500 text-xs uppercase tracking-wider">
                  <th className="text-left px-4 py-3">Timestamp</th>
                  <th className="text-left px-4 py-3">External ID</th>
                  <th className="text-left px-4 py-3">MP Status</th>
                  <th className="text-left px-4 py-3">Transição</th>
                  <th className="text-right px-4 py-3">ms</th>
                  <th className="text-left px-4 py-3">Result</th>
                </tr></thead>
                <tbody>
                  {data.logs.map((w) => (
                    <tr key={w.id} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                      <td className="px-4 py-3 text-slate-500 text-xs">{new Date(w.timestamp).toLocaleString('pt-BR')}</td>
                      <td className="px-4 py-3 text-slate-400 text-xs font-mono truncate max-w-[120px]">{w.externalId}</td>
                      <td className="px-4 py-3 text-slate-300 text-xs font-mono">{w.mpStatus ?? '-'}</td>
                      <td className="px-4 py-3 text-xs font-mono text-slate-400">{w.statusBefore ? `${w.statusBefore} → ${w.statusAfter}` : '-'}</td>
                      <td className="px-4 py-3 text-right font-mono text-slate-300 text-xs">{w.durationMs ?? '-'}</td>
                      <td className="px-4 py-3"><span className={`text-xs font-mono ${resultColor[w.result] ?? 'text-slate-400'}`}>{w.result}</span></td>
                    </tr>
                  ))}
                  {data.logs.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-600">Nenhum webhook registrado.</td></tr>}
                </tbody>
              </table>
            </div>
          )}

          {data.total > data.limit && (
            <div className="flex items-center gap-3 justify-center">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="px-3 py-1.5 bg-slate-800 text-slate-400 rounded text-xs disabled:opacity-40 hover:bg-slate-700 transition-colors">← Anterior</button>
              <span className="text-xs text-slate-500">{page} / {Math.ceil(data.total / data.limit)}</span>
              <button onClick={() => setPage(p => p + 1)} disabled={page >= Math.ceil(data.total / data.limit)} className="px-3 py-1.5 bg-slate-800 text-slate-400 rounded text-xs disabled:opacity-40 hover:bg-slate-700 transition-colors">Próximo →</button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
