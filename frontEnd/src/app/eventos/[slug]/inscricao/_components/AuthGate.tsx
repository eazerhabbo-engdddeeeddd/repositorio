"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, Eye, EyeOff, Loader2, AlertCircle } from "lucide-react";
import { API_BASE } from "@/lib/api";

type SubStep = "cpf" | "senha" | "cadastro";

interface AuthGateProps {
  onAuthenticated: (usuario: AuthUsuario) => void;
}

export interface AuthUsuario {
  id: string;
  nome: string;
  email: string;
  tipo: string;
  cpf?: string | null;
  dataNascimento?: string | null;
  telefone?: string | null;
  sexo?: string | null;
  cidade?: string | null;
  estado?: string | null;
  isColaboradorPdv?: boolean;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function aplicarMascaraCPF(v: string): string {
  const c = v.replace(/\D/g, "").slice(0, 11);
  if (c.length <= 3) return c;
  if (c.length <= 6) return `${c.slice(0, 3)}.${c.slice(3)}`;
  if (c.length <= 9) return `${c.slice(0, 3)}.${c.slice(3, 6)}.${c.slice(6)}`;
  return `${c.slice(0, 3)}.${c.slice(3, 6)}.${c.slice(6, 9)}-${c.slice(9)}`;
}

function validarCPF(cpf: string): boolean {
  const c = cpf.replace(/\D/g, "");
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += parseInt(c[i]) * (10 - i);
  let rem = (sum * 10) % 11;
  if (rem === 10 || rem === 11) rem = 0;
  if (rem !== parseInt(c[9])) return false;
  sum = 0;
  for (let i = 0; i < 10; i++) sum += parseInt(c[i]) * (11 - i);
  rem = (sum * 10) % 11;
  if (rem === 10 || rem === 11) rem = 0;
  return rem === parseInt(c[10]);
}

const inputCls =
  "w-full appearance-none h-12 sm:h-14 border border-slate-200 bg-slate-50 focus:bg-white rounded-xl px-4 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#274BB5]/20 focus:border-[#274BB5] transition-all";

const btnPrimary =
  "w-full flex items-center justify-center gap-3 bg-[#274BB5] hover:bg-[#163FB8] disabled:opacity-50 text-white font-black text-base rounded-2xl py-4 transition-all shadow-[0_8px_20px_rgb(39,75,181,0.25)] hover:shadow-[0_12px_25px_rgb(39,75,181,0.35)] active:scale-[0.98] cursor-pointer disabled:cursor-not-allowed";

// ─── Componente principal ─────────────────────────────────────────────────────

export function AuthGate({ onAuthenticated }: AuthGateProps) {
  const [subStep, setSubStep] = useState<SubStep>("cpf");
  const [cpf, setCpf] = useState("");
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function handleVerificarCpf() {
    const cpfLimpo = cpf.replace(/\D/g, "");
    if (!validarCPF(cpfLimpo)) { setErro("CPF inválido"); return; }
    setLoading(true);
    setErro(null);
    try {
      const res = await fetch(`${API_BASE}/auth/verificar-cpf`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cpf: cpfLimpo }),
      });
      const data = await res.json();
      if (!res.ok) { setErro(data.error ?? "Erro ao verificar CPF"); return; }
      setSubStep(data.temCadastro && data.temSenha ? "senha" : "cadastro");
    } catch {
      setErro("Erro de conexão. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-right-8 duration-500">
      <div className="border-b border-slate-100 pb-6">
        <span className="text-[11px] font-black uppercase tracking-[0.2em] text-[#60A5FA] mb-1 block">
          Identificação
        </span>
        <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          {subStep === "cpf" && "Digite seu CPF"}
          {subStep === "senha" && "Bem-vindo de volta!"}
          {subStep === "cadastro" && "Criar conta"}
        </h2>
        <p className="text-sm font-semibold text-slate-500 mt-1">
          {subStep === "cpf" && "Usamos seu CPF para identificar ou criar sua conta."}
          {subStep === "senha" && "Encontramos sua conta. Digite sua senha para continuar."}
          {subStep === "cadastro" && "Preencha os dados para criar sua conta e prosseguir."}
        </p>
      </div>

      {subStep === "cpf" && (
        <StepCpf
          cpf={cpf}
          setCpf={setCpf}
          loading={loading}
          erro={erro}
          onAvancar={handleVerificarCpf}
        />
      )}

      {subStep === "senha" && (
        <StepSenha
          cpf={cpf.replace(/\D/g, "")}
          erro={erro}
          setErro={setErro}
          onVoltar={() => { setSubStep("cpf"); setErro(null); }}
          onAuthenticated={onAuthenticated}
        />
      )}

      {subStep === "cadastro" && (
        <StepCadastro
          cpfLimpo={cpf.replace(/\D/g, "")}
          cpfFormatado={cpf}
          erro={erro}
          setErro={setErro}
          onVoltar={() => { setSubStep("cpf"); setErro(null); }}
          onAuthenticated={onAuthenticated}
        />
      )}
    </div>
  );
}

// ─── Step: CPF ────────────────────────────────────────────────────────────────

function StepCpf({
  cpf, setCpf, loading, erro, onAvancar,
}: {
  cpf: string;
  setCpf: (v: string) => void;
  loading: boolean;
  erro: string | null;
  onAvancar: () => void;
}) {
  const cpfValido = validarCPF(cpf.replace(/\D/g, ""));

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && cpfValido && !loading) onAvancar();
  }

  return (
    <div className="space-y-5">
      <div>
        <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-widest">CPF</label>
        <input
          type="text"
          inputMode="numeric"
          placeholder="000.000.000-00"
          value={cpf}
          onChange={e => setCpf(aplicarMascaraCPF(e.target.value))}
          onKeyDown={handleKeyDown}
          autoFocus
          className={`${inputCls} ${
            cpf.replace(/\D/g, "").length === 11 && !cpfValido
              ? "border-red-400 bg-red-50 focus:border-red-500"
              : ""
          }`}
        />
        {cpf.replace(/\D/g, "").length === 11 && !cpfValido && (
          <p className="text-xs font-semibold text-red-500 mt-1.5">CPF inválido</p>
        )}
      </div>

      {erro && <ErroAlert>{erro}</ErroAlert>}

      <button onClick={onAvancar} disabled={!cpfValido || loading} className={btnPrimary}>
        {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <>Continuar <ArrowRight className="w-5 h-5" /></>}
      </button>
    </div>
  );
}

// ─── Step: Senha ──────────────────────────────────────────────────────────────

function StepSenha({
  cpf, erro, setErro, onVoltar, onAuthenticated,
}: {
  cpf: string;
  erro: string | null;
  setErro: (e: string | null) => void;
  onVoltar: () => void;
  onAuthenticated: (u: AuthUsuario) => void;
}) {
  const [senha, setSenha] = useState("");
  const [mostrar, setMostrar] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    if (!senha) { setErro("Digite sua senha"); return; }
    setLoading(true);
    setErro(null);
    try {
      const res = await fetch(`${API_BASE}/auth/login-cpf`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ cpf, senha }),
      });
      const data = await res.json();
      if (!res.ok) { setErro(data.error ?? "Senha incorreta"); return; }
      onAuthenticated(data.usuario);
    } catch {
      setErro("Erro de conexão. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Enter" && !loading) handleLogin();
  }

  return (
    <div className="space-y-5">
      <div>
        <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-widest">Senha</label>
        <div className="relative">
          <input
            type={mostrar ? "text" : "password"}
            placeholder="Sua senha"
            value={senha}
            onChange={e => setSenha(e.target.value)}
            onKeyDown={handleKeyDown}
            autoFocus
            className={`${inputCls} pr-12`}
          />
          <button
            type="button"
            onClick={() => setMostrar(v => !v)}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
          >
            {mostrar ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {erro && <ErroAlert>{erro}</ErroAlert>}

      <button onClick={handleLogin} disabled={!senha || loading} className={btnPrimary}>
        {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <>Entrar <ArrowRight className="w-5 h-5" /></>}
      </button>

      <button
        onClick={onVoltar}
        className="w-full flex items-center justify-center gap-2 text-sm font-semibold text-slate-500 hover:text-slate-800 transition-colors py-2"
      >
        <ArrowLeft className="w-4 h-4" /> Usar outro CPF
      </button>
    </div>
  );
}

// ─── Step: Cadastro ───────────────────────────────────────────────────────────

interface CadastroForm {
  nome: string;
  email: string;
  senha: string;
  sexo: string;
  dataNascimento: string;
}

function StepCadastro({
  cpfLimpo, cpfFormatado, erro, setErro, onVoltar, onAuthenticated,
}: {
  cpfLimpo: string;
  cpfFormatado: string;
  erro: string | null;
  setErro: (e: string | null) => void;
  onVoltar: () => void;
  onAuthenticated: (u: AuthUsuario) => void;
}) {
  const [form, setForm] = useState<CadastroForm>({
    nome: "", email: "", senha: "", sexo: "", dataNascimento: "",
  });
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [loading, setLoading] = useState(false);

  function set(field: keyof CadastroForm, value: string) {
    setForm(prev => ({ ...prev, [field]: value }));
  }

  function validar(): string | null {
    if (!form.nome.trim() || form.nome.trim().length < 3) return "Nome deve ter pelo menos 3 caracteres";
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) return "Email inválido";
    if (!form.senha || form.senha.length < 6) return "Senha deve ter pelo menos 6 caracteres";
    if (!form.sexo) return "Selecione o sexo";
    if (!form.dataNascimento) return "Data de nascimento é obrigatória";
    return null;
  }

  async function handleCadastrar() {
    const erroValidacao = validar();
    if (erroValidacao) { setErro(erroValidacao); return; }
    setLoading(true);
    setErro(null);
    try {
      const res = await fetch(`${API_BASE}/auth/cadastro`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          nome: form.nome.trim(),
          email: form.email.trim().toLowerCase(),
          senha: form.senha,
          cpf: cpfLimpo,
          sexo: form.sexo,
          dataNascimento: form.dataNascimento,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (data.code === "CONTA_SEM_SENHA") {
          setErro("Já existe uma conta com este email. Tente fazer login ou redefina sua senha.");
        } else {
          setErro(data.error ?? "Erro ao criar conta");
        }
        return;
      }
      onAuthenticated(data.usuario);
    } catch {
      setErro("Erro de conexão. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* CPF pré-preenchido (read-only) */}
      <div>
        <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-widest">CPF</label>
        <input type="text" value={cpfFormatado} readOnly className={`${inputCls} bg-slate-100 cursor-default text-slate-500`} />
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-widest">Nome completo</label>
        <input
          type="text"
          placeholder="Seu nome completo"
          value={form.nome}
          onChange={e => set("nome", e.target.value)}
          autoFocus
          className={inputCls}
        />
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-widest">Email</label>
        <input
          type="email"
          placeholder="seu@email.com"
          value={form.email}
          onChange={e => set("email", e.target.value)}
          className={inputCls}
        />
      </div>

      <div>
        <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-widest">Senha</label>
        <div className="relative">
          <input
            type={mostrarSenha ? "text" : "password"}
            placeholder="Mínimo 6 caracteres"
            value={form.senha}
            onChange={e => set("senha", e.target.value)}
            className={`${inputCls} pr-12`}
          />
          <button
            type="button"
            onClick={() => setMostrarSenha(v => !v)}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
          >
            {mostrarSenha ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-widest">Sexo</label>
          <select
            value={form.sexo}
            onChange={e => set("sexo", e.target.value)}
            className={inputCls}
          >
            <option value="">Selecione</option>
            <option value="MASCULINO">Masculino</option>
            <option value="FEMININO">Feminino</option>
            <option value="NAO_INFORMAR">Prefiro não informar</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-widest">Nascimento</label>
          <input
            type="date"
            value={form.dataNascimento}
            onChange={e => set("dataNascimento", e.target.value)}
            className={inputCls}
          />
        </div>
      </div>

      {erro && <ErroAlert>{erro}</ErroAlert>}

      <button onClick={handleCadastrar} disabled={loading} className={btnPrimary}>
        {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <>Criar conta e continuar <ArrowRight className="w-5 h-5" /></>}
      </button>

      <button
        onClick={onVoltar}
        className="w-full flex items-center justify-center gap-2 text-sm font-semibold text-slate-500 hover:text-slate-800 transition-colors py-2"
      >
        <ArrowLeft className="w-4 h-4" /> Usar outro CPF
      </button>
    </div>
  );
}

// ─── Shared ───────────────────────────────────────────────────────────────────

function ErroAlert({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 bg-red-50/50 border border-red-200 rounded-2xl p-4 text-sm font-semibold text-red-600 shadow-sm">
      <AlertCircle className="w-5 h-5 shrink-0" />
      {children}
    </div>
  );
}
