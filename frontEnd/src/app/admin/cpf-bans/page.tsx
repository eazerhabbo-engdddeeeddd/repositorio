"use client";

import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import {
  ShieldBan,
  ShieldCheck,
  Loader2,
  AlertCircle,
  X,
  Ban,
  CheckCircle,
} from "lucide-react";
import Loading from "@/app/loading";

interface CpfBan {
  id: string;
  cpfLast4: string | null;
  nomeBanido: string | null;
  motivo: string | null;
  status: "ATIVO" | "REVOGADO";
  banidoEm: string;
  revogadoEm: string | null;
  banidoPor: { nome: string } | null;
}

function maskCpf(last4: string | null) {
  return last4 ? `***.***.***.${last4}` : "***.***.***-**";
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function CpfBansPage() {
  const [bans, setBans] = useState<CpfBan[]>([]);
  const [loading, setLoading] = useState(true);
  const [mostrarRevogados, setMostrarRevogados] = useState(false);

  // Form banir
  const [cpfInput, setCpfInput] = useState("");
  const [motivoInput, setMotivoInput] = useState("");
  const [banindo, setBanindo] = useState(false);
  const [erroBanir, setErroBanir] = useState<string | null>(null);

  // Revogando
  const [revogando, setRevogando] = useState<string | null>(null);
  const [modalRevogarBan, setModalRevogarBan] = useState<CpfBan | null>(null);
  const [erroRevogacao, setErroRevogacao] = useState<string | null>(null);

  useEffect(() => {
    fetchBans();
  }, [mostrarRevogados]);

  async function fetchBans() {
    setLoading(true);
    try {
      const status = mostrarRevogados ? "" : "ATIVO";
      const res = await apiFetch(`/admin/cpf-bans${status ? `?status=${status}` : ""}`);
      if (res.ok) {
        const data = await res.json();
        setBans(data.bans);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleBanir() {
    const cpfRaw = cpfInput.replace(/\D/g, "");
    if (cpfRaw.length !== 11) {
      setErroBanir("Informe um CPF válido com 11 dígitos.");
      return;
    }
    setBanindo(true);
    setErroBanir(null);
    try {
      const res = await apiFetch("/admin/cpf-bans", {
        method: "POST",
        body: JSON.stringify({ cpf: cpfRaw, motivo: motivoInput || undefined }),
      });
      if (!res.ok) {
        const data = await res.json();
        setErroBanir(data.error || "Erro ao banir CPF.");
        return;
      }
      setCpfInput("");
      setMotivoInput("");
      await fetchBans();
    } finally {
      setBanindo(false);
    }
  }

  function abrirModalRevogar(ban: CpfBan) {
    setModalRevogarBan(ban);
    setErroRevogacao(null);
  }

  async function confirmarRevogar() {
    if (!modalRevogarBan) return;
    setRevogando(modalRevogarBan.id);
    setErroRevogacao(null);
    try {
      const res = await apiFetch(`/admin/cpf-bans/${modalRevogarBan.id}/unban`, { method: "POST" });
      if (res.ok) {
        setModalRevogarBan(null);
        await fetchBans();
      } else {
        const data = await res.json();
        setErroRevogacao(data.error || "Erro ao revogar ban.");
      }
    } catch {
      setErroRevogacao("Erro de conexão ao tentar revogar.");
    } finally {
      setRevogando(null);
    }
  }

  const bansFiltrados = mostrarRevogados ? bans : bans.filter((b) => b.status === "ATIVO");

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Banimentos por CPF</h1>
        <p className="text-slate-500 mt-1">
          CPFs banidos são impedidos de criar conta, inscrever-se ou pagar em eventos.
        </p>
      </div>

      {/* Form banir */}
      <div className="bg-white rounded-2xl border border-slate-100 p-6">
        <h2 className="text-lg font-semibold text-slate-900 mb-4 flex items-center gap-2">
          <ShieldBan className="w-5 h-5 text-red-500" />
          Banir CPF
        </h2>

        {erroBanir && (
          <div className="flex items-center gap-3 px-4 py-3 bg-red-50 text-red-700 rounded-xl border border-red-100 text-sm mb-4">
            <AlertCircle className="w-4 h-4 shrink-0" />
            {erroBanir}
          </div>
        )}

        <div className="flex flex-col md:flex-row gap-3">
          <input
            type="text"
            value={cpfInput}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, "").slice(0, 11);
              const mask = v
                .replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4")
                .replace(/(\d{3})(\d{3})(\d{3})/, "$1.$2.$3")
                .replace(/(\d{3})(\d{3})/, "$1.$2")
                .replace(/(\d{3})/, "$1");
              setCpfInput(mask);
              setErroBanir(null);
            }}
            placeholder="000.000.000-00"
            className="w-full md:w-48 px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
          />
          <input
            type="text"
            value={motivoInput}
            onChange={(e) => setMotivoInput(e.target.value)}
            placeholder="Motivo (opcional)"
            className="flex-1 px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
          />
          <button
            onClick={handleBanir}
            disabled={banindo}
            className="cursor-pointer inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-red-600 text-white font-semibold rounded-xl hover:bg-red-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap"
          >
            {banindo ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Ban className="w-4 h-4" />
            )}
            Banir CPF
          </button>
        </div>
      </div>

      {/* Lista */}
      <div className="bg-white rounded-2xl border border-slate-100">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">
            {mostrarRevogados ? "Todos os bans" : "CPFs banidos"}
            <span className="ml-2 text-sm font-normal text-slate-400">
              ({bansFiltrados.length})
            </span>
          </h2>
          <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-600">
            <input
              type="checkbox"
              checked={mostrarRevogados}
              onChange={(e) => setMostrarRevogados(e.target.checked)}
              className="w-4 h-4 rounded border-slate-300 text-[#ed7424] focus:ring-[#ed7424]"
            />
            Mostrar revogados
          </label>
        </div>

        {loading ? (
          <Loading />
        ) : bansFiltrados.length === 0 ? (
          <div className="text-center py-12 text-slate-400">
            <ShieldCheck className="w-10 h-10 mx-auto mb-2" />
            <p className="text-sm">Nenhum CPF banido</p>
          </div>
        ) : (
          <table className="w-full">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left py-3 px-6 text-sm font-medium text-slate-500">Nome</th>
                <th className="text-left py-3 px-6 text-sm font-medium text-slate-500">CPF</th>
                <th className="text-left py-3 px-6 text-sm font-medium text-slate-500">Motivo</th>
                <th className="text-left py-3 px-6 text-sm font-medium text-slate-500">Banido por</th>
                <th className="text-left py-3 px-6 text-sm font-medium text-slate-500">Data</th>
                <th className="text-left py-3 px-6 text-sm font-medium text-slate-500">Status</th>
                <th className="py-3 px-6" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bansFiltrados.map((ban) => (
                <tr key={ban.id} className="hover:bg-slate-50/50">
                  <td className="py-3 px-6 text-sm text-slate-900 font-medium">
                    {ban.nomeBanido || <span className="text-slate-400">—</span>}
                  </td>
                  <td className="py-3 px-6 font-mono text-sm text-slate-900">
                    {maskCpf(ban.cpfLast4)}
                  </td>
                  <td className="py-3 px-6 text-sm text-slate-600">
                    {ban.motivo || <span className="text-slate-400">—</span>}
                  </td>
                  <td className="py-3 px-6 text-sm text-slate-600">
                    {ban.banidoPor?.nome || <span className="text-slate-400">—</span>}
                  </td>
                  <td className="py-3 px-6 text-sm text-slate-500">
                    {formatDate(ban.banidoEm)}
                  </td>
                  <td className="py-3 px-6">
                    {ban.status === "ATIVO" ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium bg-red-50 text-red-700 rounded-full">
                        <ShieldBan className="w-3 h-3" />
                        Ativo
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium bg-slate-100 text-slate-500 rounded-full">
                        <ShieldCheck className="w-3 h-3" />
                        Revogado
                      </span>
                    )}
                  </td>
                  <td className="py-3 px-6 text-right">
                    {ban.status === "ATIVO" && (
                      <button
                        onClick={() => abrirModalRevogar(ban)}
                        disabled={revogando === ban.id}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors disabled:opacity-50"
                      >
                        {revogando === ban.id ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <X className="w-3 h-3" />
                        )}
                        Revogar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal Revogar Ban */}
      {modalRevogarBan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={() => !revogando && setModalRevogarBan(null)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Header Emerald */}
            <div className="bg-emerald-600 px-6 py-5 flex items-start gap-4">
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-white" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-white">Revogar Banimento</h3>
                <p className="text-emerald-50 text-sm mt-0.5">O atleta voltará a ter acesso ao sistema.</p>
              </div>
            </div>

            <div className="p-6 space-y-5">
              {/* Alert Info */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
                <p className="text-xs text-slate-500 font-medium uppercase tracking-wider mb-1">CPF a ser liberado</p>
                <p className="font-mono text-lg font-bold text-slate-900">{maskCpf(modalRevogarBan.cpfLast4)}</p>
                {modalRevogarBan.motivo && (
                  <p className="text-sm text-slate-600 mt-2 border-t border-slate-200/60 pt-2 line-clamp-2">
                    <span className="font-medium text-slate-500 block mb-0.5 text-xs">Motivo original do ban:</span>
                    {modalRevogarBan.motivo}
                  </p>
                )}
              </div>

              {erroRevogacao && (
                <div className="flex items-center gap-2 px-4 py-3 bg-red-50 text-red-700 rounded-xl text-sm border border-red-100">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {erroRevogacao}
                </div>
              )}

              {/* Ações */}
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setModalRevogarBan(null)}
                  disabled={!!revogando}
                  className="cursor-pointer flex-1 px-4 py-3 bg-slate-100 text-slate-700 font-semibold rounded-xl hover:bg-slate-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancelar
                </button>
                <button
                  onClick={confirmarRevogar}
                  disabled={!!revogando}
                  className="cursor-pointer flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 bg-emerald-600 text-white font-semibold rounded-xl hover:bg-emerald-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {revogando ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      Revogando...
                    </>
                  ) : (
                    <>
                      <CheckCircle className="w-4 h-4 shrink-0" />
                      Confirmar
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
