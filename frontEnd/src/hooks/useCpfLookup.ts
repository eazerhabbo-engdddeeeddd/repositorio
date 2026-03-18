"use client";

import { useRef, useState } from "react";
import { apiFetch } from "@/lib/api";

export interface CpfLookupResult {
  nome: string | null;
  dataNascimento: string | null;
  sexo: string | null;
}

export type CpfStatus = "idle" | "buscando" | "encontrado" | "nao_encontrado";

export function useCpfLookup() {
  const [cpfStatus, setCpfStatus] = useState<CpfStatus>("idle");
  // Evita disparar consulta duplicada para o mesmo CPF
  const lastCpf = useRef<string>("");

  async function buscarPorCpf(cpf: string): Promise<CpfLookupResult | null> {
    const digits = cpf.replace(/\D/g, "");
    if (digits.length !== 11) return null;

    // Mesmo CPF digitado novamente — não refaz a chamada
    if (digits === lastCpf.current) return null;
    lastCpf.current = digits;

    setCpfStatus("buscando");
    try {
      const res = await apiFetch("/enriquecimento/cpf", {
        method: "POST",
        body: JSON.stringify({ cpf: digits }),
      });

      // 503 = token ainda não configurado → fica silencioso (idle)
      if (res.status === 503) {
        setCpfStatus("idle");
        return null;
      }

      if (!res.ok) {
        setCpfStatus("idle");
        return null;
      }

      const data: CpfLookupResult = await res.json();

      if (!data.nome && !data.dataNascimento && !data.sexo) {
        setCpfStatus("nao_encontrado");
        return null;
      }

      setCpfStatus("encontrado");
      return data;
    } catch {
      setCpfStatus("idle");
      return null;
    }
  }

  function resetCpfStatus() {
    setCpfStatus("idle");
    lastCpf.current = "";
  }

  return { buscarPorCpf, cpfStatus, resetCpfStatus };
}
