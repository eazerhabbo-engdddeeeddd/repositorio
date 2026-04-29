"use client";

import { useEffect, useRef } from "react";
import { apiFetch } from "@/lib/api";

interface PedidoStatus {
  status: string;
}

interface UsePixPollingOptions {
  pedidoId: string | null;
  enabled: boolean;
  onConfirmado: (data: PedidoStatus & Record<string, unknown>) => void;
}

/**
 * Polling do PIX com:
 *  - Pause automático quando a aba fica oculta (Page Visibility API).
 *  - Backoff progressivo: 5s nos primeiros 60s, 10s até 3min, depois 15s.
 *  - Cleanup robusto (sem leaks de timer ao desmontar ou trocar pedidoId).
 */
export function usePixPolling({ pedidoId, enabled, onConfirmado }: UsePixPollingOptions): void {
  // Mantemos onConfirmado em ref para não re-iniciar o polling a cada render
  const callbackRef = useRef(onConfirmado);
  useEffect(() => { callbackRef.current = onConfirmado; }, [onConfirmado]);

  useEffect(() => {
    if (!enabled || !pedidoId) return;

    let cancelled = false;
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    const startedAt = Date.now();

    const calcularIntervalo = (): number => {
      const elapsed = Date.now() - startedAt;
      if (elapsed < 60_000) return 5_000;     // primeiros 60s: 5s
      if (elapsed < 180_000) return 10_000;   // até 3min: 10s
      return 15_000;                          // depois: 15s
    };

    const tick = async () => {
      if (cancelled) return;

      // Aba escondida: re-agenda sem chamar a API (economia de bateria/dados)
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        timeoutId = setTimeout(tick, calcularIntervalo());
        return;
      }

      try {
        const res = await apiFetch(`/pedidos/${pedidoId}`);
        if (cancelled) return;
        if (res.ok) {
          const data = await res.json();
          if (data.status === "CONFIRMADO") {
            cancelled = true;
            callbackRef.current(data);
            return;
          }
        }
      } catch {
        // erros transitórios não interrompem o polling
      }

      if (!cancelled) {
        timeoutId = setTimeout(tick, calcularIntervalo());
      }
    };

    // Quando o usuário volta para a aba, dispara um check imediato
    const onVisibility = () => {
      if (document.visibilityState === "visible" && !cancelled) {
        if (timeoutId) clearTimeout(timeoutId);
        tick();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    // Primeiro check imediato (sem espera)
    tick();

    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [pedidoId, enabled]);
}
