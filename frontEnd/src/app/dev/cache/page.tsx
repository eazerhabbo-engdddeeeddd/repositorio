"use client";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

type CacheStats = {
  status: string;
  latencyMs?: number;
  hitRate?: number;
  totalKeys?: number;
  connectionErrors: number;
  namespaces?: Array<{ namespace: string; count: number; sampleTtl: number | null }>;
  info?: Record<string, string>;
};

export default function DevCachePage() {
  const [data, setData] = useState<CacheStats | null>(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    apiFetch("/dev/cache").then((r: any) => r.json()).then(setData).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  if (loading) return <div className="flex items-center justify-center h-64"><div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" /></div>;

  const statusColor = data?.status === 'ok' ? 'text-emerald-400' : data?.status === 'unavailable' ? 'text-slate-500' : 'text-red-400';

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-100">Cache / Redis</h1>
        <button onClick={load} className="text-xs text-slate-500 hover:text-slate-300 transition-colors">↻ Refresh</button>
      </div>

      {data && (
        <>
          {/* Status */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-lg p-4">
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Status</p>
              <p className={`text-xl font-bold font-mono ${statusColor}`}>{data.status.toUpperCase()}</p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-lg p-4">
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Latência Ping</p>
              <p className="text-2xl font-bold font-mono text-slate-100">{data.latencyMs !== undefined ? `${data.latencyMs}ms` : '-'}</p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-lg p-4">
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Hit Rate</p>
              <p className={`text-2xl font-bold font-mono ${(data.hitRate ?? 0) > 0.8 ? 'text-emerald-400' : 'text-yellow-400'}`}>
                {data.hitRate !== undefined ? `${(data.hitRate * 100).toFixed(1)}%` : '-'}
              </p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-lg p-4">
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Total Keys</p>
              <p className="text-2xl font-bold font-mono text-slate-100">{data.totalKeys ?? '-'}</p>
            </div>
          </div>

          {/* Info */}
          {data.info && (
            <div className="grid grid-cols-3 gap-4">
              {Object.entries(data.info).map(([k, v]) => (
                <div key={k} className="bg-slate-900 border border-slate-800 rounded-lg p-3">
                  <p className="text-xs text-slate-500 mb-1">{k}</p>
                  <p className="text-sm font-mono text-slate-300">{v}</p>
                </div>
              ))}
              <div className="bg-slate-900 border border-slate-800 rounded-lg p-3">
                <p className="text-xs text-slate-500 mb-1">connection_errors</p>
                <p className={`text-sm font-mono ${data.connectionErrors > 0 ? 'text-red-400' : 'text-slate-300'}`}>{data.connectionErrors}</p>
              </div>
            </div>
          )}

          {/* Namespaces */}
          {data.namespaces && data.namespaces.length > 0 && (
            <div>
              <h2 className="text-xs text-slate-500 uppercase tracking-wider mb-3">Chaves por Namespace</h2>
              <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-slate-800 text-slate-500 text-xs uppercase tracking-wider">
                    <th className="text-left px-4 py-3">Namespace</th>
                    <th className="text-right px-4 py-3">Keys</th>
                    <th className="text-right px-4 py-3">TTL Sample (s)</th>
                  </tr></thead>
                  <tbody>
                    {data.namespaces.map((ns) => (
                      <tr key={ns.namespace} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                        <td className="px-4 py-3 font-mono text-emerald-400 text-xs">{ns.namespace}</td>
                        <td className="px-4 py-3 text-right font-mono text-slate-300 text-xs">{ns.count}</td>
                        <td className="px-4 py-3 text-right font-mono text-slate-400 text-xs">{ns.sampleTtl !== null && ns.sampleTtl !== -1 ? ns.sampleTtl : ns.sampleTtl === -1 ? '∞' : '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {data.status === 'unavailable' && (
            <div className="bg-slate-800 border border-slate-700 rounded-lg p-6 text-center">
              <p className="text-slate-400 text-sm">Redis não configurado (REDIS_URL ausente).</p>
              <p className="text-slate-500 text-xs mt-1">Rate limit e cache estão operando em memória local.</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
