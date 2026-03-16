import { useEffect, useRef } from "react";

/**
 * Hook para auto-refresh periódico.
 * @param callback - Função a ser chamada periodicamente
 * @param intervalMs - Intervalo em ms (default: 10s)
 * @param enabled - Se o polling está ativo (default: true)
 */
export function useAutoRefresh(
  callback: () => void,
  intervalMs = 10_000,
  enabled = true
) {
  const savedCallback = useRef(callback);

  useEffect(() => {
    savedCallback.current = callback;
  }, [callback]);

  useEffect(() => {
    if (!enabled) return;
    const id = setInterval(() => savedCallback.current(), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs, enabled]);
}
