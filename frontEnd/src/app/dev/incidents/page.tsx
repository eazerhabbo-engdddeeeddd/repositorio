"use client";
import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";

type Incident = { id: string; startedAt: string; resolvedAt: string | null; severity: string; alert: string; message: string; service: string | null };
type AlertState = { name: string; active: boolean; message: string; service?: string };
type DiagnosisItem = { alert: string; active: boolean; cause?: string; action?: string };
type IncidentsData = { active: Incident[]; recent: Incident[]; alertStates: AlertState[]; diagnosis: DiagnosisItem[] };

export default function DevIncidentsPage() {
  const [data, setData] = useState<IncidentsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const load = useCallback(() => {
    apiFetch("/dev/incidents").then((r: any) => r.json()).then(setData).finally(() => setLoading(false));
  }, []);

  useEffect(() => { load(); }, [load]);
  useAutoRefresh(load, 10_000, autoRefresh);

  if (loading) return <div className="flex items-center justify-center h-64"><div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" /></div>;

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-bold text-slate-100">Incidentes</h1>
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
          {/* Alert Engine States */}
          <div>
            <h2 className="text-xs text-slate-500 uppercase tracking-wider mb-3">Alert Engine</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {data.alertStates.map((a) => (
                <div key={a.name} className={`border rounded-lg p-4 ${a.active ? 'bg-red-500/10 border-red-500/30' : 'bg-slate-900 border-slate-800'}`}>
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`w-2 h-2 rounded-full ${a.active ? 'bg-red-400 animate-pulse' : 'bg-emerald-500'}`} />
                    <p className="text-xs font-mono text-slate-300">{a.name}</p>
                  </div>
                  <p className="text-xs text-slate-500">{a.message || 'OK'}</p>
                </div>
              ))}
              {data.alertStates.length === 0 && <p className="text-xs text-slate-600 col-span-3">AlertEngine ainda não avaliou alertas (aguarde 60s após o start).</p>}
            </div>
          </div>

          {/* Active Incidents */}
          {data.active.length > 0 && (
            <div>
              <h2 className="text-xs text-slate-500 uppercase tracking-wider mb-3">Incidentes Ativos</h2>
              <div className="space-y-3">
                {data.active.map((i) => (
                  <div key={i.id} className={`border rounded-lg p-4 ${i.severity === 'P1' ? 'bg-red-500/10 border-red-500/30' : 'bg-yellow-500/10 border-yellow-500/30'}`}>
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`text-xs font-bold px-2 py-0.5 rounded ${i.severity === 'P1' ? 'bg-red-500/20 text-red-300' : 'bg-yellow-500/20 text-yellow-300'}`}>{i.severity}</span>
                      <span className="text-xs font-mono text-slate-300">{i.alert}</span>
                      {i.service && <span className="text-xs text-slate-500">· {i.service}</span>}
                    </div>
                    <p className="text-sm text-slate-300">{i.message}</p>
                    <p className="text-xs text-slate-500 mt-1">Desde {new Date(i.startedAt).toLocaleString('pt-BR')}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {data.active.length === 0 && (
            <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4 flex items-center gap-3">
              <span className="w-3 h-3 rounded-full bg-emerald-400" />
              <p className="text-sm text-emerald-400 font-medium">Nenhum incidente ativo. Sistema operando normalmente.</p>
            </div>
          )}

          {/* Auto-diagnosis */}
          {data.diagnosis.length > 0 && (
            <div>
              <h2 className="text-xs text-slate-500 uppercase tracking-wider mb-3">Auto-diagnosis</h2>
              <div className="space-y-3">
                {data.diagnosis.map((d) => (
                  <div key={d.alert} className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-4">
                    <p className="text-xs font-mono text-yellow-400 mb-2">{d.alert}</p>
                    {d.cause && <p className="text-sm text-slate-300 mb-1"><span className="text-slate-500">Causa provável:</span> {d.cause}</p>}
                    {d.action && <p className="text-sm text-slate-300"><span className="text-slate-500">Ação:</span> {d.action}</p>}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recent History */}
          <div>
            <h2 className="text-xs text-slate-500 uppercase tracking-wider mb-3">Histórico Recente</h2>
            <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-slate-800 text-slate-500 text-xs uppercase tracking-wider">
                  <th className="text-left px-4 py-3">Início</th>
                  <th className="text-left px-4 py-3">Resolvido</th>
                  <th className="text-left px-4 py-3">Severity</th>
                  <th className="text-left px-4 py-3">Alerta</th>
                  <th className="text-left px-4 py-3">Mensagem</th>
                </tr></thead>
                <tbody>
                  {data.recent.map((i) => (
                    <tr key={i.id} className="border-b border-slate-800/50">
                      <td className="px-4 py-3 text-slate-500 text-xs">{new Date(i.startedAt).toLocaleString('pt-BR')}</td>
                      <td className="px-4 py-3 text-xs">{i.resolvedAt ? <span className="text-emerald-400">{new Date(i.resolvedAt).toLocaleString('pt-BR')}</span> : <span className="text-red-400 animate-pulse">Em aberto</span>}</td>
                      <td className="px-4 py-3"><span className={`text-xs font-bold ${i.severity === 'P1' ? 'text-red-400' : 'text-yellow-400'}`}>{i.severity}</span></td>
                      <td className="px-4 py-3 text-slate-400 text-xs font-mono">{i.alert}</td>
                      <td className="px-4 py-3 text-slate-500 text-xs truncate max-w-[200px]">{i.message}</td>
                    </tr>
                  ))}
                  {data.recent.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-600">Nenhum incidente registrado.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
