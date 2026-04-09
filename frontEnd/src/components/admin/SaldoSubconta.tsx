"use client";

import { useEffect, useState, useCallback } from "react";
import { apiFetch } from "@/lib/api";
import { Wallet, RefreshCw, TrendingUp } from "lucide-react";

interface SaldoSubcontaProps {
  eventoId: string;
  className?: string;
}

interface SaldoData {
  temSubconta: boolean;
  disponivelCentavos: number;
  totalCentavos: number;
  disponivelFormatado: string;
}

function formatCurrency(centavos: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(centavos / 100);
}

const POLL_INTERVAL_MS = 30_000; // 30 segundos

export function SaldoSubconta({ eventoId, className = "" }: SaldoSubcontaProps) {
  const [saldo, setSaldo] = useState<SaldoData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [ultimaAtualizacao, setUltimaAtualizacao] = useState<Date | null>(null);
  const [animating, setAnimating] = useState(false);

  const fetchSaldo = useCallback(async (isManual = false) => {
    if (isManual) setRefreshing(true);

    try {
      const res = await apiFetch(`/eventos/admin/${eventoId}/saldo`);
      if (!res.ok) return;
      const data: SaldoData = await res.json();

      setSaldo((prev) => {
        // Animar se o saldo mudou
        if (prev && prev.disponivelCentavos !== data.disponivelCentavos) {
          setAnimating(true);
          setTimeout(() => setAnimating(false), 600);
        }
        return data;
      });

      setUltimaAtualizacao(new Date());
    } catch {
      // silencioso — não bloqueia a UI
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [eventoId]);

  // Carga inicial
  useEffect(() => {
    fetchSaldo();
  }, [fetchSaldo]);

  // Polling a cada 30s
  useEffect(() => {
    const interval = setInterval(() => fetchSaldo(), POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [fetchSaldo]);

  // Se não tem subconta, não renderiza nada
  if (!loading && saldo && !saldo.temSubconta) return null;

  const formatarHora = (date: Date) =>
    date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border bg-white shadow-sm transition-all duration-300 ${className}`}
      style={{ borderColor: "rgba(99,102,241,0.15)" }}
    >
      {/* Glow de fundo */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(ellipse at top right, rgba(99,102,241,0.06) 0%, transparent 70%)",
        }}
      />

      <div className="relative z-10 p-5">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
              style={{ background: "rgba(99,102,241,0.1)" }}
            >
              <Wallet className="w-4.5 h-4.5" style={{ color: "#6366f1" }} />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider leading-none">
                Saldo na Subconta
              </p>
              <p className="text-[10px] text-slate-400 mt-0.5">Asaas • Ao vivo</p>
            </div>
          </div>

          {/* Botão refresh manual */}
          <button
            onClick={() => fetchSaldo(true)}
            disabled={refreshing || loading}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-all disabled:opacity-40"
            title="Atualizar saldo"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 transition-transform duration-500 ${refreshing ? "animate-spin" : ""}`}
            />
          </button>
        </div>

        {/* Valor */}
        {loading ? (
          <div className="space-y-2">
            <div className="h-8 w-32 bg-slate-100 rounded-lg animate-pulse" />
            <div className="h-3 w-20 bg-slate-100 rounded animate-pulse" />
          </div>
        ) : saldo ? (
          <div>
            <div
              className={`transition-all duration-300 ${animating ? "scale-105 opacity-80" : "scale-100 opacity-100"}`}
              style={{ transformOrigin: "left center" }}
            >
              <p
                className="text-2xl font-extrabold tracking-tight"
                style={{ color: saldo.disponivelCentavos > 0 ? "#4f46e5" : "#94a3b8" }}
              >
                {saldo.disponivelFormatado}
              </p>
            </div>

            <div className="flex items-center gap-1.5 mt-1.5">
              <TrendingUp className="w-3 h-3 text-emerald-400" />
              <p className="text-[11px] text-slate-400">
                disponível para saque
              </p>
            </div>

            {/* Indicador ao vivo */}
            <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100">
              <div className="flex items-center gap-1.5">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                </span>
                <span className="text-[10px] font-medium text-slate-400">
                  Atualiza a cada 30s
                </span>
              </div>
              {ultimaAtualizacao && (
                <span className="text-[10px] text-slate-300">
                  {formatarHora(ultimaAtualizacao)}
                </span>
              )}
            </div>
          </div>
        ) : (
          <p className="text-sm text-slate-400">Sem dados disponíveis</p>
        )}
      </div>
    </div>
  );
}
