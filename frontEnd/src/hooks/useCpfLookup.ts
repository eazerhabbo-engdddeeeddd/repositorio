"use client";

import { useRef, useState } from "react";
import { z } from "zod";
import { apiFetch } from "@/lib/api";

const cpfLookupSchema = z.object({
  nome: z.string().nullable(),
  dataNascimento: z.string().nullable(),
  sexo: z.enum(["M", "F"]).nullable(),
});

export type CpfLookupResult = z.infer<typeof cpfLookupSchema>;

export type CpfStatus = "idle" | "buscando" | "encontrado" | "nao_encontrado";

interface UseCpfLookupOptions {
  /**
   * "auth"   — usa /enriquecimento/cpf     (requer cookie de sessão)
   * "public" — usa /enriquecimento/cpf-publico (sem auth, rate-limited por IP)
   * Default: "auth"
   */
  modo?: "auth" | "public";
}

export function useCpfLookup(options?: UseCpfLookupOptions) {
  const modo = options?.modo ?? "auth";
  const endpoint = modo === "public"
    ? "/enriquecimento/cpf-publico"
    : "/enriquecimento/cpf";

  const [cpfStatus, setCpfStatus] = useState<CpfStatus>("idle");

  // Guarda o último CPF consultado para evitar chamadas duplicadas
  const lastCpf = useRef<string>("");

  /**
   * Busca dados pelo CPF via API Brasil CPF Lite.
   * Retorna null se: CPF inválido, serviço não configurado, CPF não encontrado ou erro.
   * O estado `cpfStatus` reflete o andamento da busca para feedback visual.
   */
  async function buscarPorCpf(
    cpf: string,
    opts?: { force?: boolean },
  ): Promise<CpfLookupResult | null> {
    const digits = cpf.replace(/\D/g, "");
    if (digits.length !== 11) return null;

    // Mesmo CPF já consultado — não refaz a chamada (a menos que force=true)
    if (!opts?.force && digits === lastCpf.current) return null;
    lastCpf.current = digits;

    setCpfStatus("buscando");

    try {
      const res = await apiFetch(endpoint, {
        method: "POST",
        body: JSON.stringify({ cpf: digits }),
      });

      // 503 = credenciais não configuradas no servidor → silencioso
      if (res.status === 503) {
        setCpfStatus("idle");
        return null;
      }

      // 429 = rate limit (rota pública) → mostrar mensagem de espera
      if (res.status === 429) {
        setCpfStatus("nao_encontrado");
        return null;
      }

      if (!res.ok) {
        setCpfStatus("idle");
        return null;
      }

      const raw = await res.json();
      const parsed = cpfLookupSchema.safeParse(raw);
      if (!parsed.success) {
        setCpfStatus("nao_encontrado");
        return null;
      }
      const data = parsed.data;

      if (!data.nome && !data.dataNascimento) {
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
