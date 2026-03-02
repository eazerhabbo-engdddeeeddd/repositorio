"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { User, Mail, CreditCard, Phone, Calendar, Lock, Eye, EyeOff, ChevronDown, Shield, MapPin, Home, Building, Loader2 } from "lucide-react";
import { API_BASE } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

const estadosBrasileiros = [
  { sigla: "AC", nome: "Acre" }, { sigla: "AL", nome: "Alagoas" }, { sigla: "AP", nome: "Amapa" },
  { sigla: "AM", nome: "Amazonas" }, { sigla: "BA", nome: "Bahia" }, { sigla: "CE", nome: "Ceara" },
  { sigla: "DF", nome: "Distrito Federal" }, { sigla: "ES", nome: "Espirito Santo" }, { sigla: "GO", nome: "Goias" },
  { sigla: "MA", nome: "Maranhao" }, { sigla: "MT", nome: "Mato Grosso" }, { sigla: "MS", nome: "Mato Grosso do Sul" },
  { sigla: "MG", nome: "Minas Gerais" }, { sigla: "PA", nome: "Para" }, { sigla: "PB", nome: "Paraiba" },
  { sigla: "PR", nome: "Parana" }, { sigla: "PE", nome: "Pernambuco" }, { sigla: "PI", nome: "Piaui" },
  { sigla: "RJ", nome: "Rio de Janeiro" }, { sigla: "RN", nome: "Rio Grande do Norte" }, { sigla: "RS", nome: "Rio Grande do Sul" },
  { sigla: "RO", nome: "Rondonia" }, { sigla: "RR", nome: "Roraima" }, { sigla: "SC", nome: "Santa Catarina" },
  { sigla: "SP", nome: "Sao Paulo" }, { sigla: "SE", nome: "Sergipe" }, { sigla: "TO", nome: "Tocantins" },
];

export default function CadastroPage() {
  const router = useRouter();
  const { setUser } = useAuth();
  const [loading, setLoading] = useState(false);
  const [buscandoCep, setBuscandoCep] = useState(false);
  const [error, setError] = useState("");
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

  const handleCPFChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatCPF(e.target.value);
    setFormData({ ...formData, cpf: formatted });
    setError("");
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
        // CEP nao encontrado
      } finally {
        setBuscandoCep(false);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (step === 1) {
      if (!formData.nome || !formData.email || !formData.cpf) {
        setError("Preencha todos os campos obrigatorios");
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
      setError("As senhas nao coincidem");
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
        setError(data.error || "Erro ao criar conta");
        setLoading(false);
        return;
      }

      setUser(data.usuario);
      router.push("/atleta");
    } catch {
      setError("Erro ao conectar com o servidor. Tente novamente.");
      setLoading(false);
    }
  };

  const inputClass = "flex items-center gap-3 h-12 px-4 bg-white border border-slate-200 rounded-xl hover:border-slate-300 focus-within:ring-2 focus-within:ring-[#ed7424]/20 focus-within:border-[#ed7424] transition-all duration-200";
  const innerInputClass = "flex-1 h-full bg-transparent border-none outline-none text-slate-900 placeholder:text-slate-400 text-sm";

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] overflow-hidden">
      <div className="flex-1 flex flex-col min-w-0">

        {/* Banner mobile */}
        <div className="lg:hidden relative h-24 flex-shrink-0 overflow-hidden">
          <Image
            src="https://images.unsplash.com/photo-1571008887538-b36bb32f4571?auto=format&fit=crop&w=800&q=70"
            alt=""
            fill
            className="object-cover object-center"
            priority
          />
          <div className="absolute inset-0 bg-gradient-to-b from-slate-900/80 via-slate-900/60 to-[#F8FAFC]" />
          <div className="absolute inset-0 flex items-center px-6">
            <Link href="/">
              <Image src="/CP_Horizontal.png" alt="Conta Passos" width={150} height={38} className="h-8 w-auto brightness-0 invert" />
            </Link>
          </div>
        </div>

        {/* Logo — desktop (fixa no topo, centralizada) */}
        <div className="hidden lg:flex justify-center pt-10 px-6">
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

      <div className="flex-1 flex items-center justify-center px-6 py-8 lg:py-12">
        <div className="w-full max-w-[480px]">

          <div className="mb-8">
            <h1 className="text-[2rem] font-extrabold text-slate-900 leading-tight tracking-tight mb-2">
              Crie sua conta
            </h1>
            <p className="text-slate-500 text-[15px] leading-relaxed">Junte-se a mais de 500 atletas em Brasília</p>
          </div>

          {/* Progress Steps */}
          <div className="flex items-center gap-3 mb-8">
            <div className="flex items-center gap-2">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm transition-all duration-300 ${step >= 1 ? "bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white shadow-lg shadow-orange-500/25" : "bg-slate-100 text-slate-400"}`}>
                {step > 1 ? <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg> : "1"}
              </div>
              <div className="hidden sm:block">
                <p className={`text-xs font-semibold ${step >= 1 ? "text-slate-900" : "text-slate-400"}`}>Dados pessoais</p>
              </div>
            </div>

            <div className={`flex-1 h-1 rounded-full transition-all duration-300 ${step >= 2 ? "bg-[#ed7424]" : "bg-slate-200"}`} />

            <div className="flex items-center gap-2">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm transition-all duration-300 ${step >= 2 ? "bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white shadow-lg shadow-orange-500/25" : "bg-slate-100 text-slate-400"}`}>
                {step > 2 ? <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg> : "2"}
              </div>
              <div className="hidden sm:block">
                <p className={`text-xs font-semibold ${step >= 2 ? "text-slate-900" : "text-slate-400"}`}>Endereco</p>
              </div>
            </div>

            <div className={`flex-1 h-1 rounded-full transition-all duration-300 ${step >= 3 ? "bg-[#ed7424]" : "bg-slate-200"}`} />

            <div className="flex items-center gap-2">
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-sm transition-all duration-300 ${step >= 3 ? "bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white shadow-lg shadow-orange-500/25" : "bg-slate-100 text-slate-400"}`}>
                3
              </div>
              <div className="hidden sm:block">
                <p className={`text-xs font-semibold ${step >= 3 ? "text-slate-900" : "text-slate-400"}`}>Seguranca</p>
              </div>
            </div>
          </div>

          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-100 rounded-2xl flex items-start gap-3">
              <svg className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span className="text-sm text-red-700">{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            {step === 1 ? (
              <>
                <div>
                  <label htmlFor="nome" className="block text-sm font-medium text-slate-700 mb-2">Nome completo <span className="text-red-500">*</span></label>
                  <div className={inputClass}>
                    <User className="h-5 w-5 text-gray-500 flex-shrink-0" />
                    <input id="nome" name="nome" type="text" required value={formData.nome} onChange={handleChange} className={innerInputClass} placeholder="Seu nome completo" />
                  </div>
                </div>
                <div>
                  <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-2">Email <span className="text-red-500">*</span></label>
                  <div className={inputClass}>
                    <Mail className="h-5 w-5 text-gray-500 flex-shrink-0" />
                    <input id="email" name="email" type="email" required value={formData.email} onChange={handleChange} className={innerInputClass} placeholder="seu@email.com" />
                  </div>
                </div>
                <div>
                  <label htmlFor="cpf" className="block text-sm font-medium text-slate-700 mb-2">CPF <span className="text-red-500">*</span></label>
                  <div className={inputClass}>
                    <CreditCard className="h-5 w-5 text-gray-500 flex-shrink-0" />
                    <input id="cpf" name="cpf" type="text" required value={formData.cpf} onChange={handleCPFChange} maxLength={14} className={innerInputClass} placeholder="000.000.000-00" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="telefone" className="block text-sm font-medium text-slate-700 mb-2">Telefone</label>
                    <div className={inputClass}>
                      <Phone className="h-5 w-5 text-gray-500 flex-shrink-0" />
                      <input id="telefone" name="telefone" type="tel" value={formData.telefone} onChange={handlePhoneChange} maxLength={15} className={innerInputClass} placeholder="(00) 00000-0000" />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="sexo" className="block text-sm font-medium text-slate-700 mb-2">Sexo</label>
                    <div className={inputClass}>
                      <select id="sexo" name="sexo" value={formData.sexo} onChange={handleChange} className="flex-1 h-full bg-transparent border-none outline-none text-gray-900 appearance-none cursor-pointer">
                        <option value="">Selecione</option>
                        <option value="M">Masculino</option>
                        <option value="F">Feminino</option>
                      </select>
                      <ChevronDown className="h-5 w-5 text-gray-400 flex-shrink-0 pointer-events-none" />
                    </div>
                  </div>
                </div>
                <div>
                  <label htmlFor="dataNascimento" className="block text-sm font-medium text-slate-700 mb-2">Data de nascimento</label>
                  <div className={inputClass}>
                    <Calendar className="h-5 w-5 text-gray-500 flex-shrink-0" />
                    <input id="dataNascimento" name="dataNascimento" type="date" value={formData.dataNascimento} onChange={handleChange} className="flex-1 h-full bg-transparent border-none outline-none text-gray-900" />
                  </div>
                </div>
              </>
            ) : step === 2 ? (
              <>
                <div className="flex items-center gap-3 p-4 bg-emerald-50 rounded-xl border border-emerald-100">
                  <MapPin className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                  <p className="text-sm text-emerald-700">Preencha seu endereco para facilitar a retirada de kits e inscricoes.</p>
                </div>
                <div>
                  <label htmlFor="cep" className="block text-sm font-medium text-slate-700 mb-2">CEP</label>
                  <div className={inputClass}>
                    <MapPin className="h-5 w-5 text-gray-500 flex-shrink-0" />
                    <input id="cep" name="cep" type="text" value={formData.cep} onChange={handleCEPChange} maxLength={9} className={innerInputClass} placeholder="00000-000" />
                    {buscandoCep && <Loader2 className="h-5 w-5 text-gray-400 flex-shrink-0 animate-spin" />}
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="col-span-2">
                    <label htmlFor="logradouro" className="block text-sm font-medium text-slate-700 mb-2">Logradouro</label>
                    <div className={inputClass}>
                      <Home className="h-5 w-5 text-gray-500 flex-shrink-0" />
                      <input id="logradouro" name="logradouro" type="text" value={formData.logradouro} onChange={handleChange} className={innerInputClass} placeholder="Rua, Av., etc." />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="numero" className="block text-sm font-medium text-slate-700 mb-2">Numero</label>
                    <div className={inputClass}>
                      <input id="numero" name="numero" type="text" value={formData.numero} onChange={handleChange} className={innerInputClass} placeholder="123" />
                    </div>
                  </div>
                </div>
                <div>
                  <label htmlFor="complemento" className="block text-sm font-medium text-slate-700 mb-2">Complemento</label>
                  <div className={inputClass}>
                    <input id="complemento" name="complemento" type="text" value={formData.complemento} onChange={handleChange} className={innerInputClass} placeholder="Apto, Bloco, etc. (opcional)" />
                  </div>
                </div>
                <div>
                  <label htmlFor="bairro" className="block text-sm font-medium text-slate-700 mb-2">Bairro</label>
                  <div className={inputClass}>
                    <input id="bairro" name="bairro" type="text" value={formData.bairro} onChange={handleChange} className={innerInputClass} placeholder="Bairro" />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="cidade" className="block text-sm font-medium text-slate-700 mb-2">Cidade</label>
                    <div className={inputClass}>
                      <Building className="h-5 w-5 text-gray-500 flex-shrink-0" />
                      <input id="cidade" name="cidade" type="text" value={formData.cidade} onChange={handleChange} className={innerInputClass} placeholder="Cidade" />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="estado" className="block text-sm font-medium text-slate-700 mb-2">Estado</label>
                    <div className={inputClass}>
                      <select id="estado" name="estado" value={formData.estado} onChange={handleChange} className="flex-1 h-full bg-transparent border-none outline-none text-gray-900 appearance-none cursor-pointer">
                        <option value="">UF</option>
                        {estadosBrasileiros.map((e) => (
                          <option key={e.sigla} value={e.sigla}>{e.sigla}</option>
                        ))}
                      </select>
                      <ChevronDown className="h-5 w-5 text-gray-400 flex-shrink-0 pointer-events-none" />
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <>
                <div>
                  <label htmlFor="senha" className="block text-sm font-medium text-slate-700 mb-2">Senha <span className="text-red-500">*</span></label>
                  <div className={inputClass}>
                    <Lock className="h-5 w-5 text-gray-500 flex-shrink-0" />
                    <input id="senha" name="senha" type={showPassword ? "text" : "password"} required value={formData.senha} onChange={handleChange} className={innerInputClass} placeholder="Minimo 6 caracteres" />
                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="flex-shrink-0 cursor-pointer" aria-label={showPassword ? "Esconder senha" : "Mostrar senha"}>
                      {showPassword ? <EyeOff className="h-5 w-5 text-gray-500 hover:text-gray-700 transition-colors" /> : <Eye className="h-5 w-5 text-gray-500 hover:text-gray-700 transition-colors" />}
                    </button>
                  </div>
                  <div className="mt-3 space-y-2">
                    <div className="flex gap-1">
                      {[1, 2, 3, 4].map((i) => (
                        <div key={i} className={`h-1 flex-1 rounded-full transition-all duration-300 ${formData.senha.length >= i * 3 ? formData.senha.length >= 12 ? "bg-emerald-500" : formData.senha.length >= 8 ? "bg-amber-500" : "bg-red-500" : "bg-slate-200"}`} />
                      ))}
                    </div>
                    <p className="text-xs text-slate-500">
                      {formData.senha.length === 0 ? "A senha deve ter no minimo 6 caracteres" : formData.senha.length < 6 ? "Senha muito curta" : formData.senha.length < 8 ? "Senha fraca" : formData.senha.length < 12 ? "Senha media" : "Senha forte"}
                    </p>
                  </div>
                </div>
                <div>
                  <label htmlFor="confirmarSenha" className="block text-sm font-medium text-slate-700 mb-2">Confirmar senha <span className="text-red-500">*</span></label>
                  <div className={`flex items-center gap-3 h-12 px-4 bg-white border rounded-lg transition-all duration-200 ${
                    formData.confirmarSenha && formData.senha !== formData.confirmarSenha
                      ? "border-red-300 focus-within:ring-2 focus-within:ring-red-500 focus-within:border-red-500"
                      : formData.confirmarSenha && formData.senha === formData.confirmarSenha
                      ? "border-emerald-300 focus-within:ring-2 focus-within:ring-emerald-500 focus-within:border-emerald-500"
                      : "border-gray-200 hover:border-gray-300 focus-within:ring-2 focus-within:ring-[#ed7424] focus-within:border-[#ed7424]"
                  }`}>
                    <Shield className="h-5 w-5 text-gray-500 flex-shrink-0" />
                    <input id="confirmarSenha" name="confirmarSenha" type={showConfirmPassword ? "text" : "password"} required value={formData.confirmarSenha} onChange={handleChange} className={innerInputClass} placeholder="Repita sua senha" />
                    <button type="button" onClick={() => setShowConfirmPassword(!showConfirmPassword)} className="flex-shrink-0 cursor-pointer" aria-label={showConfirmPassword ? "Esconder senha" : "Mostrar senha"}>
                      {showConfirmPassword ? <EyeOff className="h-5 w-5 text-gray-500 hover:text-gray-700 transition-colors" /> : <Eye className="h-5 w-5 text-gray-500 hover:text-gray-700 transition-colors" />}
                    </button>
                  </div>
                  {formData.confirmarSenha && formData.senha === formData.confirmarSenha && (
                    <p className="mt-2 text-xs text-emerald-600 flex items-center gap-1">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                      Senhas conferem
                    </p>
                  )}
                </div>
                <div className="flex items-start gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                  <input type="checkbox" id="termos" required className="w-5 h-5 mt-0.5 rounded-md border-2 border-slate-300 text-[#ed7424] focus:ring-[#ed7424] focus:ring-offset-0 cursor-pointer" />
                  <label htmlFor="termos" className="text-sm text-slate-600 cursor-pointer">
                    Li e aceito os{" "}<Link href="/termos" className="font-semibold text-[#ed7424] hover:text-[#de5a1a] transition-colors">Termos de Uso</Link>{" "}e a{" "}
                    <Link href="/privacidade" className="font-semibold text-[#ed7424] hover:text-[#de5a1a] transition-colors">Politica de Privacidade</Link>
                  </label>
                </div>
              </>
            )}

            <div className="flex gap-4 pt-2">
              {step > 1 && (
                <button type="button" onClick={() => setStep(step - 1)} className="flex-1 py-4 bg-slate-100 text-slate-700 font-semibold text-base rounded-xl hover:bg-slate-200 transition-all duration-200">
                  <span className="flex items-center justify-center gap-2">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
                    Voltar
                  </span>
                </button>
              )}
              <button type="submit" disabled={loading} className="flex-1 py-4 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold text-base rounded-xl shadow-lg shadow-orange-500/25 hover:shadow-orange-500/40 transition-all duration-300 hover:-translate-y-0.5 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0">
                {loading ? (
                  <span className="flex items-center justify-center gap-3">
                    <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    <span>Criando conta...</span>
                  </span>
                ) : (
                  <span className="flex items-center justify-center gap-2">
                    {step === 3 ? "Criar minha conta" : "Continuar"}
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>
                  </span>
                )}
              </button>
            </div>
          </form>

          <div className="my-7 flex items-center gap-4">
            <div className="flex-1 h-px bg-slate-200" />
            <span className="text-xs text-slate-400 font-medium">ou</span>
            <div className="flex-1 h-px bg-slate-200" />
          </div>

          <div className="rounded-xl border border-slate-200 bg-white px-5 py-4 flex items-center justify-between gap-4">
            <p className="text-sm text-slate-600 leading-tight">Já tem uma conta?</p>
            <Link href="/login" className="flex-shrink-0 text-sm font-semibold text-[#ed7424] hover:text-[#de5a1a] transition-colors bg-[#ed7424]/8 hover:bg-[#ed7424]/12 px-3.5 py-1.5 rounded-lg">
              Fazer login
            </Link>
          </div>

        </div>
      </div>
      </div>

      {/* ── Coluna direita — Hero ─────────────────────────────────── */}
      <div className="hidden lg:flex lg:w-[46%] xl:w-[48%] relative overflow-hidden flex-shrink-0">
        <Image
          src="https://images.unsplash.com/photo-1571008887538-b36bb32f4571?auto=format&fit=crop&w=1400&q=80"
          alt="Atletas"
          fill
          className="object-cover object-center"
          priority
          sizes="46vw"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#0B1220]/96 via-[#0B1220]/88 to-[#ed7424]/55" />
        <div className="absolute top-1/4 -right-16 w-72 h-72 bg-[#ed7424]/25 rounded-full blur-[90px] pointer-events-none" />
        <div className="absolute bottom-1/3 -left-16 w-72 h-72 bg-[#ed7424]/15 rounded-full blur-[90px] pointer-events-none" />

        <div className="relative z-10 flex flex-col justify-center items-center px-12 xl:px-16 text-white w-full text-center">
          <div className="max-w-md w-full">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 backdrop-blur-sm border border-white/15 mb-8">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              <span className="text-xs font-medium text-white/80">+5.000 atletas cadastrados</span>
            </div>

            <h2 className="text-4xl xl:text-[2.75rem] font-extrabold leading-[1.15] tracking-tight mb-5">
              Faça parte da
              <br />
              <span className="bg-gradient-to-r from-[#ed7424] to-[#f59e45] bg-clip-text text-transparent">
                nossa comunidade
              </span>
            </h2>
            <p className="text-[15px] text-slate-300/90 leading-relaxed mb-10 max-w-sm mx-auto">
              Crie sua conta gratuita e tenha acesso a eventos exclusivos, acompanhe suas inscrições e conecte-se com outros atletas.
            </p>

            <div className="space-y-3.5">
              {[
                { icon: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z", text: "Inscrições rápidas e seguras" },
                { icon: "M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z", text: "Acompanhe seus resultados" },
              ].map((item, index) => (
                <div key={index} className="flex items-center justify-center gap-3.5">
                  <div className="w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center flex-shrink-0">
                    <svg className="w-4 h-4 text-[#ed7424]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} />
                    </svg>
                  </div>
                  <span className="text-sm text-slate-200">{item.text}</span>
                </div>
              ))}
            </div>

            <div className="mt-10 pt-8 border-t border-white/10">
              <p className="text-xs text-slate-400 mb-3.5 font-medium uppercase tracking-wide text-center">Seus dados estão seguros</p>
              <div className="flex items-center justify-center gap-5">
                {[
                  { icon: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z", text: "SSL Seguro" },
                  { icon: "M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z", text: "Dados protegidos" },
                ].map((item) => (
                  <div key={item.text} className="flex items-center gap-1.5 text-slate-300">
                    <svg className="w-4 h-4 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} />
                    </svg>
                    <span className="text-xs">{item.text}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}