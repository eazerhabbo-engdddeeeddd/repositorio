"use client";

import { useEffect, useState } from "react";
import { Clock } from "lucide-react";

interface TempoRestante {
  minutos: number;
  segundos: number;
  expirado: boolean;
}

function calcular(expiraEm: string): TempoRestante {
  const diff = new Date(expiraEm).getTime() - Date.now();
  if (diff <= 0) return { minutos: 0, segundos: 0, expirado: true };
  return {
    minutos: Math.floor(diff / 60000),
    segundos: Math.floor((diff % 60000) / 1000),
    expirado: false,
  };
}

interface TimerProps {
  expiraEm: string;
  onExpire: () => void;
  variant?: "pill" | "expira-em";
}

/**
 * Timer isolado — re-renderiza apenas a si mesmo a cada 1s.
 * Antes: o `useState` do timer ficava no componente raiz da inscrição,
 * forçando re-render da árvore inteira (~1400 linhas) a cada segundo.
 */
export function Timer({ expiraEm, onExpire, variant = "pill" }: TimerProps) {
  const [tempo, setTempo] = useState<TempoRestante>(() => calcular(expiraEm));

  useEffect(() => {
    const id = setInterval(() => {
      const t = calcular(expiraEm);
      setTempo(t);
      if (t.expirado) {
        clearInterval(id);
        onExpire();
      }
    }, 1000);
    return () => clearInterval(id);
  }, [expiraEm, onExpire]);

  if (tempo.expirado) return null;

  const { minutos, segundos } = tempo;
  const urgente = minutos < 2;
  const display = `${String(minutos).padStart(2, "0")}:${String(segundos).padStart(2, "0")}`;

  if (variant === "expira-em") {
    return (
      <div className="inline-flex items-center gap-2 text-[#274BB5] bg-blue-50 border border-blue-100 rounded-full px-5 py-2 text-sm font-bold shadow-sm">
        <Clock className="w-4 h-4" />
        Expira em {display}
      </div>
    );
  }

  return (
    <div
      className={`flex items-center gap-2 text-xs font-black px-4 py-2 rounded-full uppercase tracking-widest shadow-sm border transition-colors ${
        urgente ? "bg-red-50 text-red-600 border-red-100 animate-pulse" : "bg-blue-50 text-[#274BB5] border-blue-100"
      }`}
    >
      <Clock className="w-4 h-4" />
      <span className="tabular-nums">{display}</span>
    </div>
  );
}
