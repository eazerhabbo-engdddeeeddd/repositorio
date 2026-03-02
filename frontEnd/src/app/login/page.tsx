"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import LoginForm from "@/components/auth/LoginForm";
import { API_BASE } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { AlertCircle } from "lucide-react";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setUser } = useAuth();
  const [loginError, setLoginError] = useState<string | null>(null);

  const handleLogin = async (data: { email: string; senha: string }) => {
    setLoginError(null);
    try {
      const response = await fetch(`${API_BASE}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (!response.ok) {
        if (result.code === "USE_MAGIC_LINK") {
          setLoginError("Esta conta usa acesso por link. Verifique seu email ou redefina sua senha.");
        } else {
          setLoginError(result.error || "Email ou senha inválidos");
        }
        return;
      }

      setUser(result.usuario);

      const redirect = searchParams.get("redirect");
      if (redirect && redirect.startsWith("/")) {
        router.push(redirect);
      } else if (result.usuario.tipo === "ADMIN") {
        router.push("/admin");
      } else {
        router.push("/atleta");
      }
    } catch {
      setLoginError("Não foi possível conectar ao servidor. Verifique sua conexão.");
    }
  };

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] overflow-hidden">

      {/* ── Coluna esquerda — Formulário ───────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Banner mobile (visível apenas em telas < lg) */}
        <div className="lg:hidden relative h-24 flex-shrink-0 overflow-hidden">
          <Image
            src="https://images.unsplash.com/photo-1552674605-db6ffd4facb5?auto=format&fit=crop&w=800&q=70"
            alt=""
            fill
            className="object-cover object-center"
            priority
          />
          <div className="absolute inset-0 bg-gradient-to-b from-slate-900/80 via-slate-900/60 to-[#F8FAFC]" />
          <div className="absolute inset-0 flex items-center px-6">
            <Link href="/">
              <Image
                src="/CP_Horizontal.png"
                alt="Conta Passos"
                width={150}
                height={38}
                className="h-8 w-auto brightness-0 invert"
              />
            </Link>
          </div>
        </div>

        {/* Logo — desktop (fixa no topo, centralizada) */}
        <div className="hidden lg:flex justify-center pt-24 pb-0 px-6">
          <Link href="/" className="group">
            <Image
              src="/CP_Horizontal.png"
              alt="Conta Passos"
              width={280}
              height={72}
              className="h-16 w-auto transition-opacity duration-200 group-hover:opacity-80"
              style={{ filter: "brightness(0) saturate(100%) invert(18%) sepia(56%) saturate(2059%) hue-rotate(211deg) brightness(97%) contrast(92%)" }}
              priority
            />
          </Link>
        </div>

        {/* Conteúdo do formulário */}
        <div className="flex-1 flex items-center justify-center px-6 py-8 lg:py-12">
          <div className="w-full max-w-[420px]">

            {/* Header */}
            <div className="mb-8 text-center">
              <h1 className="text-[2rem] font-extrabold text-slate-900 leading-tight tracking-tight mb-2">
                Bem-vindo de volta
              </h1>
              <p className="text-slate-500 text-[15px] leading-relaxed">
                Entre na sua conta para continuar
              </p>
            </div>

            {/* Erro de login */}
            {loginError && (
              <div className="mb-6 p-3.5 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3">
                <AlertCircle className="w-4.5 h-4.5 text-red-500 flex-shrink-0 mt-0.5" />
                <span className="text-sm text-red-700 leading-snug">{loginError}</span>
              </div>
            )}

            {/* Formulário */}
            <LoginForm onSubmit={handleLogin} />

            {/* Divisor */}
            <div className="my-7 flex items-center gap-4">
              <div className="flex-1 h-px bg-slate-200" />
              <span className="text-xs text-slate-400 font-medium">ou</span>
              <div className="flex-1 h-px bg-slate-200" />
            </div>

            {/* CTA Cadastro */}
            <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 flex items-center justify-between gap-4">
              <p className="text-sm text-slate-600 leading-tight">
                Ainda não tem uma conta?
              </p>
              <Link
                href="/cadastro"
                className="flex-shrink-0 text-sm font-semibold text-[#ed7424] hover:text-[#de5a1a] transition-colors bg-[#ed7424]/8 hover:bg-[#ed7424]/12 px-3.5 py-1.5 rounded-lg"
              >
                Cadastre-se grátis
              </Link>
            </div>

          </div>
        </div>
      </div>

      {/* ── Coluna direita — Hero ───────────────────────────────────── */}
      <div className="hidden lg:flex lg:w-[46%] xl:w-[48%] relative overflow-hidden flex-shrink-0">

        {/* Imagem de fundo */}
        <Image
          src="https://images.unsplash.com/photo-1552674605-db6ffd4facb5?auto=format&fit=crop&w=1400&q=80"
          alt="Atletas correndo"
          fill
          className="object-cover object-center"
          priority
          sizes="46vw"
        />

        {/* Overlay gradiente */}
        <div className="absolute inset-0 bg-gradient-to-br from-[#0B1220]/96 via-[#0B1220]/88 to-[#ed7424]/55" />

        {/* Orbes decorativos */}
        <div className="absolute top-1/4 -right-16 w-72 h-72 bg-[#ed7424]/25 rounded-full blur-[90px] pointer-events-none" />
        <div className="absolute bottom-1/3 -left-16 w-72 h-72 bg-[#ed7424]/15 rounded-full blur-[90px] pointer-events-none" />

        {/* Conteúdo hero */}
        <div className="relative z-10 flex flex-col justify-center items-center px-12 xl:px-16 text-white w-full text-center">
          <div className="max-w-md w-full">

            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-sm border border-white/15 mb-8">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              <span className="text-xs font-medium text-white/80">Plataforma ativa</span>
            </div>

            {/* Headline */}
            <h2 className="text-4xl xl:text-[2.75rem] font-extrabold leading-[1.15] tracking-tight mb-5">
              Sua próxima
              <br />
              <span className="bg-gradient-to-r from-[#ed7424] to-[#f59e45] bg-clip-text text-transparent">
                conquista começa aqui
              </span>
            </h2>

            <p className="text-[15px] text-slate-300/90 leading-relaxed mb-10 max-w-sm">
              Inscreva-se nos melhores eventos de corrida de Brasília.
              Simples, rápido e seguro.
            </p>

            {/* Stats — glassmorphism */}
            <div className="flex gap-3">
              {[
                { value: "500+", label: "Atletas" },
                { value: "12",   label: "Eventos" },
                { value: "98%",  label: "Satisfação" },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="flex-1 backdrop-blur-sm bg-white/8 border border-white/12 rounded-2xl px-3 py-3.5 text-center"
                >
                  <div className="text-2xl font-extrabold text-white leading-none mb-1">
                    {stat.value}
                  </div>
                  <div className="text-xs text-slate-400 font-medium">{stat.label}</div>
                </div>
              ))}
            </div>

          </div>
        </div>
      </div>

    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F8FAFC]" />}>
      <LoginContent />
    </Suspense>
  );
}
