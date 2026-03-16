"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";

type ErrorEntry = { id: string; timestamp: string; errorType: string; message: string; route: string | null; method: string | null; statusCode: number; severity: string; stack: string | null; userId: string | null };
type ErrorsData = { errors: ErrorEntry[]; total: number; page: number; limit: number; grouped: Array<{ errorType: string; _count: { id: number } }> };

export default function DevErrorsPage() {
  const [data, setData] = useState<ErrorsData | null>(null);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<ErrorEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const load = useCallback((p = page) => {
    apiFetch(`/dev/errors?page=${p}&limit=20`).then((r: any) => r.json()).then(setData).catch(() => {}).finally(() => setLoading(false));
  }, [page]);

  useEffect(() => { load(); }, [load]);
  useAutoRefresh(load, 10_000, autoRefresh);

  const severityColor = (s: string) =>
    s === 'FATAL' ? 'bg-red-500/20 text-red-300' : s === 'ERROR' ? 'bg-orange-500/20 text-orange-300' : 'bg-yellow-500/20 text-yellow-300';

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-bold text-slate-100">Erros</h1>
          {autoRefresh && <span className="flex items-center gap-1.5 text-xs text-emerald-500"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />LIVE</span>}
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`text-xs px-2 py-1 rounded border transition-colors ${autoRefresh ? "border-emerald-500/30 text-emerald-400 bg-emerald-500/10" : "border-slate-700 text-slate-500"}`}
          >
            {autoRefresh ? "Auto ●" : "Auto ○"}
          </button>
          <button onClick={() => load(page)} className="text-xs text-slate-500 hover:text-slate-300 transition-colors">↻ Refresh</button>
        </div>
      </div>

      {/* Agrupamento */}
      {data?.grouped && data.grouped.length > 0 && (
        <div>
          <h2 className="text-xs text-slate-500 uppercase tracking-wider mb-3">Top Tipos (24h)</h2>
          <div className="flex flex-wrap gap-2">
            {data.grouped.map((g) => (
              <span key={g.errorType} className="px-3 py-1 bg-slate-800 border border-slate-700 rounded-full text-xs font-mono text-slate-300">
                {g.errorType} <span className="text-red-400 font-bold">{g._count.id}x</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center h-32"><div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" /></div>
      ) : (
        <>
          <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-slate-800 text-slate-500 text-xs uppercase tracking-wider">
                <th className="text-left px-4 py-3">Timestamp</th>
                <th className="text-left px-4 py-3">Tipo</th>
                <th className="text-left px-4 py-3">Mensagem</th>
                <th className="text-left px-4 py-3">Rota</th>
                <th className="text-left px-4 py-3">Severity</th>
              </tr></thead>
              <tbody>
                {data?.errors.map((e) => (
                  <tr key={e.id} className="border-b border-slate-800/50 hover:bg-slate-800/30 cursor-pointer" onClick={() => setSelected(e)}>
                    <td className="px-4 py-3 text-slate-500 text-xs whitespace-nowrap">{new Date(e.timestamp).toLocaleString('pt-BR')}</td>
                    <td className="px-4 py-3 font-mono text-emerald-400 text-xs">{e.errorType}</td>
                    <td className="px-4 py-3 text-slate-300 text-xs max-w-[300px] truncate">{e.message}</td>
                    <td className="px-4 py-3 text-slate-500 text-xs font-mono">{e.route ?? '-'}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded ${severityColor(e.severity)}`}>{e.severity}</span>
                    </td>
                  </tr>
                ))}
                {!data?.errors.length && (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-600">Nenhum erro registrado.</td></tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {data && data.total > data.limit && (
            <div className="flex items-center gap-3 justify-center">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className="px-3 py-1.5 bg-slate-800 text-slate-400 rounded text-xs disabled:opacity-40 hover:bg-slate-700 transition-colors">← Anterior</button>
              <span className="text-xs text-slate-500">{page} / {Math.ceil(data.total / data.limit)}</span>
              <button onClick={() => setPage(p => p + 1)} disabled={page >= Math.ceil(data.total / data.limit)} className="px-3 py-1.5 bg-slate-800 text-slate-400 rounded text-xs disabled:opacity-40 hover:bg-slate-700 transition-colors">Próximo →</button>
            </div>
          )}
        </>
      )}

      {/* Drawer detail */}
      {selected && (
        <div className="fixed inset-0 bg-black/60 z-50 flex justify-end" onClick={() => setSelected(null)}>
          <div className="w-full max-w-xl bg-slate-900 border-l border-slate-800 overflow-y-auto p-6 space-y-4" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-slate-100">Detalhe do Erro</h3>
              <button onClick={() => setSelected(null)} className="text-slate-500 hover:text-slate-300">✕</button>
            </div>
            <div className="space-y-3">
              {[
                { label: "ID", value: selected.id },
                { label: "Tipo", value: selected.errorType },
                { label: "Severity", value: selected.severity },
                { label: "Timestamp", value: new Date(selected.timestamp).toLocaleString('pt-BR') },
                { label: "Rota", value: selected.route ?? '-' },
                { label: "Method", value: selected.method ?? '-' },
                { label: "Status", value: selected.statusCode },
                { label: "User ID", value: selected.userId ?? '-' },
              ].map(({ label, value }) => (
                <div key={label}>
                  <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">{label}</p>
                  <p className="text-sm font-mono text-slate-200 break-all">{value}</p>
                </div>
              ))}
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Mensagem</p>
                <p className="text-sm text-slate-200">{selected.message}</p>
              </div>
              {selected.stack && (
                <div>
                  <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Stack Trace</p>
                  <pre className="text-xs text-red-300 bg-slate-950 p-3 rounded overflow-auto max-h-64 whitespace-pre-wrap">{selected.stack}</pre>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
