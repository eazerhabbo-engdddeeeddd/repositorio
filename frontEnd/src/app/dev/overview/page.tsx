"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

type HealthService = { status: string; latencyMs?: number; detail?: string };
type HealthData = { status: string; services: Record<string, HealthService>; timestamp: string };
type DashboardData = {
  semaforo: string;
  metrics: { reqPerMin: number; errorRate: number; p95: number; p50: number; p99: number; totalRequests: number; totalErrors: number };
  kpis: { totalInscricoes: number; eventosAtivos: number; pagamentosAprovados: number; erros24h: number; slow24h: number };
};

export default function DevOverviewPage() {
  const [health, setHealth] = useState<HealthData | null>(null);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const [h, d] = await Promise.all([
        apiFetch("/dev/health").then((r: any) => r.json()),
        apiFetch("/dev/dashboard").then((r: any) => r.json()),
      ]);
      setHealth(h);
      setDashboard(d);
    } catch {}
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const semaforoColor = {
    SAUDAVEL: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30",
    ATENCAO: "text-yellow-400 bg-yellow-500/10 border-yellow-500/30",
    CRITICO: "text-red-400 bg-red-500/10 border-red-500/30",
  }[dashboard?.semaforo ?? "SAUDAVEL"] ?? "text-slate-400 bg-slate-800 border-slate-700";

  const serviceColor = (s: string) =>
    s === "ok" ? "text-emerald-400" : s === "unavailable" ? "text-slate-500" : "text-red-400";

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-100">System Overview</h1>
        <button onClick={load} className="text-xs text-slate-500 hover:text-slate-300 transition-colors">↻ Refresh</button>
      </div>

      {/* Semáforo */}
      {dashboard && (
        <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border font-bold text-lg ${semaforoColor}`}>
          <span className="w-3 h-3 rounded-full bg-current animate-pulse" />
          {dashboard.semaforo}
        </div>
      )}

      {/* KPIs de métricas */}
      {dashboard && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "req/min", value: dashboard.metrics.reqPerMin },
            { label: "error rate", value: `${(dashboard.metrics.errorRate * 100).toFixed(1)}%` },
            { label: "p95 ms", value: dashboard.metrics.p95 },
            { label: "p50 ms", value: dashboard.metrics.p50 },
          ].map(({ label, value }) => (
            <div key={label} className="bg-slate-900 border border-slate-800 rounded-lg p-4">
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">{label}</p>
              <p className="text-2xl font-bold text-slate-100 font-mono">{value}</p>
            </div>
          ))}
        </div>
      )}

      {/* KPIs de negócio */}
      {dashboard && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[
            { label: "Inscrições", value: dashboard.kpis.totalInscricoes, color: "text-emerald-400" },
            { label: "Eventos Ativos", value: dashboard.kpis.eventosAtivos, color: "text-blue-400" },
            { label: "Pagamentos Aprovados", value: dashboard.kpis.pagamentosAprovados, color: "text-emerald-400" },
            { label: "Erros 24h", value: dashboard.kpis.erros24h, color: dashboard.kpis.erros24h > 0 ? "text-red-400" : "text-slate-400" },
            { label: "Slow Requests 24h", value: dashboard.kpis.slow24h, color: dashboard.kpis.slow24h > 0 ? "text-yellow-400" : "text-slate-400" },
          ].map(({ label, value, color }) => (
            <div key={label} className="bg-slate-900 border border-slate-800 rounded-lg p-4">
              <p className="text-xs text-slate-500 mb-1">{label}</p>
              <p className={`text-xl font-bold font-mono ${color}`}>{value}</p>
            </div>
          ))}
        </div>
      )}

      {/* Services Health */}
      {health && (
        <div>
          <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3">Serviços</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {Object.entries(health.services).map(([name, svc]) => (
              <div key={name} className="bg-slate-900 border border-slate-800 rounded-lg p-4 flex items-center gap-3">
                <span className={`w-2 h-2 rounded-full bg-current flex-shrink-0 ${serviceColor(svc.status)}`} />
                <div>
                  <p className="text-sm font-medium text-slate-200 capitalize">{name}</p>
                  <p className={`text-xs font-mono ${serviceColor(svc.status)}`}>
                    {svc.status}{svc.latencyMs !== undefined ? ` · ${svc.latencyMs}ms` : ""}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
