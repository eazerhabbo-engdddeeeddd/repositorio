"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { API_BASE } from "@/lib/api";

type Estado = "idle" | "loading" | "success" | "error";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";

  const [novaSenha, setNovaSenha] = useState("");
  const [confirmarSenha, setConfirmarSenha] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [estado, setEstado] = useState<Estado>("idle");
  const [erroCliente, setErroCliente] = useState<string | null>(null);
  const [erroServidor, setErroServidor] = useState<string | null>(null);

  // Token ausente na URL
  if (!token) {
    return (
      <div className="text-center">
        <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-red-100 flex items-center justify-center">
          <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <h1 className="text-2xl font-extrabold text-slate-900 mb-3">Link inválido</h1>
        <p className="text-slate-500 mb-8">
          Este link de recuperação é inválido ou já foi utilizado. Solicite um
          novo link na página de recuperação de senha.
        </p>
        <Link
          href="/forgot-password"
          className="inline-block py-3 px-6 bg-[#ed7424] text-white font-bold rounded-xl hover:bg-[#de5a1a] transition-colors"
        >
          Solicitar novo link
        </Link>
      </div>
    );
  }

  const validarSenha = (): string | null => {
    if (novaSenha.length < 10) return "A senha deve ter pelo menos 10 caracteres";
    if (!/[a-zA-Z]/.test(novaSenha)) return "A senha deve conter pelo menos uma letra";
    if (!/[0-9]/.test(novaSenha)) return "A senha deve conter pelo menos um número";
    if (novaSenha !== confirmarSenha) return "As senhas não coincidem";
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErroCliente(null);
    setErroServidor(null);

    const erroValidacao = validarSenha();
    if (erroValidacao) {
      setErroCliente(erroValidacao);
      return;
    }

    setEstado("loading");

    try {
      const response = await fetch(`${API_BASE}/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ token, novaSenha }),
      });

      if (response.ok) {
        const data = await response.json().catch(() => ({}));
        setEstado("success");
        // Auto-login: backend já emitiu cookies, redireciona para o perfil
        setTimeout(() => router.push(data.autoLogin ? "/atleta/perfil" : "/login"), 2500);
      } else {
        const data = await response.json().catch(() => ({}));
        setErroServidor(data.error ?? "Token inválido ou expirado");
        setEstado("error");
      }
    } catch {
      setErroServidor("Não foi possível conectar ao servidor. Verifique sua conexão.");
      setEstado("error");
    }
  };

  if (estado === "success") {
    return (
      <div className="text-center">
        <div className="w-16 h-16 mx-auto mb-6 rounded-full bg-green-100 flex items-center justify-center">
          <svg className="w-8 h-8 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h1
          className="text-2xl font-extrabold text-slate-900 mb-3"
          style={{ fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', sans-serif" }}
        >
          Senha atualizada!
        </h1>
        <p className="text-slate-500 mb-6">
          Sua senha foi definida com sucesso. Você será redirecionado para seu perfil em instantes...
        </p>
        <Link
          href="/atleta/perfil"
          className="inline-block py-3 px-6 bg-[#ed7424] text-white font-bold rounded-xl hover:bg-[#de5a1a] transition-colors"
        >
          Ir para meu perfil agora
        </Link>
      </div>
    );
  }

  // Força de senha visual
  const forca = (() => {
    if (!novaSenha) return 0;
    let pts = 0;
    if (novaSenha.length >= 10) pts++;
    if (/[a-zA-Z]/.test(novaSenha)) pts++;
    if (/[0-9]/.test(novaSenha)) pts++;
    if (/[^a-zA-Z0-9]/.test(novaSenha)) pts++;
    return pts;
  })();

  const forcaCor = ["bg-slate-200", "bg-red-400", "bg-yellow-400", "bg-blue-400", "bg-green-500"][forca];
  const forcaLabel = ["", "Fraca", "Razoável", "Boa", "Forte"][forca];

  return (
    <>
      <div className="mb-10">
        <h1
          className="text-3xl font-extrabold text-slate-900 mb-3"
          style={{ fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', sans-serif" }}
        >
          Nova senha
        </h1>
        <p className="text-slate-500">
          Crie uma senha segura para a sua conta.
        </p>
      </div>

      {(erroCliente || erroServidor) && (
        <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-2xl flex items-start gap-3">
          <svg className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span className="text-sm text-red-700">{erroCliente ?? erroServidor}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Nova senha */}
        <div>
          <label htmlFor="novaSenha" className="block text-sm font-semibold text-slate-700 mb-2">
            Nova senha
          </label>
          <div className="relative">
            <input
              id="novaSenha"
              type={mostrarSenha ? "text" : "password"}
              autoComplete="new-password"
              required
              value={novaSenha}
              onChange={(e) => { setNovaSenha(e.target.value); setErroCliente(null); }}
              placeholder="Mínimo 10 caracteres"
              className="w-full px-4 py-3.5 pr-12 rounded-xl border border-slate-200 bg-white text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424] transition-all"
            />
            <button
              type="button"
              onClick={() => setMostrarSenha((v) => !v)}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              aria-label={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
            >
              {mostrarSenha ? (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                </svg>
              ) : (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
              )}
            </button>
          </div>

          {/* Indicador de força */}
          {novaSenha && (
            <div className="mt-2">
              <div className="flex gap-1 mb-1">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className={`h-1 flex-1 rounded-full transition-all ${forca >= n ? forcaCor : "bg-slate-200"}`}
                  />
                ))}
              </div>
              {forcaLabel && (
                <p className="text-xs text-slate-500">Força: <span className="font-semibold">{forcaLabel}</span></p>
              )}
            </div>
          )}

          <ul className="mt-2 space-y-1">
            {[
              { ok: novaSenha.length >= 10, label: "Mínimo 10 caracteres" },
              { ok: /[a-zA-Z]/.test(novaSenha), label: "Pelo menos uma letra" },
              { ok: /[0-9]/.test(novaSenha), label: "Pelo menos um número" },
            ].map((req) => (
              <li key={req.label} className={`flex items-center gap-2 text-xs ${req.ok ? "text-green-600" : "text-slate-400"}`}>
                <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  {req.ok ? (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  )}
                </svg>
                {req.label}
              </li>
            ))}
          </ul>
        </div>

        {/* Confirmar senha */}
        <div>
          <label htmlFor="confirmarSenha" className="block text-sm font-semibold text-slate-700 mb-2">
            Confirmar nova senha
          </label>
          <input
            id="confirmarSenha"
            type={mostrarSenha ? "text" : "password"}
            autoComplete="new-password"
            required
            value={confirmarSenha}
            onChange={(e) => { setConfirmarSenha(e.target.value); setErroCliente(null); }}
            placeholder="Repita a senha"
            className={`w-full px-4 py-3.5 rounded-xl border bg-white text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 transition-all ${
              confirmarSenha && confirmarSenha !== novaSenha
                ? "border-red-300 focus:ring-red-300/30 focus:border-red-400"
                : "border-slate-200 focus:ring-[#ed7424]/30 focus:border-[#ed7424]"
            }`}
          />
          {confirmarSenha && confirmarSenha !== novaSenha && (
            <p className="mt-1 text-xs text-red-500">As senhas não coincidem</p>
          )}
        </div>

        <button
          type="submit"
          disabled={estado === "loading"}
          className="w-full py-3.5 px-4 bg-[#ed7424] text-white font-bold rounded-xl hover:bg-[#de5a1a] focus:outline-none focus:ring-2 focus:ring-[#ed7424]/50 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {estado === "loading" ? (
            <span className="flex items-center justify-center gap-2">
              <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
              </svg>
              Salvando...
            </span>
          ) : (
            "Definir nova senha"
          )}
        </button>
      </form>

      <div className="mt-8 text-center">
        <Link
          href="/login"
          className="text-sm text-slate-500 hover:text-slate-700 transition-colors"
        >
          ← Voltar ao login
        </Link>
      </div>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen flex bg-slate-50 overflow-hidden">
      {/* Left side - Form */}
      <div className="flex-1 flex items-center justify-center px-6 py-12 min-w-0">
        <div className="w-full max-w-[480px]">
          {/* Logo */}
          <Link href="/" className="inline-block mb-12">
            <Image
              src="/CP_Horizontal.png"
              alt="Conta Passos"
              width={180}
              height={45}
              className="h-10 w-auto"
            />
          </Link>

          <Suspense fallback={<div className="text-slate-400 text-sm">Carregando...</div>}>
            <ResetPasswordForm />
          </Suspense>
        </div>
      </div>

      {/* Right side - Visual */}
      <div className="hidden lg:flex lg:w-[45%] relative overflow-hidden">
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: `url('https://images.unsplash.com/photo-1552674605-db6ffd4facb5?ixlib=rb-4.0.3&auto=format&fit=crop&w=2070&q=80')`,
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-br from-slate-900/95 via-slate-900/90 to-[#ed7424]/70" />
        <div className="absolute top-1/4 -right-20 w-80 h-80 bg-[#ed7424]/30 rounded-full blur-[100px]" />
        <div className="absolute bottom-1/4 -left-20 w-80 h-80 bg-[#ed7424]/20 rounded-full blur-[100px]" />

        <div className="relative z-10 flex flex-col justify-center px-16 text-white">
          <div className="max-w-lg">
            <h2
              className="text-4xl xl:text-5xl font-extrabold leading-tight mb-6"
              style={{ fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', sans-serif" }}
            >
              Quase lá!
              <br />
              <span className="text-gradient-light">Crie uma senha segura</span>
            </h2>
            <p className="text-lg text-slate-300 leading-relaxed">
              Use pelo menos 10 caracteres combinando letras e números para
              proteger melhor a sua conta.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
