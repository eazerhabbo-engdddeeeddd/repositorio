"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import LoginForm from "@/components/auth/LoginForm";

export default function LoginPage() {
  const router = useRouter();

  // Função de submit do formulário
  const handleLogin = async (data: { email: string; senha: string }) => {
    try {
      const response = await fetch("http://localhost:4000/api/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Email ou senha inválidos");
      }

      localStorage.setItem("token", result.token);
      localStorage.setItem("user", JSON.stringify(result.usuario));

      if (result.usuario.tipo === "ADMIN") {
        router.push("/admin");
      } else {
        router.push("/atleta");
      }
    } catch (err) {
      console.error("Erro no login:", err);
      throw err;
    }
  };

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

          {/* Header */}
          <div className="mb-10">
            <h1
              className="text-3xl font-extrabold text-slate-900 mb-3"
              style={{ fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', sans-serif" }}
            >
              Bem-vindo de volta
            </h1>
            <p className="text-slate-500">
              Entre na sua conta para continuar
            </p>
          </div>

          {/* Formulário de Login */}
          <LoginForm onSubmit={handleLogin} />

          {/* Divider */}
          <div className="my-8 flex items-center gap-4">
            <div className="flex-1 h-px bg-slate-200"></div>
            <span className="text-sm text-slate-400">ou</span>
            <div className="flex-1 h-px bg-slate-200"></div>
          </div>

          {/* Sign up link */}
          <p className="text-center text-slate-600">
            Não tem uma conta?{" "}
            <Link
              href="/cadastro"
              className="font-semibold text-[#ed7424] hover:text-[#de5a1a] transition-colors"
            >
              Cadastre-se gratuitamente
            </Link>
          </p>
        </div>
      </div>

      {/* Right side - Visual */}
      <div className="hidden lg:flex lg:w-[45%] relative overflow-hidden">
        {/* Background image */}
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: `url('https://images.unsplash.com/photo-1552674605-db6ffd4facb5?ixlib=rb-4.0.3&auto=format&fit=crop&w=2070&q=80')`,
          }}
        />

        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-br from-slate-900/95 via-slate-900/90 to-[#ed7424]/70" />

        {/* Decorative elements */}
        <div className="absolute top-1/4 -right-20 w-80 h-80 bg-[#ed7424]/30 rounded-full blur-[100px]" />
        <div className="absolute bottom-1/4 -left-20 w-80 h-80 bg-[#ed7424]/20 rounded-full blur-[100px]" />

        {/* Content */}
        <div className="relative z-10 flex flex-col justify-center px-16 text-white">
          <div className="max-w-lg">
            <h2
              className="text-4xl xl:text-5xl font-extrabold leading-tight mb-6"
              style={{ fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', sans-serif" }}
            >
              Sua próxima
              <br />
              <span className="text-gradient-light">conquista começa aqui</span>
            </h2>
            <p className="text-lg text-slate-300 leading-relaxed mb-12">
              Inscreva-se nos melhores eventos de corrida de Brasília.
              Simples, rápido e seguro.
            </p>

            {/* Stats */}
            <div className="flex gap-10">
              {[
                { value: "500+", label: "Atletas" },
                { value: "12", label: "Eventos" },
                { value: "98%", label: "Satisfação" },
              ].map((stat, index) => (
                <div key={index}>
                  <div
                    className="text-4xl font-extrabold text-white mb-1"
                    style={{ fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', sans-serif" }}
                  >
                    {stat.value}
                  </div>
                  <div className="text-sm text-slate-400">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
