"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { User, Mail, CreditCard, Phone, Calendar, Lock, Eye, EyeOff, ChevronDown, Shield, MapPin, Home, Building, Loader2, ArrowLeft, ArrowRight, ShieldCheck, Zap, Trophy, CheckCircle2, AlertCircle, Search } from "lucide-react";
import { API_BASE } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useCpfLookup } from "@/hooks/useCpfLookup";

const erroMsgsGoogle: Record<string, string> = {
  google_cancelado: "Login com Google cancelado.",
  state_invalido: "Link de autenticação inválido ou expirado. Tente novamente.",
  google_falhou: "Não foi possível autenticar com o Google. Tente novamente.",
  email_nao_verificado: "Seu email Google não está verificado.",
  conta_bloqueada: "Sua conta está bloqueada. Entre em contato com o suporte.",
  interno: "Erro interno. Tente novamente em instantes.",
};

const estadosBrasileiros = [
  { sigla: "AC", nome: "Acre" }, { sigla: "AL", nome: "Alagoas" }, { sigla: "AP", nome: "Amapá" },
  { sigla: "AM", nome: "Amazonas" }, { sigla: "BA", nome: "Bahia" }, { sigla: "CE", nome: "Ceará" },
  { sigla: "DF", nome: "Distrito Federal" }, { sigla: "ES", nome: "Espírito Santo" }, { sigla: "GO", nome: "Goiás" },
  { sigla: "MA", nome: "Maranhão" }, { sigla: "MT", nome: "Mato Grosso" }, { sigla: "MS", nome: "Mato Grosso do Sul" },
  { sigla: "MG", nome: "Minas Gerais" }, { sigla: "PA", nome: "Pará" }, { sigla: "PB", nome: "Paraíba" },
  { sigla: "PR", nome: "Paraná" }, { sigla: "PE", nome: "Pernambuco" }, { sigla: "PI", nome: "Piauí" },
  { sigla: "RJ", nome: "Rio de Janeiro" }, { sigla: "RN", nome: "Rio Grande do Norte" }, { sigla: "RS", nome: "Rio Grande do Sul" },
  { sigla: "RO", nome: "Rondônia" }, { sigla: "RR", nome: "Roraima" }, { sigla: "SC", nome: "Santa Catarina" },
  { sigla: "SP", nome: "São Paulo" }, { sigla: "SE", nome: "Sergipe" }, { sigla: "TO", nome: "Tocantins" },
];

export default function CadastroPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { setUser } = useAuth();
  const erroParam = searchParams.get("erro");
  const erroGoogle = erroParam ? (erroMsgsGoogle[erroParam] ?? "Erro ao autenticar com Google.") : null;
  const redirect = searchParams.get("redirect");
  const [loading, setLoading] = useState(false);
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [error, setError] = useState("");
  const [contaSemSenha, setContaSemSenha] = useState<string | null>(null);
  const [step, setStep] = useState(1);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [formData, setFormData] = useState({
    nome: "",
    email: "",
    cpf: "",
    telefone: "",
    dataNascimento: "",
    sexo: "",
    cep: "",
    logradouro: "",
    numero: "",
    complemento: "",
    bairro: "",
    cidade: "",
    estado: "",
    senha: "",
    confirmarSenha: "",
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setError("");
  };

  const formatCPF = (value: string) => {
    const numbers = value.replace(/\D/g, "");
    if (numbers.length <= 11) {
      return numbers
        .replace(/(\d{3})(\d)/, "$1.$2")
        .replace(/(\d{3})(\d)/, "$1.$2")
        .replace(/(\d{3})(\d{1,2})$/, "$1-$2");
    }
    return value;
  };

  const formatPhone = (value: string) => {
    const numbers = value.replace(/\D/g, "");
    if (numbers.length <= 11) {
      return numbers
        .replace(/(\d{2})(\d)/, "($1) $2")
        .replace(/(\d{5})(\d)/, "$1-$2");
    }
    return value;
  };

  const formatCEP = (value: string) => {
    const numbers = value.replace(/\D/g, "");
    return numbers.replace(/(\d{5})(\d{1,3})$/, "$1-$2");
  };

  // CPF lookup — usa rota pública com rate limit por IP (usuário ainda não autenticado)
  const { buscarPorCpf, cpfStatus, resetCpfStatus } = useCpfLookup({ modo: "public" });

  const handleCPFChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatCPF(e.target.value);
    setFormData(prev => ({ ...prev, cpf: formatted }));
    setError("");
    const digits = formatted.replace(/\D/g, "");
    if (digits.length < 11) resetCpfStatus();
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatPhone(e.target.value);
    setFormData({ ...formData, telefone: formatted });
    setError("");
  };

  const handleCEPChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatCEP(e.target.value);
    setFormData((prev) => ({ ...prev, cep: formatted }));
    setError("");

    const cepLimpo = formatted.replace(/\D/g, "");
    if (cepLimpo.length === 8) {
      setBuscandoCep(true);
      try {
        const response = await fetch(`https://viacep.com.br/ws/${cepLimpo}/json/`);
        const data = await response.json();
        if (!data.erro) {
          setFormData((prev) => ({
            ...prev,
            cep: formatted,
            logradouro: data.logradouro || "",
            bairro: data.bairro || "",
            cidade: data.localidade || "",
            estado: data.uf || "",
          }));
        }
      } catch {
        // Ignora erro silecniosamente no UX
      } finally {
        setBuscandoCep(false);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (step === 1) {
      if (!formData.nome || !formData.email || !formData.cpf) {
        setError("Preencha todos os campos obrigatórios");
        return;
      }
      setStep(2);
      return;
    }

    if (step === 2) {
      setStep(3);
      return;
    }

    if (formData.senha !== formData.confirmarSenha) {
      setError("As senhas não coincidem");
      return;
    }

    if (formData.senha.length < 6) {
      setError("A senha deve ter pelo menos 6 caracteres");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const cpfLimpo = formData.cpf.replace(/\D/g, "");

      const response = await fetch(`${API_BASE}/auth/cadastro`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          nome: formData.nome,
          email: formData.email,
          senha: formData.senha,
          cpf: cpfLimpo,
          telefone: formData.telefone?.replace(/\D/g, "") || undefined,
          dataNascimento: formData.dataNascimento || undefined,
          sexo: formData.sexo || undefined,
          cep: formData.cep?.replace(/\D/g, "") || undefined,
          logradouro: formData.logradouro || undefined,
          numero: formData.numero || undefined,
          complemento: formData.complemento || undefined,
          bairro: formData.bairro || undefined,
          cidade: formData.cidade || undefined,
          estado: formData.estado || undefined,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (data.code === "CONTA_SEM_SENHA") {
          setContaSemSenha(data.email);
          setLoading(false);
          return;
        }
        setError(data.error || "Erro ao criar conta");
        setLoading(false);
        return;
      }

      setUser(data.usuario);
      const redirect = searchParams.get("redirect");
      router.push(redirect && redirect.startsWith("/") ? redirect : "/atleta");
    } catch {
      setError("Erro de rede. Tente novamente mais tarde.");
      setLoading(false);
    }
  };

  const inputClass = "flex items-center gap-3 h-12 px-4 bg-slate-50 border border-slate-200 rounded-xl hover:border-slate-300 focus-within:ring-2 focus-within:ring-[#ed7424]/20 focus-within:border-[#ed7424] focus-within:bg-white transition-all duration-200";
  const innerInputClass = "flex-1 h-full bg-transparent border-none outline-none text-slate-900 placeholder:text-slate-400 text-sm";

  return (
    <div className="min-h-screen flex bg-slate-50 overflow-x-hidden font-sans">

      {/* ── Coluna Esquerda — Formulário ───────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0 relative">

        {/* Background Sutil (Grid) */}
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
            src="https://images.unsplash.com/photo-1571008887538-b36bb32f4571?auto=format&fit=crop&w=800&q=70"
            alt="ContaPassos Cadastro"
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

        {/* Área Central / Card Formulário */}
        <div className="flex-1 flex flex-col justify-start lg:justify-center px-4 sm:px-6 py-6 lg:py-12 relative z-10 w-full max-w-xl mx-auto">

          <div className="bg-white p-6 sm:p-10 rounded-[2rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] border border-slate-100 relative">

            {/* Header Form */}
            <div className="mb-8">
              <h1 className="text-3xl font-black text-slate-900 tracking-tight mb-2">
                Crie sua conta
              </h1>
              <p className="text-slate-500 text-sm md:text-base leading-relaxed">
                Junte-se à comunidade oficial e inscreva-se nos melhores eventos. Leva menos de 1 minuto.
              </p>
            </div>

            {/* Google OAuth error */}
            {erroGoogle && (
              <div className="mb-6 p-4 bg-red-50/80 border border-red-200/60 rounded-xl flex items-start gap-3 animate-in fade-in slide-in-from-top-2">
                <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                <span className="text-sm text-red-700 leading-snug">{erroGoogle}</span>
              </div>
            )}

            {/* Google OAuth button */}
            <a
              href={`${API_BASE}/auth/google?mode=cadastro${redirect ? `&redirect=${encodeURIComponent(redirect)}` : ''}`}
              className="flex items-center justify-center gap-3 w-full border border-slate-200 rounded-xl py-3 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors mb-2"
            >
              <svg width="18" height="18" viewBox="0 0 18 18">
                <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z"/>
                <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.184l-2.908-2.258c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"/>
                <path fill="#FBBC05" d="M3.964 10.707A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.707V4.961H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.039l3.007-2.332z"/>
                <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.961L3.964 6.293C4.672 4.166 6.656 3.58 9 3.58z"/>
              </svg>
              Cadastrar com Google
            </a>

            <div className="flex items-center gap-3 my-4">
              <div className="flex-1 h-px bg-slate-200" />
              <span className="text-xs text-slate-400 font-medium">ou preencha o formulário</span>
              <div className="flex-1 h-px bg-slate-200" />
            </div>

            {/* Stepper Premium */}
            <div className="mb-10 flex flex-col gap-2">
              <div className="flex items-center justify-between px-1">
                {[
                  { num: 1, label: "Perfil" },
                  { num: 2, label: "Endereço" },
                  { num: 3, label: "Segurança" }
                ].map((s) => (
                  <div key={s.num} className="flex flex-col items-center gap-2 relative z-10">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all duration-300 ${step > s.num ? "bg-emerald-500 text-white shadow-emerald-500/30" :
                      step === s.num ? "bg-[#ed7424] text-white shadow-[#ed7424]/30" :
                        "bg-slate-100 text-slate-400"
                      }`}>
                      {step > s.num ? <CheckCircle2 className="w-4.5 h-4.5" /> : s.num}
                    </div>
                    <span className={`text-xs font-semibold ${step >= s.num ? "text-slate-800" : "text-slate-400"}`}>
                      {s.label}
                    </span>
                  </div>
                ))}
              </div>
              <div className="relative h-1 bg-slate-100 rounded-full w-[calc(100%-3rem)] mx-auto -mt-[2.35rem] z-0">
                <div
                  className="absolute top-0 left-0 h-full bg-[#ed7424] rounded-full transition-all duration-500 ease-out"
                  style={{ width: `${(step - 1) * 50}%` }}
                />
              </div>
              <div className="h-6" /> {/* Espaçador estrutural pro stepper n quebrar o flex */}
            </div>

            {/* Conta sem senha (criada pelo admin) */}
            {contaSemSenha && (
              <div className="mb-8 p-5 bg-amber-50 border border-amber-200 rounded-2xl animate-in fade-in slide-in-from-top-2">
                <div className="flex items-start gap-3 mb-4">
                  <ShieldCheck className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-bold text-amber-900">Já encontramos uma conta com esse e-mail!</p>
                    <p className="text-sm text-amber-700 mt-1 leading-snug">
                      Você já possui inscrições vinculadas a esse e-mail. Basta definir uma senha para acessar tudo.
                    </p>
                  </div>
                </div>
                <a
                  href={`/forgot-password?email=${encodeURIComponent(contaSemSenha)}&ativacao=1`}
                  className="flex items-center justify-center gap-2 w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-white font-bold text-sm rounded-xl transition-colors"
                >
                  Definir minha senha e acessar
                  <ArrowRight className="w-4 h-4" />
                </a>
              </div>
            )}

            {/* Error State */}
            {error && (
              <div className="mb-8 p-4 bg-red-50/80 border border-red-200/60 rounded-xl flex items-start gap-3 animate-in fade-in slide-in-from-top-2">
                <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                <span className="text-sm text-red-700 leading-snug">{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">

              {/* Passo 1 - Pessoal */}
              {step === 1 && (
                <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
                  <div>
                    <label htmlFor="nome" className="block text-sm font-medium text-slate-700 mb-1.5 flex items-center justify-between">
                      Nome completo
                    </label>
                    <div className={inputClass}>
                      <User className="h-4 w-4 text-slate-400 shrink-0" />
                      <input id="nome" name="nome" type="text" required value={formData.nome} onChange={handleChange} className={innerInputClass} placeholder="Digite como está no seu documento" />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-1.5">Email principal</label>
                    <div className={inputClass}>
                      <Mail className="h-4 w-4 text-slate-400 shrink-0" />
                      <input id="email" name="email" type="email" required value={formData.email} onChange={handleChange} className={innerInputClass} placeholder="seu@email.com" />
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label htmlFor="cpf" className="text-sm font-medium text-slate-700">CPF</label>
                      <button
                        type="button"
                        onClick={() => buscarPorCpf(formData.cpf, { force: true }).then(dados => {
                          if (dados) setFormData(prev => ({
                            ...prev,
                            nome: dados.nome ?? prev.nome,
                            dataNascimento: dados.dataNascimento ?? prev.dataNascimento,
                          }));
                        })}
                        disabled={cpfStatus === "buscando" || formData.cpf.replace(/\D/g, "").length < 11}
                        className="flex items-center gap-1.5 text-xs font-bold text-slate-900 hover:text-[#ed7424] disabled:text-slate-400 disabled:cursor-not-allowed transition-colors"
                        title="Buscar dados pelo CPF"
                      >
                        {cpfStatus === "buscando"
                          ? <Loader2 className="w-4 h-4 animate-spin" />
                          : <Search className="w-4 h-4" strokeWidth={2.5} />
                        }
                        <span>Buscar</span>
                      </button>
                    </div>
                    <div className={inputClass}>
                      <CreditCard className="h-4 w-4 text-slate-400 shrink-0" />
                      <input id="cpf" name="cpf" type="text" required value={formData.cpf} onChange={handleCPFChange} maxLength={14} className={innerInputClass} placeholder="000.000.000-00" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="telefone" className="block text-sm font-medium text-slate-700 mb-1.5">WhatsApp / Celular</label>
                      <div className={inputClass}>
                        <Phone className="h-4 w-4 text-slate-400 shrink-0" />
                        <input id="telefone" name="telefone" type="tel" value={formData.telefone} onChange={handlePhoneChange} maxLength={15} className={innerInputClass} placeholder="(00) 00000-0000" />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="sexo" className="block text-sm font-medium text-slate-700 mb-1.5">Gênero</label>
                      <div className={inputClass}>
                        <select id="sexo" name="sexo" value={formData.sexo} onChange={handleChange} className="flex-1 h-full bg-transparent border-none outline-none text-slate-900 appearance-none cursor-pointer text-sm">
                          <option value="">Selecionar</option>
                          <option value="M">Masculino</option>
                          <option value="F">Feminino</option>
                        </select>
                        <ChevronDown className="h-4 w-4 text-slate-400 shrink-0 pointer-events-none" />
                      </div>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="dataNascimento" className="block text-sm font-medium text-slate-700 mb-1.5">Data de nascimento</label>
                    <div className={inputClass}>
                      <Calendar className="h-4 w-4 text-slate-400 shrink-0" />
                      <input id="dataNascimento" name="dataNascimento" type="date" value={formData.dataNascimento} onChange={handleChange} className="flex-1 h-full bg-transparent border-none outline-none text-slate-900 text-sm" />
                    </div>
                  </div>
                </div>
              )}

              {/* Passo 2 - Endereço */}
              {step === 2 && (
                <div className="space-y-4 animate-in fade-in slide-in-from-right-2 duration-300">
                  <div className="flex items-start gap-3 p-4 bg-emerald-50/50 rounded-xl border border-emerald-100 mb-2">
                    <MapPin className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <p className="text-sm text-emerald-700 leading-relaxed">O endereço nos ajuda em métricas e envio de kits promocionais pelos organizadores.</p>
                  </div>
                  <div>
                    <label htmlFor="cep" className="block text-sm font-medium text-slate-700 mb-1.5">CEP</label>
                    <div className={inputClass}>
                      <MapPin className="h-4 w-4 text-slate-400 shrink-0" />
                      <input id="cep" name="cep" type="text" value={formData.cep} onChange={handleCEPChange} maxLength={9} className={innerInputClass} placeholder="00000-000" />
                      {buscandoCep && <Loader2 className="h-4 w-4 text-slate-400 shrink-0 animate-spin" />}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-[2fr_1fr] gap-3">
                    <div>
                      <label htmlFor="logradouro" className="block text-sm font-medium text-slate-700 mb-1.5">Logradouro</label>
                      <div className={inputClass}>
                        <Home className="h-4 w-4 text-slate-400 shrink-0" />
                        <input id="logradouro" name="logradouro" type="text" value={formData.logradouro} onChange={handleChange} className={innerInputClass} placeholder="Rua, Av." />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="numero" className="block text-sm font-medium text-slate-700 mb-1.5">Nº</label>
                      <div className={inputClass}>
                        <input id="numero" name="numero" type="text" value={formData.numero} onChange={handleChange} className={innerInputClass} placeholder="123" />
                      </div>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="complemento" className="block text-sm font-medium text-slate-700 mb-1.5">Complemento</label>
                    <div className={inputClass}>
                      <input id="complemento" name="complemento" type="text" value={formData.complemento} onChange={handleChange} className={innerInputClass} placeholder="Apto, Bloco, Casa 2 (opcional)" />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="bairro" className="block text-sm font-medium text-slate-700 mb-1.5">Bairro</label>
                    <div className={inputClass}>
                      <input id="bairro" name="bairro" type="text" value={formData.bairro} onChange={handleChange} className={innerInputClass} placeholder="Bairro" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="cidade" className="block text-sm font-medium text-slate-700 mb-1.5">Cidade</label>
                      <div className={inputClass}>
                        <Building className="h-4 w-4 text-slate-400 shrink-0" />
                        <input id="cidade" name="cidade" type="text" value={formData.cidade} onChange={handleChange} className={innerInputClass} placeholder="Cidade" />
                      </div>
                    </div>
                    <div>
                      <label htmlFor="estado" className="block text-sm font-medium text-slate-700 mb-1.5">Estado</label>
                      <div className={inputClass}>
                        <select id="estado" name="estado" value={formData.estado} onChange={handleChange} className="flex-1 h-full bg-transparent border-none outline-none text-slate-900 appearance-none cursor-pointer text-sm">
                          <option value="">UF</option>
                          {estadosBrasileiros.map((e) => (
                            <option key={e.sigla} value={e.sigla}>{e.sigla}</option>
                          ))}
                        </select>
                        <ChevronDown className="h-4 w-4 text-slate-400 shrink-0 pointer-events-none" />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Passo 3 - Segurança */}
              {step === 3 && (
                <div className="space-y-4 animate-in fade-in slide-in-from-right-2 duration-300">
                  <div>
                    <label htmlFor="senha" className="block text-sm font-medium text-slate-700 mb-1.5">Crie sua senha</label>
                    <div className={inputClass}>
                      <Lock className="h-4 w-4 text-slate-400 shrink-0" />
                      <input id="senha" name="senha" type={showPassword ? "text" : "password"} required value={formData.senha} onChange={handleChange} className={innerInputClass} placeholder="Mínimo de 6 caracteres" />
                      <button type="button" onClick={() => setShowPassword(!showPassword)} className="shrink-0 cursor-pointer" aria-label="Toggle senha">
                        {showPassword ? <EyeOff className="h-4 w-4 text-slate-400 hover:text-slate-600" /> : <Eye className="h-4 w-4 text-slate-400 hover:text-slate-600" />}
                      </button>
                    </div>
                    {/* Indicador de Força Aprimorado */}
                    <div className="mt-2.5">
                      <div className="flex gap-1.5 h-1.5">
                        {[1, 2, 3, 4].map((i) => {
                          const len = formData.senha.length;
                          let activeColor = "bg-slate-200";
                          if (len >= 12 && len >= i * 3) activeColor = "bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]";
                          else if (len >= 8 && len >= i * 2) activeColor = "bg-amber-500 shadow-[0_0_8px_rgba(245,158,11,0.5)]";
                          else if (len > 0 && len < 8 && i === 1) activeColor = "bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]";

                          return <div key={i} className={`flex-1 rounded-full transition-all duration-300 ${activeColor}`} />;
                        })}
                      </div>
                      <p className="text-[11px] uppercase tracking-widest font-bold mt-1.5 text-right text-slate-400">
                        {formData.senha.length === 0 ? "" : formData.senha.length < 6 ? "Inválida" : formData.senha.length < 8 ? "Fraca" : formData.senha.length < 12 ? "Boa" : "Excelente"}
                      </p>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="confirmarSenha" className="block text-sm font-medium text-slate-700 mb-1.5">Confirmar senha</label>
                    <div className={`flex items-center gap-3 h-12 px-4 bg-slate-50 border rounded-xl transition-all duration-200 ${formData.confirmarSenha
                      ? (formData.senha === formData.confirmarSenha
                        ? "border-emerald-300 focus-within:ring-2 focus-within:ring-emerald-500 focus-within:border-emerald-500 bg-white"
                        : "border-red-300 focus-within:ring-2 focus-within:ring-red-500 focus-within:border-red-500 bg-white")
                      : "border-slate-200 hover:border-slate-300 focus-within:ring-2 focus-within:ring-[#ed7424] focus-within:border-[#ed7424] bg-white focus-within:bg-white"
                      }`}>
                      <Shield className="h-4 w-4 text-slate-400 shrink-0" />
                      <input id="confirmarSenha" name="confirmarSenha" type={showConfirmPassword ? "text" : "password"} required value={formData.confirmarSenha} onChange={handleChange} className={innerInputClass} placeholder="Repita a senha cadastrada" />
                      <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="shrink-0 cursor-pointer">
                        {showConfirmPassword ? <EyeOff className="h-4 w-4 text-slate-400 hover:text-slate-600" /> : <Eye className="h-4 w-4 text-slate-400 hover:text-slate-600" />}
                      </button>
                    </div>
                    {formData.confirmarSenha && formData.senha === formData.confirmarSenha && (
                      <p className="mt-2 text-xs text-emerald-600 font-medium flex items-center gap-1.5 animate-in fade-in">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Senhas conferem!
                      </p>
                    )}
                  </div>
                  <div className="flex items-start gap-3 p-4 mt-6 bg-slate-50/80 rounded-xl border border-slate-100 transition-colors hover:bg-slate-50">
                    <input type="checkbox" id="termos" required className="w-5 h-5 mt-0.5 rounded-md border border-slate-300 text-[#ed7424] focus:ring-[#ed7424] focus:ring-offset-0 cursor-pointer shadow-sm transition-all" />
                    <label htmlFor="termos" className="text-sm text-slate-600 cursor-pointer leading-snug">
                      Estou de acordo com os{" "}<Link href="/termos" className="font-semibold text-[#ed7424] hover:underline underline-offset-2">Termos de Uso</Link>{" "}e a{" "}
                      <Link href="/privacidade" className="font-semibold text-[#ed7424] hover:underline underline-offset-2">Política de Dados</Link>.
                    </label>
                  </div>
                </div>
              )}

              {/* Botões do Stepper */}
              <div className="flex gap-3 pt-6">
                {step > 1 && (
                  <button type="button" onClick={() => setStep(step - 1)} className="px-5 w-auto py-3.5 bg-white border border-slate-200 text-slate-700 font-semibold text-sm rounded-xl hover:bg-slate-50 hover:border-slate-300 transition-all duration-200 flex flex-none items-center shadow-sm">
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                )}
                <button type="submit" disabled={loading || (step === 3 && (formData.senha !== formData.confirmarSenha || formData.senha.length < 6 || !formData.confirmarSenha))} className="flex-1 py-3.5 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold text-sm rounded-xl shadow-lg shadow-orange-500/20 hover:shadow-orange-500/35 hover:-translate-y-px transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 group flex items-center justify-center gap-2">
                  {loading ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin text-white" />
                      Processando...
                    </>
                  ) : step === 3 ? (
                    <>
                      Concluir Cadastro
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </>
                  ) : (
                    <>
                      Continuar
                      <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    </>
                  )}
                </button>
              </div>
            </form>

            <div className="mt-8 pt-6 border-t border-slate-100 flex items-center justify-between">
              <span className="text-sm text-slate-500">Já tem cadastro?</span>
              <Link href="/login" className="text-sm font-bold text-[#ed7424] hover:text-[#de5a1a] px-4 py-2 bg-[#ed7424]/10 hover:bg-[#ed7424]/15 rounded-lg transition-colors">
                Entrar
              </Link>
            </div>

          </div>

          {/* Trust Cues */}
          <div className="flex flex-wrap items-center justify-center gap-6 mt-8 text-xs font-medium text-slate-400">
            <span className="flex items-center gap-1.5"><ShieldCheck className="w-4 h-4 text-emerald-500" /> Plataforma criptografada SSL</span>
            <span className="flex items-center gap-1.5"><Zap className="w-4 h-4 text-[#ed7424]" /> Emissão instantânea</span>
          </div>
        </div>

      </div>

      {/* ── Coluna Direita — Hero Painel ───────────────────────────── */}
      <div className="hidden lg:flex lg:w-[45%] xl:w-[50%] relative overflow-hidden bg-slate-900">

        {/* Background Image Original c/ Zoom Effect */}
        <Image
          src="https://images.unsplash.com/photo-1571008887538-b36bb32f4571?auto=format&fit=crop&w=1400&q=80"
          alt="Atletas cruzando a linha de chegada"
          fill
          className="object-cover object-center scale-105"
          priority
          sizes="50vw"
        />

        {/* Overlay Elegante Multi-camada */}
        <div className="absolute inset-0 bg-[#0B1220]/80 mix-blend-multiply" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B1220] via-[#0B1220]/50 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-tr from-[#ed7424]/20 to-transparent opacity-70" />

        {/* Conteúdo Overlay */}
        <div className="relative z-10 w-full h-full flex flex-col items-center justify-center p-12 xl:p-20">

          {/* Glass Card de Valor */}
          <div className="backdrop-blur-md bg-white/5 border border-white/10 p-8 rounded-3xl w-full max-w-xl">

            <h2 className="text-3xl xl:text-4xl font-extrabold text-white leading-tight mb-4">
              Acesso aos <span className="bg-gradient-to-r from-[#ed7424] to-[#f59e45] bg-clip-text text-transparent">melhores desafios</span> de Brasília.
            </h2>

            <p className="text-slate-300 text-lg leading-relaxed mb-10">
              Ao criar sua conta, você agiliza seu checkout em todos os eventos do ecossistema ContaPassos. Assuma o controle.
            </p>

            {/* Mini timeline progress */}
            <div className="flex flex-col p-5 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-xl w-fit">
              {/* Passo 1 */}
              <div className="flex items-center gap-4">
                <div className="w-6 h-6 rounded-full bg-emerald-500 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-3.5 h-3.5 text-white" />
                </div>
                <div className="text-sm font-medium text-emerald-400">Sua conta global criada</div>
              </div>

              {/* Linha 1 */}
              <div className="flex items-center gap-4">
                <div className="w-6 flex justify-center shrink-0 py-1">
                  <div className="w-px h-6 bg-gradient-to-b from-emerald-500/50 to-white/20" />
                </div>
              </div>

              {/* Passo 2 */}
              <div className="flex items-center gap-4">
                <div className="w-6 h-6 rounded-full bg-white/10 ring-1 ring-white/30 flex items-center justify-center text-[10px] font-bold text-white shrink-0">2</div>
                <div className="text-sm font-medium text-white">Escolha um grande evento</div>
              </div>

              {/* Linha 2 */}
              <div className="flex items-center gap-4">
                <div className="w-6 flex justify-center shrink-0 py-1">
                  <div className="w-px h-6 bg-white/20" />
                </div>
              </div>

              {/* Passo 3 */}
              <div className="flex items-center gap-4">
                <div className="w-6 h-6 rounded-full bg-white/10 ring-1 ring-white/30 flex items-center justify-center text-[10px] font-bold text-white shrink-0">3</div>
                <div className="text-sm font-medium text-slate-400">Inscreva-se com 1 clique</div>
              </div>
            </div>

          </div>

        </div>

      </div>

    </div>
  );
}