"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/api";

// ─── Types ───────────────────────────────────────────────────────────────────
// k6 v1.x summary-export usa formato flat (sem wrapper type/contains/values)

type K6Metric = {
  // Trend (http_req_duration, cp_eventos_duration...)
  avg?: number; min?: number; med?: number; max?: number;
  "p(90)"?: number; "p(95)"?: number; "p(99)"?: number;
  // Rate (http_req_failed, cp_errors...)
  passes?: number; fails?: number; value?: number;
  // Counter (http_reqs, cp_erros_4xx...)
  count?: number; rate?: number;
  // Thresholds: true = violado (FAIL), false = ok (PASS)
  thresholds?: Record<string, boolean>;
};

type K6Check = { name: string; passes: number; fails: number; [k: string]: any };
type K6Group = { name: string; checks: Record<string, K6Check> | K6Check[]; groups: Record<string, K6Group> | K6Group[] };

type K6Summary = {
  metrics: Record<string, K6Metric>;
  root_group?: {
    // k6 v1.x: objetos (map), não arrays; k6 antigo: arrays
    groups: Record<string, K6Group> | K6Group[];
    checks: Record<string, K6Check> | K6Check[];
  };
};

type TestRun = {
  id: string;
  savedAt: string;
  label: string | null;
  scenario: string | null;
  baseUrl: string | null;
  summary: K6Summary;
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function extractMetrics(summary: K6Summary) {
  const m = summary.metrics;
  // k6 v1.x: métricas são objetos flat (sem wrapper .values)
  const dur    = m["http_req_duration"] ?? {};
  const failed = m["http_req_failed"]   ?? {};
  const reqs   = m["http_reqs"]         ?? {};
  const cpErr  = m["cp_errors"]         ?? {};
  const cpEvt  = m["cp_eventos_duration"] ?? {};
  const vusMax = m["vus_max"]           ?? {};

  // Rate metrics usam `value` (0-1) no k6 v1.x
  const failRate = failed.value ?? (failed.fails != null && (failed.passes ?? 0) + (failed.fails ?? 0) > 0
    ? (failed.fails ?? 0) / ((failed.passes ?? 0) + (failed.fails ?? 0))
    : 0);

  return {
    totalRequests: Math.round(reqs.count ?? 0),
    reqRate: (reqs.rate ?? 0).toFixed(2),
    errorRate: (failRate * 100).toFixed(2),
    avgMs: Math.round(dur.avg ?? 0),
    p90Ms: Math.round((dur as any)["p(90)"] ?? 0),
    p95Ms: Math.round((dur as any)["p(95)"] ?? 0),
    p99Ms: Math.round((dur as any)["p(99)"] ?? 0),
    maxMs: Math.round(dur.max ?? 0),
    cpErrorRate: ((cpErr.value ?? 0) * 100).toFixed(2),
    cpEventosP95: Math.round((cpEvt as any)["p(95)"] ?? 0),
    maxVUs: Math.round(vusMax.max ?? 0),
  };
}

function getThresholds(summary: K6Summary) {
  const results: Array<{ metric: string; threshold: string; ok: boolean }> = [];
  for (const [metric, data] of Object.entries(summary.metrics)) {
    if (data.thresholds) {
      for (const [threshold, violated] of Object.entries(data.thresholds)) {
        // k6 v1.x: true = violado (FAIL), false = não violado (PASS)
        results.push({ metric, threshold, ok: violated === false });
      }
    }
  }
  return results;
}

// Converte objeto ou array para array (compatível com k6 v1.x e anteriores)
function toArr<T>(val: Record<string, T> | T[] | undefined | null): T[] {
  if (!val) return [];
  return Array.isArray(val) ? val : Object.values(val);
}

function getAllChecks(summary: K6Summary) {
  const checks: Array<{ group: string; name: string; passes: number; fails: number }> = [];
  const rg = summary.root_group;
  if (!rg) return checks;

  for (const c of toArr(rg.checks)) {
    checks.push({ group: "root", name: c.name, passes: c.passes, fails: c.fails });
  }
  for (const g of toArr<K6Group>(rg.groups as any)) {
    for (const c of toArr(g.checks)) {
      checks.push({ group: g.name, name: c.name, passes: c.passes, fails: c.fails });
    }
  }
  return checks;
}

function overallPassed(summary: K6Summary) {
  return getThresholds(summary).every((t) => t.ok);
}

function fmtMs(ms: number) {
  return ms >= 1000 ? `${(ms / 1000).toFixed(2)}s` : `${ms}ms`;
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleString("pt-BR");
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function ResultsView({ run }: { run: TestRun }) {
  const m = extractMetrics(run.summary);
  const thresholds = getThresholds(run.summary);
  const checks = getAllChecks(run.summary);
  const passed = overallPassed(run.summary);

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className={`rounded-lg p-4 flex items-center gap-3 ${passed ? "bg-emerald-500/10 border border-emerald-500/30" : "bg-red-500/10 border border-red-500/30"}`}>
        <span className={`w-3 h-3 rounded-full ${passed ? "bg-emerald-400" : "bg-red-400 animate-pulse"}`} />
        <div>
          <p className={`text-sm font-bold ${passed ? "text-emerald-400" : "text-red-400"}`}>
            {passed ? "Todos os thresholds passaram" : "Alguns thresholds falharam"}
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            {run.scenario && <span className="mr-3">Cenário: <span className="text-slate-300">{run.scenario}</span></span>}
            {run.baseUrl && <span className="mr-3">URL: <span className="text-slate-300 font-mono text-xs">{run.baseUrl}</span></span>}
            {run.label && <span>Label: <span className="text-slate-300">{run.label}</span></span>}
          </p>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Requisições", value: m.totalRequests.toLocaleString("pt-BR"), color: "text-slate-100" },
          { label: "Req/s", value: m.reqRate, color: "text-slate-100" },
          { label: "Taxa de erro", value: `${m.errorRate}%`, color: parseFloat(m.errorRate) > 5 ? "text-red-400" : "text-emerald-400" },
          { label: "VUs máx.", value: m.maxVUs, color: "text-slate-100" },
          { label: "p95 duração", value: fmtMs(m.p95Ms), color: m.p95Ms > 3000 ? "text-red-400" : m.p95Ms > 1500 ? "text-yellow-400" : "text-emerald-400" },
          { label: "p99 duração", value: fmtMs(m.p99Ms), color: m.p99Ms > 5000 ? "text-red-400" : "text-slate-100" },
          { label: "Média", value: fmtMs(m.avgMs), color: "text-slate-100" },
          { label: "Máximo", value: fmtMs(m.maxMs), color: "text-slate-400" },
        ].map(({ label, value, color }) => (
          <div key={label} className="bg-slate-900 border border-slate-800 rounded-lg p-3">
            <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">{label}</p>
            <p className={`text-xl font-bold font-mono ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      {/* Thresholds */}
      {thresholds.length > 0 && (
        <div>
          <h3 className="text-xs text-slate-500 uppercase tracking-wider mb-3">Thresholds</h3>
          <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-slate-500 text-xs uppercase tracking-wider">
                  <th className="text-left px-4 py-3">Métrica</th>
                  <th className="text-left px-4 py-3">Condição</th>
                  <th className="text-left px-4 py-3">Resultado</th>
                </tr>
              </thead>
              <tbody>
                {thresholds.map((t, i) => (
                  <tr key={i} className="border-b border-slate-800/50">
                    <td className="px-4 py-2 text-xs font-mono text-slate-400">{t.metric}</td>
                    <td className="px-4 py-2 text-xs font-mono text-slate-300">{t.threshold}</td>
                    <td className="px-4 py-2">
                      <span className={`text-xs font-bold ${t.ok ? "text-emerald-400" : "text-red-400"}`}>
                        {t.ok ? "✓ PASS" : "✗ FAIL"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Custom metrics CP */}
      {(m.cpEventosP95 > 0 || parseFloat(m.cpErrorRate) > 0) && (
        <div>
          <h3 className="text-xs text-slate-500 uppercase tracking-wider mb-3">Métricas ContaPassos</h3>
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-slate-900 border border-slate-800 rounded-lg p-3">
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">cp_errors rate</p>
              <p className={`text-xl font-bold font-mono ${parseFloat(m.cpErrorRate) > 5 ? "text-red-400" : "text-emerald-400"}`}>
                {m.cpErrorRate}%
              </p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-lg p-3">
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">cp_eventos p95</p>
              <p className={`text-xl font-bold font-mono ${m.cpEventosP95 > 2000 ? "text-red-400" : m.cpEventosP95 > 1000 ? "text-yellow-400" : "text-emerald-400"}`}>
                {fmtMs(m.cpEventosP95)}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Checks */}
      {checks.length > 0 && (
        <div>
          <h3 className="text-xs text-slate-500 uppercase tracking-wider mb-3">Checks</h3>
          <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-slate-500 text-xs uppercase tracking-wider">
                  <th className="text-left px-4 py-3">Grupo</th>
                  <th className="text-left px-4 py-3">Check</th>
                  <th className="text-right px-4 py-3">Passes</th>
                  <th className="text-right px-4 py-3">Fails</th>
                  <th className="text-right px-4 py-3">Taxa</th>
                </tr>
              </thead>
              <tbody>
                {checks.map((c, i) => {
                  const total = c.passes + c.fails;
                  const rate = total > 0 ? ((c.passes / total) * 100).toFixed(1) : "0.0";
                  return (
                    <tr key={i} className="border-b border-slate-800/50">
                      <td className="px-4 py-2 text-xs text-slate-500 font-mono">{c.group}</td>
                      <td className="px-4 py-2 text-xs text-slate-300">{c.name}</td>
                      <td className="px-4 py-2 text-right text-xs text-emerald-400 font-mono">{c.passes}</td>
                      <td className="px-4 py-2 text-right text-xs font-mono">
                        <span className={c.fails > 0 ? "text-red-400" : "text-slate-600"}>{c.fails}</span>
                      </td>
                      <td className="px-4 py-2 text-right text-xs font-mono text-slate-400">{rate}%</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function DevTestesPage() {
  const [runs, setRuns] = useState<TestRun[]>([]);
  const [selected, setSelected] = useState<TestRun | null>(null);
  const [uploading, setUploading] = useState(false);
  const [label, setLabel] = useState("");
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadRuns = useCallback(async () => {
    try {
      const r = await apiFetch("/dev/testes");
      const data = await (r as any).json();
      setRuns(data.runs ?? []);
    } catch {}
  }, []);

  useEffect(() => { loadRuns(); }, [loadRuns]);

  async function handleFile(file: File) {
    if (!file.name.endsWith(".json")) return;
    try {
      const text = await file.text();
      const summary = JSON.parse(text) as K6Summary;

      // Validação mínima
      if (!summary.metrics) {
        alert("JSON inválido: campo 'metrics' não encontrado. Certifique-se de usar --summary-export=summary.json");
        return;
      }

      // Preview imediato
      const preview: TestRun = {
        id: Date.now().toString(),
        savedAt: new Date().toISOString(),
        label: label || null,
        scenario: null,
        baseUrl: null,
        summary,
      };
      setSelected(preview);

      // Salvar no backend
      setUploading(true);
      try {
        await apiFetch("/dev/testes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ summary, label: label || undefined }),
        });
        await loadRuns();
      } finally {
        setUploading(false);
        setLabel("");
      }
    } catch {
      alert("Erro ao ler o arquivo JSON.");
    }
  }

  function onFileInput(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = "";
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  }

  async function deleteRun(id: string, e: React.MouseEvent) {
    e.stopPropagation();
    await apiFetch(`/dev/testes/${id}`, { method: "DELETE" });
    setRuns((prev) => prev.filter((r) => r.id !== id));
    if (selected?.id === id) setSelected(null);
  }

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-100">Testes k6</h1>
        <p className="text-xs text-slate-500">
          Execute: <span className="font-mono text-slate-400">k6 run --summary-export=summary.json stress-test.js</span>
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sidebar: upload + histórico */}
        <div className="space-y-4">
          {/* Upload zone */}
          <div>
            <h2 className="text-xs text-slate-500 uppercase tracking-wider mb-3">Importar resultado</h2>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              className="hidden"
              onChange={onFileInput}
            />
            <div
              onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors ${
                dragging
                  ? "border-emerald-500 bg-emerald-500/10"
                  : "border-slate-700 hover:border-slate-600 bg-slate-900"
              }`}
            >
              <p className="text-sm text-slate-400">
                {uploading ? "Salvando..." : "Arraste o summary.json aqui"}
              </p>
              <p className="text-xs text-slate-600 mt-1">ou clique para selecionar</p>
            </div>
            <input
              type="text"
              placeholder="Label opcional (ex: v1.2 pesado prod)"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="mt-2 w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-300 placeholder-slate-600 focus:outline-none focus:border-emerald-500"
            />
          </div>

          {/* Histórico */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs text-slate-500 uppercase tracking-wider">Histórico</h2>
              <button onClick={loadRuns} className="text-xs text-slate-600 hover:text-slate-400 transition-colors">↻</button>
            </div>
            {runs.length === 0 && (
              <p className="text-xs text-slate-600">Nenhum teste salvo ainda.</p>
            )}
            <div className="space-y-2">
              {runs.map((run) => {
                const m = extractMetrics(run.summary);
                const passed = overallPassed(run.summary);
                const isSelected = selected?.id === run.id;
                return (
                  <div
                    key={run.id}
                    onClick={() => setSelected(run)}
                    className={`border rounded-lg p-3 cursor-pointer transition-colors ${
                      isSelected
                        ? "border-emerald-500/40 bg-emerald-500/5"
                        : "border-slate-800 bg-slate-900 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full flex-shrink-0 ${passed ? "bg-emerald-500" : "bg-red-500"}`} />
                        <span className="text-xs text-slate-300 truncate max-w-[120px]">
                          {run.label || run.scenario || "sem label"}
                        </span>
                      </div>
                      <button
                        onClick={(e) => deleteRun(run.id, e)}
                        className="text-slate-700 hover:text-red-500 transition-colors text-xs"
                        title="Apagar"
                      >
                        ✕
                      </button>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-slate-500 font-mono">
                      <span>p95 {fmtMs(m.p95Ms)}</span>
                      <span>err {m.errorRate}%</span>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{fmtDate(run.savedAt)}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Main: results */}
        <div className="lg:col-span-2">
          {selected ? (
            <ResultsView run={selected} />
          ) : (
            <div className="flex flex-col items-center justify-center h-64 border border-slate-800 rounded-lg bg-slate-900">
              <p className="text-sm text-slate-500">Importe um summary.json ou selecione um teste do histórico</p>
              <p className="text-xs text-slate-600 mt-2 font-mono">k6 run --summary-export=summary.json -e SCENARIO=medio stress-test.js</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
