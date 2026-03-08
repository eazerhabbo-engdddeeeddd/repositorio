"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

type PerfData = {
  summary5m: { reqPerMin: number; errorRate: number; p50: number; p95: number; p99: number; avgDurationMs: number; totalRequests: number; totalErrors: number };
  summary60m: { reqPerMin: number; p95: number; p50: number; totalRequests: number };
  topSlow: Array<{ route: string; _avg: { durationMs: number | null }; _max: { durationMs: number | null }; _count: { id: number } }>;
  recentSlow: Array<{ id: string; route: string; method: string; durationMs: number; slowLevel: string; statusCode: number; timestamp: string }>;
};

export default function DevPerformancePage() {
  const [data, setData] = useState<PerfData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    apiFetch("/dev/performance").then((r: any) => r.json()).then(setData).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  if (loading) return <div className="flex items-center justify-center h-64"><div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" /></div>;

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-100">Performance</h1>
        <button onClick={load} className="text-xs text-slate-500 hover:text-slate-300 transition-colors">↻ Refresh</button>
      </div>

      {data && (
        <>
          {/* Métricas 5min */}
          <div>
            <h2 className="text-xs text-slate-500 uppercase tracking-wider mb-3">Últimos 5 min</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: "req/min", value: data.summary5m.reqPerMin },
                { label: "error rate", value: `${(data.summary5m.errorRate * 100).toFixed(1)}%` },
                { label: "p50 ms", value: data.summary5m.p50 },
                { label: "p95 ms", value: data.summary5m.p95 },
                { label: "p99 ms", value: data.summary5m.p99 },
                { label: "avg ms", value: data.summary5m.avgDurationMs },
                { label: "total requests", value: data.summary5m.totalRequests },
                { label: "total errors", value: data.summary5m.totalErrors },
              ].map(({ label, value }) => (
                <div key={label} className="bg-slate-900 border border-slate-800 rounded-lg p-4">
                  <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">{label}</p>
                  <p className="text-2xl font-bold text-slate-100 font-mono">{value}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Top rotas lentas */}
          <div>
            <h2 className="text-xs text-slate-500 uppercase tracking-wider mb-3">Top Rotas Lentas (24h)</h2>
            {data.topSlow.length === 0 ? (
              <p className="text-sm text-slate-600">Nenhuma rota lenta registrada.</p>
            ) : (
              <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-slate-800 text-slate-500 text-xs uppercase tracking-wider">
                    <th className="text-left px-4 py-3">Rota</th>
                    <th className="text-right px-4 py-3">Avg ms</th>
                    <th className="text-right px-4 py-3">Max ms</th>
                    <th className="text-right px-4 py-3">Count</th>
                  </tr></thead>
                  <tbody>
                    {data.topSlow.map((r, i) => (
                      <tr key={i} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                        <td className="px-4 py-3 font-mono text-emerald-400 text-xs">{r.route}</td>
                        <td className="px-4 py-3 text-right font-mono text-yellow-400">{Math.round(r._avg.durationMs ?? 0)}</td>
                        <td className="px-4 py-3 text-right font-mono text-red-400">{r._max.durationMs ?? 0}</td>
                        <td className="px-4 py-3 text-right text-slate-400">{r._count.id}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Slow requests recentes */}
          <div>
            <h2 className="text-xs text-slate-500 uppercase tracking-wider mb-3">Slow Requests Recentes (1h)</h2>
            {data.recentSlow.length === 0 ? (
              <p className="text-sm text-slate-600">Nenhum request lento na última hora.</p>
            ) : (
              <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-slate-800 text-slate-500 text-xs uppercase tracking-wider">
                    <th className="text-left px-4 py-3">Rota</th>
                    <th className="text-left px-4 py-3">Method</th>
                    <th className="text-right px-4 py-3">ms</th>
                    <th className="text-left px-4 py-3">Level</th>
                    <th className="text-left px-4 py-3">Timestamp</th>
                  </tr></thead>
                  <tbody>
                    {data.recentSlow.map((r) => (
                      <tr key={r.id} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                        <td className="px-4 py-3 font-mono text-emerald-400 text-xs">{r.route}</td>
                        <td className="px-4 py-3 text-slate-400 text-xs">{r.method}</td>
                        <td className="px-4 py-3 text-right font-mono text-yellow-400">{r.durationMs}</td>
                        <td className="px-4 py-3">
                          <span className={`text-xs px-2 py-0.5 rounded ${r.slowLevel === 'CRITICAL' ? 'bg-red-500/10 text-red-400' : 'bg-yellow-500/10 text-yellow-400'}`}>{r.slowLevel}</span>
                        </td>
                        <td className="px-4 py-3 text-slate-500 text-xs">{new Date(r.timestamp).toLocaleTimeString('pt-BR')}</td>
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
