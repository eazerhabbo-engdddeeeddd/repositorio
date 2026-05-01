"use client";

import Image from "next/image";
import Link from "next/link";
import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import LoginForm from "@/components/auth/LoginForm";
import { API_BASE } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { AlertCircle, ArrowLeft, ShieldCheck, Zap, Trophy, CheckCircle } from "lucide-react";

const erroMsgs: Record<string, string> = {
  google_cancelado: "Login com Google cancelado.",
  state_invalido: "Link de autenticação inválido ou expirado. Tente novamente.",
  google_falhou: "Não foi possível autenticar com o Google. Tente novamente.",
  email_nao_verificado: "Seu email Google não está verificado.",
  conta_bloqueada: "Sua conta está bloqueada. Entre em contato com o suporte.",
  interno: "Erro interno. Tente novamente em instantes.",
};

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setUser, user, loading } = useAuth();
  const [loginError, setLoginError] = useState<string | null>(null);

  const redirect = searchParams.get("redirect");
  const erroParam = searchParams.get("erro");
  const erroGoogle = erroParam ? (erroMsgs[erroParam] ?? "Erro ao autenticar com Google.") : null;

  // Se já está logado e chegou aqui com redirect, avisa e redireciona
  useEffect(() => {
    if (loading || !user) return;
    if (redirect && redirect.startsWith("/")) {
      // Pequeno delay para mostrar a mensagem "Você já está logado"
      const t = setTimeout(() => router.push(redirect), 2000);
      return () => clearTimeout(t);
    } else {
      router.push(user.tipo === "DEV" ? "/dev/overview" : user.tipo === "ADMIN" ? "/admin" : "/atleta");
    }
  }, [user, loading, redirect, router]);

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
      } else if (result.usuario.tipo === "DEV") {
        router.push("/dev/overview");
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
    <div className="min-h-screen flex bg-slate-50 overflow-x-hidden font-sans">

      {/* ── Coluna Esquerda — Formulário ───────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0 relative">

        {/* Elementos de Background Sutis (Topografia / Grid) */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden flex items-center justify-center opacity-[0.03]">
          <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="currentColor" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#grid)" />
          </svg>
        </div>

        {/* Mobile Header c/ Imagem de Fundo Blurzada */}
        <div className="lg:hidden relative h-36 flex-shrink-0 overflow-hidden">
          <Image
            src="https://images.unsplash.com/photo-1552674605-db6ffd4facb5?auto=format&fit=crop&w=800&q=70"
            alt="ContaPassos Login"
            fill
            className="object-cover object-top opacity-50"
            priority
          />
          <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" />
          <div className="absolute inset-0 flex items-center justify-center px-6 mt-4">
            <Link href="/" className="hover:opacity-80 transition-opacity">
              <Image src="/CP_Horizontal.png" alt="Conta Passos" width={180} height={46} className="h-10 w-auto brightness-0 invert" />
            </Link>
          </div>
        </div>

        {/* Desktop Header */}
        <div className="hidden lg:flex items-center justify-between pt-12 px-10 relative z-10 max-w-2xl mx-auto w-full">
          <Link href="/" className="group flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-slate-800 transition-colors">
            <ArrowLeft className="w-4 h-4 transition-transform group-hover:-translate-x-1" />
            Voltar ao início
          </Link>
          <Link href="/" className="group">
            <Image
              src="/CP_Horizontal.png"
              alt="Conta Passos"
              width={200}
              height={50}
              className="h-9 w-auto opacity-90 transition-opacity duration-200 group-hover:opacity-100"
              style={{ filter: "brightness(0) saturate(100%) invert(18%) sepia(56%) saturate(2059%) hue-rotate(211deg) brightness(97%) contrast(92%)" }}
              priority
            />
          </Link>
        </div>

        {/* Área Central / Card Login */}
        <div className="flex-1 flex flex-col justify-start lg:justify-center px-4 sm:px-6 py-6 lg:py-12 relative z-10 w-full max-w-lg mx-auto">

          <div className="bg-white p-5 sm:p-10 rounded-[2rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 relative">

            {/* Header Form */}
            <div className="mb-8">
              <h1 className="text-3xl font-black text-slate-900 tracking-tight mb-2">
                Acesse sua conta
              </h1>
              <p className="text-slate-500 text-sm md:text-base leading-relaxed">
                Bem-vindo de volta! Insira seus dados para continuar sua jornada.
              </p>
            </div>

            {/* Já logado */}
            {user && (
              <div className="mb-6 p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-3 animate-in fade-in slide-in-from-top-2">
                <CheckCircle className="w-5 h-5 text-emerald-500 flex-shrink-0 mt-0.5" />
                <span className="text-sm text-emerald-700 leading-snug">
                  Você já está logado como <strong>{user.nome}</strong>. Redirecionando...
                </span>
              </div>
            )}

            {/* Error State — Google OAuth */}
            {erroGoogle && (
              <div className="mb-6 p-4 bg-red-50/80 border border-red-200/60 rounded-xl flex items-start gap-3 animate-in fade-in slide-in-from-top-2">
                <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                <span className="text-sm text-red-700 leading-snug">{erroGoogle}</span>
              </div>
            )}

            {/* Error State — Email/Senha */}
            {loginError && (
              <div className="mb-6 p-4 bg-red-50/80 border border-red-200/60 rounded-xl flex items-start gap-3 animate-in fade-in slide-in-from-top-2">
                <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                <span className="text-sm text-red-700 leading-snug">{loginError}</span>
              </div>
            )}

            {/* Google OAuth button */}
            <a
              href={`${API_BASE}/auth/google?mode=login${redirect ? `&redirect=${encodeURIComponent(redirect)}` : ''}`}
              className="flex items-center justify-center gap-3 w-full border border-slate-200 rounded-xl py-3 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors mb-2"
            >
              <svg width="18" height="18" viewBox="0 0 18 18">
                <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z"/>
                <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"/>
                <path fill="#FBBC05" d="M3.964 10.707A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.707V4.961H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.039l3.007-2.332z"/>
                <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.961L3.964 6.293C4.672 4.166 6.656 3.58 9 3.58z"/>
              </svg>
              Continuar com Google
            </a>

            <div className="flex items-center gap-3 my-4">
              <div className="flex-1 h-px bg-slate-200" />
              <span className="text-xs text-slate-400 font-medium">ou</span>
              <div className="flex-1 h-px bg-slate-200" />
            </div>

            {/* Formulário */}
            <LoginForm onSubmit={handleLogin} />

            <div className="mt-8 pt-8 border-t border-slate-100">
              <div className="flex flex-col items-center justify-center text-center gap-3 text-sm text-slate-500">
                <p>Ainda não faz parte? <Link href="/cadastro" className="font-bold text-[#ed7424] hover:text-[#de5a1a] transition-colors">Cadastre-se grátis</Link></p>
              </div>
            </div>

          </div>

          {/* Trust Cues */}
          <div className="flex items-center justify-center gap-6 mt-8 text-xs font-medium text-slate-400">
            <span className="flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-emerald-500" /> Acesso Seguro</span>
            <span className="flex items-center gap-1.5"><Zap className="w-4 h-4 text-[#ed7424]" /> Checkout Rápido</span>
          </div>
        </div>

      </div>

      {/* ── Coluna Direita — Hero Painel ───────────────────────────── */}
      <div className="hidden lg:flex lg:w-[45%] xl:w-[50%] relative overflow-hidden bg-slate-900">

        {/* Background Image Original c/ Zoom Effect */}
        <Image
          src="https://images.unsplash.com/photo-1552674605-db6ffd4facb5?auto=format&fit=crop&w=1400&q=80"
          alt="Atletas correndo juntos"
          fill
          className="object-cover object-center scale-105"
          priority
          sizes="50vw"
        />

        {/* Overlay Elegante Multi-camada */}
        <div className="absolute inset-0 bg-[#0A0F1E]/80 mix-blend-multiply" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0A0F1E] via-[#0A0F1E]/60 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-tr from-[#ed7424]/20 to-transparent opacity-80" />

        {/* Conteúdo Overlay */}
        <div className="relative z-10 w-full h-full flex flex-col items-center justify-center p-12 xl:p-20">

          {/* Glass Card de Valor */}
          <div className="backdrop-blur-md bg-white/10 border border-white/20 p-8 rounded-3xl w-full max-w-xl shadow-2xl">

            <h2 className="text-3xl xl:text-4xl font-extrabold text-white leading-tight mb-4">
              Sua próxima conquista começa aqui.
            </h2>

            <p className="text-slate-300 text-lg leading-relaxed mb-8">
              Simples, rápido e seguro. Tenha acesso antecipado a eventos, histórico de performance e gerencie suas inscrições sem fricção.
            </p>

            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                  <Trophy className="w-4 h-4 text-[#ed7424]" />
                </div>
                <span className="text-sm font-medium text-slate-100">Centenas de eventos exclusivos no Centro-Oeste</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4 text-[#ed7424]" />
                </div>
                <span className="text-sm font-medium text-slate-100">Transações e dados 100% criptografados</span>
              </div>
            </div>
          </div>

        </div>

      </div>

    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-slate-50" />}>
      <LoginContent />
    </Suspense>
  );
}
