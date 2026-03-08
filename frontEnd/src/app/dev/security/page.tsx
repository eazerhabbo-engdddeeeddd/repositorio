"use client";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";

type SecurityEntry = { id: string; timestamp: string; event: string; ip: string | null; userAgent: string | null; userId: string | null; route: string | null; details: any };
type SecurityData = { events: SecurityEntry[]; total: number; page: number; limit: number; kpis: { rateLimitHits: number; loginFailed: number; originBlocked: number; forbiddenAccess: number } };
type IpBan = { id: string; ip: string; motivo: string | null; banidoEm: string; ativo: boolean };
type TrustedIp = { id: string; ip: string; label: string | null; addedAt: string };

const eventColor: Record<string, string> = {
  LOGIN_OK: "text-emerald-400",
  LOGIN_FAILED: "text-red-400",
  REFRESH_FAILED: "text-orange-400",
  RATE_LIMIT_HIT: "text-yellow-400",
  ORIGIN_BLOCKED: "text-red-400",
  FORBIDDEN_ACCESS: "text-red-400",
  DEV_ACCESS: "text-blue-400",
  RESET_REQUESTED: "text-slate-400",
  RESET_USED: "text-slate-400",
};

export default function DevSecurityPage() {
  const [data, setData] = useState<SecurityData | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [bans, setBans] = useState<IpBan[]>([]);
  const [trusted, setTrusted] = useState<TrustedIp[]>([]);
  const [actionIp, setActionIp] = useState<string | null>(null);

  const load = (p = page) => {
    setLoading(true);
    apiFetch(`/dev/security?page=${p}&limit=20`).then((r: any) => r.json()).then(setData).finally(() => setLoading(false));
  };

  const loadBans = () => apiFetch("/dev/ip-bans").then((r: any) => r.json()).then((d: any) => setBans(d.bans ?? []));
  const loadTrusted = () => apiFetch("/dev/trusted-ips").then((r: any) => r.json()).then((d: any) => setTrusted(d.trusted ?? []));

  useEffect(() => { load(); loadBans(); loadTrusted(); }, [page]);

  const isBanned = (ip: string | null) => ip !== null && bans.some((b) => b.ip === ip);
  const isTrusted = (ip: string | null) => ip !== null && trusted.some((t) => t.ip === ip);

  const banIp = async (ip: string) => {
    setActionIp(ip);
    await apiFetch("/dev/ip-bans", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ip, motivo: "Banido via painel DEV" }) });
    await loadBans();
    setActionIp(null);
  };

  const revokeBan = async (ip: string) => {
    setActionIp(ip);
    await apiFetch(`/dev/ip-bans/${encodeURIComponent(ip)}`, { method: "DELETE" });
    await loadBans();
    setActionIp(null);
  };

  const trustIp = async (ip: string) => {
    setActionIp(ip);
    await apiFetch("/dev/trusted-ips", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ip }) });
    await loadTrusted();
    setActionIp(null);
  };

  const untrustIp = async (ip: string) => {
    setActionIp(ip);
    await apiFetch(`/dev/trusted-ips/${encodeURIComponent(ip)}`, { method: "DELETE" });
    await loadTrusted();
    setActionIp(null);
  };

  return (
    <div className="p-8 space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-slate-100">Segurança</h1>
        <button onClick={() => load(page)} className="text-xs text-slate-500 hover:text-slate-300 transition-colors">↻ Refresh</button>
      </div>

      {data && (
        <>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Rate Limit Hits 24h", value: data.kpis.rateLimitHits, color: data.kpis.rateLimitHits > 50 ? "text-red-400" : "text-yellow-400" },
              { label: "Login Falhos 24h", value: data.kpis.loginFailed, color: data.kpis.loginFailed > 20 ? "text-red-400" : "text-slate-400" },
              { label: "Origin Bloqueado 24h", value: data.kpis.originBlocked, color: data.kpis.originBlocked > 0 ? "text-red-400" : "text-slate-500" },
              { label: "Acesso Negado 24h", value: data.kpis.forbiddenAccess, color: data.kpis.forbiddenAccess > 0 ? "text-orange-400" : "text-slate-500" },
            ].map(({ label, value, color }) => (
              <div key={label} className="bg-slate-900 border border-slate-800 rounded-lg p-4">
                <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">{label}</p>
                <p className={`text-2xl font-bold font-mono ${color}`}>{value}</p>
              </div>
            ))}
          </div>

          {loading ? (
            <div className="flex items-center justify-center h-32">
              <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-500 text-xs uppercase tracking-wider">
                    <th className="text-left px-4 py-3">Timestamp</th>
                    <th className="text-left px-4 py-3">Evento</th>
                    <th className="text-left px-4 py-3">IP</th>
                    <th className="text-left px-4 py-3">Rota</th>
                    <th className="text-left px-4 py-3">User ID</th>
                    <th className="text-left px-4 py-3">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {data.events.map((e) => {
                    const trusted_ = isTrusted(e.ip);
                    const banned_ = isBanned(e.ip);
                    const busy = actionIp === e.ip;

                    return (
                      <tr key={e.id} className={`border-b border-slate-800/50 ${trusted_ ? "opacity-40 hover:opacity-70" : "hover:bg-slate-800/30"} transition-opacity`}>
                        <td className="px-4 py-3 text-slate-500 text-xs">{new Date(e.timestamp).toLocaleString('pt-BR')}</td>
                        <td className="px-4 py-3">
                          <span className={`text-xs font-mono ${trusted_ ? "text-slate-500" : (eventColor[e.event] ?? "text-slate-400")}`}>{e.event}</span>
                        </td>
                        <td className="px-4 py-3 text-xs font-mono">
                          <span className={trusted_ ? "text-slate-600" : "text-slate-400"}>{e.ip ?? "-"}</span>
                          {trusted_ && <span className="ml-2 text-[10px] text-slate-600 border border-slate-700 rounded px-1">conhecido</span>}
                          {banned_ && <span className="ml-2 text-[10px] text-red-700 border border-red-900 rounded px-1">banido</span>}
                        </td>
                        <td className="px-4 py-3 text-slate-500 text-xs font-mono truncate max-w-[150px]">{e.route ?? "-"}</td>
                        <td className="px-4 py-3 text-slate-500 text-xs font-mono">{e.userId ? e.userId.slice(0, 8) + "..." : "-"}</td>
                        <td className="px-4 py-3">
                          {e.ip ? (
                            <div className="flex items-center gap-2">
                              {/* Ban / Revogar ban */}
                              {banned_ ? (
                                <button onClick={() => revokeBan(e.ip!)} disabled={busy} className="text-xs px-2 py-1 bg-slate-800 border border-slate-700 text-slate-400 rounded hover:bg-slate-700 transition-colors disabled:opacity-50">
                                  {busy ? "..." : "Revogar ban"}
                                </button>
                              ) : (
                                <button onClick={() => banIp(e.ip!)} disabled={busy || trusted_} className="text-xs px-2 py-1 bg-red-900/40 border border-red-800 text-red-400 rounded hover:bg-red-900/70 transition-colors disabled:opacity-30">
                                  {busy ? "..." : "Banir"}
                                </button>
                              )}

                              {/* Marcar / desmarcar como conhecido */}
                              {trusted_ ? (
                                <button onClick={() => untrustIp(e.ip!)} disabled={busy} className="text-xs px-2 py-1 bg-slate-800 border border-slate-700 text-slate-500 rounded hover:bg-slate-700 transition-colors disabled:opacity-50">
                                  {busy ? "..." : "Desmarcar"}
                                </button>
                              ) : (
                                <button onClick={() => trustIp(e.ip!)} disabled={busy || banned_} className="text-xs px-2 py-1 bg-slate-800 border border-slate-600 text-slate-400 rounded hover:bg-slate-700 transition-colors disabled:opacity-30">
                                  {busy ? "..." : "Amigo"}
                                </button>
                              )}
                            </div>
                          ) : "-"}
                        </td>
                      </tr>
                    );
                  })}
                  {data.events.length === 0 && (
                    <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-600">Nenhum evento registrado.</td></tr>
                  )}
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

      {/* IPs Conhecidos */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">IPs Conhecidos ({trusted.length})</h2>
        {trusted.length === 0 ? (
          <p className="text-xs text-slate-600">Nenhum IP marcado como conhecido.</p>
        ) : (
          <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-slate-500 text-xs uppercase tracking-wider">
                  <th className="text-left px-4 py-3">IP</th>
                  <th className="text-left px-4 py-3">Label</th>
                  <th className="text-left px-4 py-3">Adicionado em</th>
                  <th className="text-left px-4 py-3">Ação</th>
                </tr>
              </thead>
              <tbody>
                {trusted.map((t) => (
                  <tr key={t.id} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                    <td className="px-4 py-3 text-slate-400 text-xs font-mono">{t.ip}</td>
                    <td className="px-4 py-3 text-slate-500 text-xs">{t.label ?? <span className="text-slate-700">—</span>}</td>
                    <td className="px-4 py-3 text-slate-500 text-xs">{new Date(t.addedAt).toLocaleString('pt-BR')}</td>
                    <td className="px-4 py-3">
                      <button onClick={() => untrustIp(t.ip)} className="text-xs px-2 py-1 bg-slate-800 border border-slate-700 text-slate-400 rounded hover:bg-slate-700 transition-colors">
                        Remover
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* IPs Banidos */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">IPs Banidos ({bans.length})</h2>
        {bans.length === 0 ? (
          <p className="text-xs text-slate-600">Nenhum IP banido.</p>
        ) : (
          <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-800 text-slate-500 text-xs uppercase tracking-wider">
                  <th className="text-left px-4 py-3">IP</th>
                  <th className="text-left px-4 py-3">Motivo</th>
                  <th className="text-left px-4 py-3">Banido em</th>
                  <th className="text-left px-4 py-3">Ação</th>
                </tr>
              </thead>
              <tbody>
                {bans.map((b) => (
                  <tr key={b.id} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                    <td className="px-4 py-3 text-red-400 text-xs font-mono">{b.ip}</td>
                    <td className="px-4 py-3 text-slate-500 text-xs">{b.motivo ?? "-"}</td>
                    <td className="px-4 py-3 text-slate-500 text-xs">{new Date(b.banidoEm).toLocaleString('pt-BR')}</td>
                    <td className="px-4 py-3">
                      <button onClick={() => revokeBan(b.ip)} className="text-xs px-2 py-1 bg-slate-800 border border-slate-700 text-slate-400 rounded hover:bg-slate-700 transition-colors">
                        Revogar
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
