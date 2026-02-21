"use client";

import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { Suspense } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { API_BASE } from "@/lib/api";

function MagicLinkContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { refetch } = useAuth();
  const [estado, setEstado] = useState<"loading" | "erro" | "sucesso">("loading");
  const [erro, setErro] = useState("");

  useEffect(() => {
    const token = searchParams.get("token");
    const redirect = searchParams.get("redirect") || "/atleta/inscricoes";

    if (!token) {
      setErro("Link inválido. Solicite um novo link de acesso.");
      setEstado("erro");
      return;
    }

    async function consumir() {
      try {
        const res = await fetch(`${API_BASE}/auth/magic-link/consume`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ token }),
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          if (data?.code === "TOKEN_INVALIDO") {
            setErro("Este link é inválido ou já expirou. Solicite um novo link de acesso.");
          } else {
            setErro("Não foi possível autenticar. Tente novamente.");
          }
          setEstado("erro");
          return;
        }

        const data = await res.json();

        // Sincronizar AuthContext com o novo cookie
        await refetch();

        setEstado("sucesso");

        // Redirecionar para destino original
        const destino = data.redirect || redirect;
        router.push(destino);
      } catch {
        setErro("Erro de conexão. Verifique sua internet e tente novamente.");
        setEstado("erro");
      }
    }

    consumir();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 max-w-md w-full text-center">
        {estado === "loading" && (
          <>
            <div className="w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-gray-600 font-medium">Autenticando...</p>
            <p className="text-gray-400 text-sm mt-1">Aguarde um momento</p>
          </>
        )}

        {estado === "sucesso" && (
          <>
            <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <p className="text-gray-800 font-semibold">Acesso confirmado!</p>
            <p className="text-gray-400 text-sm mt-1">Redirecionando...</p>
          </>
        )}

        {estado === "erro" && (
          <>
            <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
            <p className="text-gray-800 font-semibold">Link inválido ou expirado</p>
            <p className="text-gray-500 text-sm mt-2">{erro}</p>
            <a
              href="/login"
              className="mt-6 inline-block px-6 py-2 bg-orange-500 text-white rounded-lg text-sm font-medium hover:bg-orange-600 transition-colors"
            >
              Ir para o login
            </a>
          </>
        )}
      </div>
    </div>
  );
}

export default function MagicPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-50 flex items-center justify-center">
          <div className="w-10 h-10 border-4 border-orange-500 border-t-transparent rounded-full animate-spin" />
        </div>
      }
    >
      <MagicLinkContent />
    </Suspense>
  );
}
