"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useAutoRefresh } from "@/hooks/useAutoRefresh";

type HealthService = { status: string; latencyMs?: number; detail?: string };
type HealthData = { status: string; services: Record<string, HealthService>; timestamp: string };
type InstanceData = { instanceId: string; uptime: number; startedAt: number; metrics: MetricsSummary };
type MetricsSummary = { reqPerMin: number; errorRate: number; p95: number; p50: number; p99: number; totalRequests: number; totalErrors: number };
type HttpTrend = { statusCode: number; count: number };
type DashboardData = {
  semaforo: string;
  metrics: MetricsSummary;
  kpis: { totalInscricoes: number; eventosAtivos: number; pagamentosAprovados: number; erros24h: number; slow24h: number };
  activeUsers: number | null;
  instances: InstanceData[];
  currentInstance: string;
  httpTrending: HttpTrend[];
};

function formatUptime(ms: number): string {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function DevOverviewPage() {
  const [health, setHealth] = useState<HealthData | null>(null);
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);

  const load = useCallback(async () => {
    try {
      const [h, d] = await Promise.all([
        apiFetch("/dev/health").then((r: any) => r.json()),
        apiFetch("/dev/dashboard").then((r: any) => r.json()),
      ]);
      setHealth(h);
      setDashboard(d);
      setLastUpdate(new Date());
    } catch {}
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);
  useAutoRefresh(load, 10_000, autoRefresh);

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
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-bold text-slate-100">System Overview</h1>
          {autoRefresh && (
            <span className="flex items-center gap-1.5 text-xs text-emerald-500">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              LIVE
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {lastUpdate && <span className="text-[10px] text-slate-600">{lastUpdate.toLocaleTimeString("pt-BR")}</span>}
          <button
            onClick={() => setAutoRefresh(!autoRefresh)}
            className={`text-xs px-2 py-1 rounded border transition-colors ${autoRefresh ? "border-emerald-500/30 text-emerald-400 bg-emerald-500/10" : "border-slate-700 text-slate-500"}`}
          >
            {autoRefresh ? "Auto ●" : "Auto ○"}
          </button>
          <button onClick={load} className="text-xs text-slate-500 hover:text-slate-300 transition-colors">↻ Refresh</button>
        </div>
      </div>

      {/* Semáforo + Active Users */}
      {dashboard && (
        <div className="flex items-center gap-6">
          <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg border font-bold text-lg ${semaforoColor}`}>
            <span className="w-3 h-3 rounded-full bg-current animate-pulse" />
            {dashboard.semaforo}
          </div>
          {dashboard.activeUsers !== null && (
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-cyan-500/30 bg-cyan-500/10">
              <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
              <span className="text-lg font-bold text-cyan-400 font-mono">{dashboard.activeUsers}</span>
              <span className="text-xs text-cyan-400/70">online agora</span>
            </div>
          )}
          <div className="text-xs text-slate-600">
            {dashboard.instances.length} instância{dashboard.instances.length > 1 ? "s" : ""} ativa{dashboard.instances.length > 1 ? "s" : ""}
          </div>
        </div>
      )}

      {/* KPIs de métricas (agregadas) */}
      {dashboard && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {[
            { label: "req/min (total)", value: dashboard.metrics.reqPerMin },
            { label: "error rate", value: `${(dashboard.metrics.errorRate * 100).toFixed(1)}%` },
            { label: "p95 ms", value: dashboard.metrics.p95 },
            { label: "p50 ms", value: dashboard.metrics.p50 },
            { label: "p99 ms", value: dashboard.metrics.p99 },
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

      {/* HTTP Status Trending */}
      {dashboard && dashboard.httpTrending.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3">HTTP Status (24h)</h2>
          <div className="flex flex-wrap gap-2">
            {dashboard.httpTrending.map(({ statusCode, count }) => {
              const color = statusCode >= 500 ? "border-red-500/30 bg-red-500/10 text-red-400"
                : statusCode >= 400 ? "border-yellow-500/30 bg-yellow-500/10 text-yellow-400"
                : "border-slate-700 bg-slate-900 text-slate-400";
              return (
                <div key={statusCode} className={`px-3 py-2 rounded-lg border font-mono text-sm ${color}`}>
                  <span className="font-bold">{statusCode}</span>
                  <span className="ml-2 text-xs opacity-70">×{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Instances (multi-replica) */}
      {dashboard && dashboard.instances.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-slate-400 uppercase tracking-wider mb-3">
            Instâncias Railway ({dashboard.instances.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {dashboard.instances.map((inst) => (
              <div key={inst.instanceId} className="bg-slate-900 border border-slate-800 rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400" />
                    <span className="text-sm font-bold text-slate-200 font-mono">{inst.instanceId}</span>
                  </div>
                  {inst.instanceId === dashboard.currentInstance && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">YOU</span>
                  )}
                </div>
                <div className="grid grid-cols-4 gap-3 text-xs">
                  <div>
                    <p className="text-slate-600">req/min</p>
                    <p className="font-bold font-mono text-slate-300">{inst.metrics.reqPerMin}</p>
                  </div>
                  <div>
                    <p className="text-slate-600">errors</p>
                    <p className="font-bold font-mono text-slate-300">{(inst.metrics.errorRate * 100).toFixed(1)}%</p>
                  </div>
                  <div>
                    <p className="text-slate-600">p95</p>
                    <p className="font-bold font-mono text-slate-300">{inst.metrics.p95}ms</p>
                  </div>
                  <div>
                    <p className="text-slate-600">uptime</p>
                    <p className="font-bold font-mono text-slate-300">{formatUptime(inst.uptime)}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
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
