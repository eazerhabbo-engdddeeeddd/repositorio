"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Mail, Lock, Eye, EyeOff } from "lucide-react";
import Link from "next/link";

// Schema de validação com Zod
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

// Tipos TypeScript derivados do schema
type LoginFormData = z.infer<typeof loginSchema>;

// Props do componente
interface LoginFormProps {
  onSubmit?: (data: LoginFormData) => Promise<void>;
}

export default function LoginForm({ onSubmit }: LoginFormProps) {
  // Estado para controlar visibilidade da senha
  const [showPassword, setShowPassword] = useState(false);

  // Configuração do react-hook-form com validação zod
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      senha: "",
    },
  });

  // Função de submit
  const handleFormSubmit = async (data: LoginFormData) => {
    if (onSubmit) {
      await onSubmit(data);
    } else {
      console.log("Login data:", data);
    }
  };

  return (
    <form onSubmit={handleSubmit(handleFormSubmit)} className="w-full max-w-[500px]">
      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* CAMPO E-MAIL */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      <div className="mb-6">
        {/* Label E-mail */}
        <label
          htmlFor="email"
          className="block text-sm font-normal text-gray-700 mb-2"
        >
          E-mail
        </label>

        {/* Input E-mail com ícone - usando flex container */}
        <div className={`
          flex items-center gap-3 h-12 px-4
          bg-white border rounded-lg
          transition-all duration-200
          ${errors.email ? "border-red-500" : "border-gray-200 hover:border-gray-300 focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500"}
        `}>
          {/* Ícone de envelope à esquerda */}
          <Mail className="h-5 w-5 text-gray-500 flex-shrink-0" />

          {/* Input */}
          <input
            id="email"
            type="email"
            placeholder="E-mail"
            {...register("email")}
            className="flex-1 h-full bg-transparent border-none outline-none text-gray-900 placeholder:text-gray-400"
          />
        </div>

        {/* Mensagem de erro */}
        {errors.email && (
          <p className="mt-1 text-sm text-red-500">{errors.email.message}</p>
        )}
      </div>

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* CAMPO SENHA */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      <div className="mb-4">
        {/* Label Senha */}
        <label
          htmlFor="senha"
          className="block text-sm font-normal text-gray-700 mb-2"
        >
          Senha
        </label>

        {/* Input Senha com ícones - usando flex container */}
        <div className={`
          flex items-center gap-3 h-12 px-4
          bg-white border rounded-lg
          transition-all duration-200
          ${errors.senha ? "border-red-500" : "border-gray-200 hover:border-gray-300 focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500"}
        `}>
          {/* Ícone de cadeado à esquerda */}
          <Lock className="h-5 w-5 text-gray-500 flex-shrink-0" />

          {/* Input */}
          <input
            id="senha"
            type={showPassword ? "text" : "password"}
            placeholder="Senha"
            {...register("senha")}
            className="flex-1 h-full bg-transparent border-none outline-none text-gray-900 placeholder:text-gray-400"
          />

          {/* Ícone de olho à direita (toggle senha) */}
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="flex-shrink-0 cursor-pointer"
            aria-label={showPassword ? "Esconder senha" : "Mostrar senha"}
          >
            {showPassword ? (
              <EyeOff className="h-5 w-5 text-gray-500 hover:text-gray-700 transition-colors" />
            ) : (
              <Eye className="h-5 w-5 text-gray-500 hover:text-gray-700 transition-colors" />
            )}
          </button>
        </div>

        {/* Mensagem de erro */}
        {errors.senha && (
          <p className="mt-1 text-sm text-red-500">{errors.senha.message}</p>
        )}
      </div>

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* LINKS */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      <div className="flex justify-between items-center mt-4">
        {/* Link esquerda */}
        <Link
          href="/recuperar-email"
          className="text-sm text-gray-700 underline underline-offset-2 hover:text-gray-900 transition-colors"
        >
          Não sei meu e-mail
        </Link>

        {/* Link direita */}
        <Link
          href="/esqueci-senha"
          className="text-sm text-gray-700 underline underline-offset-2 hover:text-gray-900 transition-colors"
        >
          Esqueci minha senha
        </Link>
      </div>

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* BOTÃO SUBMIT (opcional - pode ser adicionado na página) */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full mt-8 py-4 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold text-base rounded-xl shadow-lg shadow-orange-500/25 hover:shadow-orange-500/40 transition-all duration-300 hover:-translate-y-0.5 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0"
      >
        {isSubmitting ? "Entrando..." : "Entrar"}
      </button>
    </form>
  );
}
