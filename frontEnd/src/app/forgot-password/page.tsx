"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { API_BASE } from "@/lib/api";

type Estado = "idle" | "loading" | "sent";

function ForgotPasswordForm() {
  const searchParams = useSearchParams();
  const [email, setEmail] = useState(searchParams.get("email") ?? "");
  const [estado, setEstado] = useState<Estado>("idle");
  const [erro, setErro] = useState<string | null>(null);
  const isAtivacao = searchParams.get("ativacao") === "1";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro(null);
    setEstado("loading");

    try {
      await fetch(`${API_BASE}/auth/esqueci-senha`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
    } catch {
      // Ignora erros de rede — resposta genérica de qualquer forma
    }

    // Sempre mostra mensagem genérica (não revela se email existe)
    setEstado("sent");
  };

  return estado === "sent" ? (
    /* ── Estado: email enviado ── */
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
        Verifique seu e-mail
      </h1>
      <p className="text-slate-500 mb-8 leading-relaxed">
        Se existir uma conta para este e-mail, enviaremos as instruções
        de recuperação. O link expira em <strong>30 minutos</strong>.
      </p>
      <p className="text-sm text-slate-400 mb-6">
        Não recebeu? Verifique a caixa de spam ou tente novamente.
      </p>
      <div className="flex flex-col gap-3">
        <button
          onClick={() => { setEstado("idle"); setErro(null); }}
          className="w-full py-3 px-4 rounded-xl border border-slate-200 text-slate-700 font-semibold hover:bg-slate-100 transition-colors"
        >
          Tentar com outro e-mail
        </button>
        <Link
          href="/login"
          className="w-full py-3 px-4 rounded-xl text-center text-[#ed7424] font-semibold hover:underline transition-colors"
        >
          Voltar ao login
        </Link>
      </div>
    </div>
  ) : (
    /* ── Estado: formulário ── */
    <>
      <div className="mb-10">
        <h1
          className="text-3xl font-extrabold text-slate-900 mb-3"
          style={{ fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', sans-serif" }}
        >
          {isAtivacao ? "Ativar minha conta" : "Recuperar senha"}
        </h1>
        <p className="text-slate-500">
          {isAtivacao
            ? "Enviaremos um link para você definir sua senha e acessar suas inscrições."
            : "Informe o e-mail cadastrado e enviaremos o link para criar uma nova senha."}
        </p>
      </div>

      {isAtivacao && (
        <div className="mb-6 p-4 bg-blue-50 border border-blue-100 rounded-2xl flex items-start gap-3">
          <svg className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span className="text-sm text-blue-700">Você já tem inscrições vinculadas a esse e-mail. Defina sua senha para acessar tudo de uma vez.</span>
        </div>
      )}

      {erro && (
        <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-2xl flex items-start gap-3">
          <svg className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <span className="text-sm text-red-700">{erro}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label htmlFor="email" className="block text-sm font-semibold text-slate-700 mb-2">
            E-mail
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="seu@email.com"
            className="w-full px-4 py-3.5 rounded-xl border border-slate-200 bg-white text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424] transition-all"
          />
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
              Enviando...
            </span>
          ) : (
            "Enviar instruções"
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

export default function ForgotPasswordPage() {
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
            <ForgotPasswordForm />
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
              Esqueceu a senha?
              <br />
              <span className="text-gradient-light">A gente te ajuda</span>
            </h2>
            <p className="text-lg text-slate-300 leading-relaxed">
              Recupere o acesso à sua conta em poucos minutos e volte a se
              inscrever nos melhores eventos de corrida.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
