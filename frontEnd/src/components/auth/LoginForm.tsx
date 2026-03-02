"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Mail, Lock, Eye, EyeOff, AlertCircle } from "lucide-react";
import Link from "next/link";

const loginSchema = z.object({
  email: z
    .string()
    .min(1, "E-mail é obrigatório")
    .email("E-mail inválido"),
  senha: z
    .string()
    .min(1, "Senha é obrigatória")
    .min(6, "Senha deve ter pelo menos 6 caracteres"),
});

type LoginFormData = z.infer<typeof loginSchema>;

interface LoginFormProps {
  onSubmit?: (data: LoginFormData) => Promise<void>;
}

export default function LoginForm({ onSubmit }: LoginFormProps) {
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", senha: "" },
  });

  // Caps lock detection
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (typeof e.getModifierState === "function") {
        setCapsLock(e.getModifierState("CapsLock"));
      }
    };
    window.addEventListener("keydown", handler);
    window.addEventListener("keyup", handler);
    return () => {
      window.removeEventListener("keydown", handler);
      window.removeEventListener("keyup", handler);
    };
  }, []);

  const handleFormSubmit = async (data: LoginFormData) => {
    if (onSubmit) await onSubmit(data);
  };

  const inputBase = "flex items-center gap-3 h-12 px-4 bg-white border rounded-xl transition-all duration-200";
  const inputNormal = `${inputBase} border-slate-200 hover:border-slate-300 focus-within:ring-2 focus-within:ring-[#ed7424]/20 focus-within:border-[#ed7424]`;
  const inputError  = `${inputBase} border-red-300 bg-red-50/30 focus-within:ring-2 focus-within:ring-red-400/20 focus-within:border-red-400`;

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="w-full">

      {/* ── E-mail ───────────────────────────────────────────────── */}
      <div className="mb-5">
        <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-2">
          E-mail
        </label>
        <div className={errors.email ? inputError : inputNormal}>
          <Mail className={`h-4 w-4 flex-shrink-0 ${errors.email ? "text-red-400" : "text-slate-400"}`} />
          <input
            id="email"
            type="email"
            placeholder="seu@email.com"
            autoComplete="email"
            {...register("email")}
            className="flex-1 h-full bg-transparent border-none outline-none text-slate-900 placeholder:text-slate-400 text-sm"
          />
        </div>
        {errors.email && (
          <p className="mt-1.5 text-xs text-red-600 flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
            {errors.email.message}
          </p>
        )}
      </div>

      {/* ── Senha ────────────────────────────────────────────────── */}
      <div className="mb-1">
        <div className="flex items-center justify-between mb-2">
          <label htmlFor="senha" className="block text-sm font-medium text-slate-700">
            Senha
          </label>
          <Link
            href="/forgot-password"
            className="text-xs font-medium text-[#ed7424] hover:text-[#de5a1a] transition-colors"
          >
            Esqueci minha senha
          </Link>
        </div>
        <div className={errors.senha ? inputError : inputNormal}>
          <Lock className={`h-4 w-4 flex-shrink-0 ${errors.senha ? "text-red-400" : "text-slate-400"}`} />
          <input
            id="senha"
            type={showPassword ? "text" : "password"}
            placeholder="••••••••"
            autoComplete="current-password"
            {...register("senha")}
            className="flex-1 h-full bg-transparent border-none outline-none text-slate-900 placeholder:text-slate-400 text-sm"
          />
          <button
            type="button"
            onClick={() => setShowPassword(v => !v)}
            className="flex-shrink-0 text-slate-400 hover:text-slate-600 transition-colors p-0.5 rounded"
            aria-label={showPassword ? "Esconder senha" : "Mostrar senha"}
          >
            {showPassword
              ? <EyeOff className="h-4 w-4" />
              : <Eye className="h-4 w-4" />
            }
          </button>
        </div>
        {errors.senha && (
          <p className="mt-1.5 text-xs text-red-600 flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
            {errors.senha.message}
          </p>
        )}
        {capsLock && !errors.senha && (
          <p className="mt-1.5 text-xs text-amber-600 flex items-center gap-1">
            ⚠ Caps Lock ativado
          </p>
        )}
      </div>

      {/* ── Submit ───────────────────────────────────────────────── */}
      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full mt-7 h-12 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold text-sm rounded-xl shadow-lg shadow-orange-500/20 hover:shadow-orange-500/35 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0 flex items-center justify-center gap-2"
      >
        {isSubmitting ? (
          <>
            <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
            </svg>
            Entrando...
          </>
        ) : (
          "Entrar"
        )}
      </button>
    </form>
  );
}
