"use client";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";

type WorkerEntry = { id: string; jobName: string; startedAt: string; finishedAt: string; durationMs: number; result: string; itemsProcessed: number; error: string | null };
type WorkersData = {
  workers: Record<string, { recentLogs: WorkerEntry[]; lastRun: WorkerEntry | null }>;
  emailQueue: { pending: number; processing: number; failed: number; sent: number };
};

export default function DevWorkersPage() {
  const [data, setData] = useState<WorkersData | null>(null);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const load = useCallback(() => {
    apiFetch("/dev/workers").then((r: any) => r.json()).then(setData).finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);
  useAutoRefresh(load, 15_000, autoRefresh);

  if (loading) return <div className="flex items-center justify-center h-64"><div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" /></div>;

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-bold text-slate-100">Workers</h1>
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
          {/* Email Queue */}
          <div>
            <h2 className="text-xs text-slate-500 uppercase tracking-wider mb-3">Email Queue</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: "Pending", value: data.emailQueue.pending, color: data.emailQueue.pending > 50 ? "text-red-400" : "text-yellow-400" },
                { label: "Processing", value: data.emailQueue.processing, color: "text-blue-400" },
                { label: "Failed", value: data.emailQueue.failed, color: data.emailQueue.failed > 0 ? "text-red-400" : "text-slate-500" },
                { label: "Sent", value: data.emailQueue.sent, color: "text-emerald-400" },
              ].map(({ label, value, color }) => (
                <div key={label} className="bg-slate-900 border border-slate-800 rounded-lg p-4">
                  <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">{label}</p>
                  <p className={`text-2xl font-bold font-mono ${color}`}>{value}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Workers */}
          {Object.entries(data.workers).map(([name, worker]) => (
            <div key={name}>
              <div className="flex items-center gap-3 mb-3">
                <h2 className="text-xs text-slate-500 uppercase tracking-wider">{name}</h2>
                {worker.lastRun && (
                  <span className={`text-xs px-2 py-0.5 rounded font-mono ${worker.lastRun.result === 'success' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'}`}>
                    {worker.lastRun.result} · {worker.lastRun.durationMs}ms
                  </span>
                )}
                {!worker.lastRun && <span className="text-xs text-slate-600">sem execuções registradas</span>}
              </div>
              {worker.recentLogs.length > 0 && (
                <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
                  <table className="w-full text-sm">
                    <thead><tr className="border-b border-slate-800 text-slate-500 text-xs uppercase tracking-wider">
                      <th className="text-left px-4 py-3">Timestamp</th>
                      <th className="text-right px-4 py-3">Duration</th>
                      <th className="text-right px-4 py-3">Items</th>
                      <th className="text-left px-4 py-3">Result</th>
                    </tr></thead>
                    <tbody>
                      {worker.recentLogs.map((log) => (
                        <tr key={log.id} className="border-b border-slate-800/50">
                          <td className="px-4 py-2 text-slate-500 text-xs">{new Date(log.startedAt).toLocaleString('pt-BR')}</td>
                          <td className="px-4 py-2 text-right font-mono text-slate-300 text-xs">{log.durationMs}ms</td>
                          <td className="px-4 py-2 text-right font-mono text-slate-400 text-xs">{log.itemsProcessed}</td>
                          <td className="px-4 py-2"><span className={`text-xs font-mono ${log.result === 'success' ? 'text-emerald-400' : 'text-red-400'}`}>{log.result}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </>
      )}
    </div>
  );
}
