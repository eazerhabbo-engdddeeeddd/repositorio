"use client";

import { useState, memo } from "react";
import {
  ArrowLeft, ArrowRight, AlertCircle, Loader2, Search,
  User, Users,
} from "lucide-react";
import { useCpfLookup } from "@/hooks/useCpfLookup";

// ─── Tipos ────────────────────────────────────────────────────────────────────

export interface UsuarioLogado {
  id: string;
  nome: string;
  email: string;
  cpf: string | null;
  dataNascimento?: string;
  telefone?: string;
  cidade?: string;
  estado?: string;
  sexo?: string;
  tipo?: string;
}

export interface BeneficiarioPayload {
  nome: string;
  email: string;
  cpf: string;
  dataNascimento: string;
  telefone: string;
  sexo: string;
  cidade?: string;
  estado?: string;
}

interface BeneficiarioFormState {
  nome: string;
  email: string;
  cpf: string;
  dataNascimento: string;
  telefone: string;
  sexo: string;
}

interface CategoriaSelec {
  id: string;
  nome: string;
  tipo: string;
}

export interface BeneficiarioFormCache {
  formBenef: BeneficiarioFormState;
  tipoDestino: "eu" | "outro" | null;
}

export interface BeneficiarioSubmitData {
  beneficiario: BeneficiarioPayload;
  vincularCpf: boolean;
  tipoDestino: "eu" | "outro";
  cache: BeneficiarioFormCache;
}

interface BeneficiarioStepProps {
  usuario: UsuarioLogado | null;
  categoriaSelec: CategoriaSelec;
  slug: string;
  salvando: boolean;
  initialCache?: BeneficiarioFormCache;
  onBack: () => void;
  onAdicionarInscricao: (data: BeneficiarioSubmitData) => void | Promise<void>;
}

const FORM_VAZIO: BeneficiarioFormState = {
  nome: "", email: "", cpf: "", dataNascimento: "", telefone: "", sexo: "",
};

// ─── Helpers ─────────────────────────────────────────────────────────────────


function calcularIdade(dataNascimento: string): number {
  const hoje = new Date();
  const nasc = new Date(dataNascimento);
  let idade = hoje.getFullYear() - nasc.getFullYear();
  const m = hoje.getMonth() - nasc.getMonth();
  if (m < 0 || (m === 0 && hoje.getDate() < nasc.getDate())) idade--;
  return idade;
}

function aplicarMascaraCPF(value: string): string {
  const c = value.replace(/\D/g, "").slice(0, 11);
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

function formatarCPF(cpf: string): string {
  const c = cpf.replace(/\D/g, "").slice(0, 11);
  return c.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
}


// ─── Componente ──────────────────────────────────────────────────────────────

/**
 * Encapsula todo o passo 2 (beneficiário). Estado do formulário é INTERNO,
 * então digitar nos campos não re-renderiza a árvore principal da página
 * (Sidebar, Timer, StepsIndicator, CategoriaPicker, etc).
 */
function BeneficiarioStepInternal({
  usuario,
  categoriaSelec,
  slug,
  salvando,
  initialCache,
  onBack,
  onAdicionarInscricao,
}: BeneficiarioStepProps) {
  // Apenas usuários ATLETA podem usar "Para mim" — admins/devs/colaboradores
  // sempre preenchem manualmente, pois a inscrição não é para eles.
  const bloquearParaMim = !!usuario && usuario.tipo !== undefined && usuario.tipo !== "ATLETA";

  const [tipoDestino, setTipoDestino] = useState<"eu" | "outro" | null>(
    bloquearParaMim ? "outro" : (initialCache?.tipoDestino ?? null)
  );
  const [formBenef, setFormBenef] = useState<BeneficiarioFormState>(initialCache?.formBenef ?? FORM_VAZIO);
  const [erroForm, setErroForm] = useState<string | null>(null);
  const { buscarPorCpf, cpfStatus, resetCpfStatus } = useCpfLookup();

  function validarEMontar(overrideTipoDestino?: "eu" | "outro"): { ok: true; beneficiario: BeneficiarioPayload; vincularCpf: boolean } | { ok: false; erro: string } {
    const destino = overrideTipoDestino ?? tipoDestino;
    if (!destino) return { ok: false, erro: "Selecione para quem é o ingresso" };

    if (destino === "outro") {
      if (!formBenef.nome.trim()) return { ok: false, erro: "Nome completo é obrigatório" };
      if (formBenef.nome.trim().length < 3) return { ok: false, erro: "Nome deve ter pelo menos 3 caracteres" };
      if (!formBenef.email.trim()) return { ok: false, erro: "Email é obrigatório" };
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formBenef.email.trim())) return { ok: false, erro: "Email inválido" };
      const cpfLimpo = formBenef.cpf.replace(/\D/g, "");
      if (!cpfLimpo) return { ok: false, erro: "CPF é obrigatório" };
      if (!validarCPF(cpfLimpo)) return { ok: false, erro: "CPF inválido" };
      if (!formBenef.dataNascimento) return { ok: false, erro: "Data de nascimento é obrigatória" };
      if (!formBenef.telefone.trim()) return { ok: false, erro: "WhatsApp é obrigatório" };
      if (formBenef.telefone.replace(/\D/g, "").length < 10) return { ok: false, erro: "WhatsApp deve ter pelo menos 10 dígitos (inclua o DDD)" };
      if (!formBenef.sexo) return { ok: false, erro: "Sexo é obrigatório" };

      if (categoriaSelec.tipo === "SENIOR") {
        const idade = calcularIdade(formBenef.dataNascimento);
        if (idade < 60) return { ok: false, erro: "Esta modalidade é exclusiva para atletas com 60 anos ou mais. A pessoa informada não tem idade mínima para essa categoria." };
      }

      return {
        ok: true,
        vincularCpf: false,
        beneficiario: {
          nome: formBenef.nome,
          email: formBenef.email,
          cpf: cpfLimpo,
          dataNascimento: formBenef.dataNascimento,
          telefone: formBenef.telefone,
          sexo: formBenef.sexo,
        },
      };
    }

    // tipoDestino === "eu" sem usuário logado → tratar como "outro" (guest preencheu o form)
    if (!usuario) {
      if (!formBenef.nome.trim()) return { ok: false, erro: "Nome completo é obrigatório" };
      if (formBenef.nome.trim().length < 3) return { ok: false, erro: "Nome deve ter pelo menos 3 caracteres" };
      if (!formBenef.email.trim()) return { ok: false, erro: "Email é obrigatório" };
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formBenef.email.trim())) return { ok: false, erro: "Email inválido" };
      const cpfLimpo = formBenef.cpf.replace(/\D/g, "");
      if (!cpfLimpo) return { ok: false, erro: "CPF é obrigatório" };
      if (!validarCPF(cpfLimpo)) return { ok: false, erro: "CPF inválido" };
      if (!formBenef.dataNascimento) return { ok: false, erro: "Data de nascimento é obrigatória" };
      if (!formBenef.telefone.trim()) return { ok: false, erro: "WhatsApp é obrigatório" };
      if (formBenef.telefone.replace(/\D/g, "").length < 10) return { ok: false, erro: "WhatsApp deve ter pelo menos 10 dígitos (inclua o DDD)" };
      if (!formBenef.sexo) return { ok: false, erro: "Sexo é obrigatório" };
      if (categoriaSelec.tipo === "SENIOR") {
        const idade = calcularIdade(formBenef.dataNascimento);
        if (idade < 60) return { ok: false, erro: "Esta modalidade é exclusiva para atletas com 60 anos ou mais. A pessoa informada não tem idade mínima para essa categoria." };
      }
      return {
        ok: true,
        vincularCpf: false,
        beneficiario: {
          nome: formBenef.nome,
          email: formBenef.email,
          cpf: cpfLimpo,
          dataNascimento: formBenef.dataNascimento,
          telefone: formBenef.telefone,
          sexo: formBenef.sexo,
        },
      };
    }

    // tipoDestino === "eu" com usuário logado

    if (!usuario.cpf) {
      const cpfLimpo = formBenef.cpf.replace(/\D/g, "");
      if (!cpfLimpo) return { ok: false, erro: "CPF é obrigatório" };
      if (!validarCPF(formBenef.cpf)) return { ok: false, erro: "CPF inválido" };
    }
    if (!usuario.dataNascimento && !formBenef.dataNascimento) return { ok: false, erro: "Data de nascimento é obrigatória" };
    if (!usuario.telefone && !formBenef.telefone.trim()) return { ok: false, erro: "WhatsApp é obrigatório" };

    if (categoriaSelec.tipo === "SENIOR") {
      const dataNasc = usuario.dataNascimento || formBenef.dataNascimento;
      if (dataNasc) {
        const idade = calcularIdade(dataNasc);
        if (idade < 60) return { ok: false, erro: "Esta modalidade é exclusiva para atletas com 60 anos ou mais. Você não tem idade mínima para essa categoria." };
      }
    }

    const vincularCpf = !usuario.cpf;
    return {
      ok: true,
      vincularCpf,
      beneficiario: {
        nome: usuario.nome,
        email: usuario.email,
        cpf: (usuario.cpf || formBenef.cpf).replace(/\D/g, ""),
        dataNascimento: usuario.dataNascimento || formBenef.dataNascimento,
        telefone: usuario.telefone || formBenef.telefone,
        sexo: usuario.sexo || formBenef.sexo || "NAO_INFORMAR",
        cidade: usuario.cidade ?? undefined,
        estado: usuario.estado ?? undefined,
      },
    };
  }

  async function handleAvancar(overrideTipoDestino?: "eu" | "outro") {
    const r = validarEMontar(overrideTipoDestino);
    if (!r.ok) { setErroForm(r.erro); return; }
    setErroForm(null);
    try {
      await onAdicionarInscricao({
        beneficiario: r.beneficiario,
        vincularCpf: r.vincularCpf,
        tipoDestino: overrideTipoDestino ?? tipoDestino!,
        cache: { formBenef, tipoDestino: overrideTipoDestino ?? tipoDestino },
      });
    } catch (err) {
      setErroForm(err instanceof Error ? err.message : "Erro ao adicionar inscrição");
    }
  }

  function handleParaMim() {
    setTipoDestino("eu");
    setErroForm(null);
    // Se o perfil está completo, submete imediatamente sem mostrar formulário
    if (usuario && usuario.cpf && usuario.dataNascimento && usuario.telefone) {
      handleAvancar("eu");
    }
  }

  function handleEscolherOutro() {
    setTipoDestino("outro");
    setErroForm(null);
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-right-8 duration-500">
      <div className="flex items-center gap-5 border-b border-slate-100 pb-6">
        <button
          onClick={onBack}
          className="p-3 bg-white hover:bg-slate-50 text-slate-500 hover:text-slate-900 rounded-2xl border border-slate-200 transition-colors shadow-sm"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <span className="text-[11px] font-black uppercase tracking-[0.2em] text-[#60A5FA] mb-1 block">Passo 3</span>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">Para quem é a vaga?</h2>
          <p className="text-sm font-semibold text-slate-500 mt-1">{categoriaSelec.nome}</p>
        </div>
      </div>

      <div className={`grid grid-cols-1 ${bloquearParaMim ? "" : "sm:grid-cols-2"} gap-5`}>
        {/* Para mim — escondido quando o usuário logado não é ATLETA */}
        {!bloquearParaMim && (
          <button
            onClick={handleParaMim}
            disabled={salvando}
            className={`rounded-[2rem] border-2 p-6 sm:p-8 text-left transition-all duration-300 cursor-pointer relative overflow-hidden disabled:opacity-60 ${
              tipoDestino === "eu"
                ? "border-[#274BB5] bg-white shadow-[0_8px_30px_rgb(39,75,181,0.12)]"
                : "border-slate-100 bg-white hover:border-slate-300 shadow-sm"
            }`}
          >
            {tipoDestino === "eu" && <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[#274BB5] to-[#60A5FA]" />}
            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-6 shadow-sm transition-colors ${
              tipoDestino === "eu" ? "bg-[#274BB5] text-white" : "bg-slate-50 text-slate-400 border border-slate-100"
            }`}>
              <User className="w-6 h-6" />
            </div>
            <p className="font-black text-xl text-slate-900">Para mim</p>
            <p className="text-sm font-semibold text-slate-500 mt-2">{usuario?.nome ?? "Usar meus dados cadastrados"}</p>
          </button>
        )}

        {/* Para outra pessoa */}
        <button
          onClick={handleEscolherOutro}
          className={`rounded-[2rem] border-2 p-6 sm:p-8 text-left transition-all duration-300 cursor-pointer relative overflow-hidden ${
            tipoDestino === "outro"
              ? "border-[#274BB5] bg-white shadow-[0_8px_30px_rgb(39,75,181,0.12)]"
              : "border-slate-100 bg-white hover:border-slate-300 shadow-sm"
          }`}
        >
          {tipoDestino === "outro" && <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[#274BB5] to-[#60A5FA]" />}
          <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-6 shadow-sm transition-colors ${
            tipoDestino === "outro" ? "bg-[#274BB5] text-white" : "bg-slate-50 text-slate-400 border border-slate-100"
          }`}>
            <Users className="w-6 h-6" />
          </div>
          <p className="font-black text-xl text-slate-900">{bloquearParaMim ? "Dados do atleta" : "Outra pessoa"}</p>
          <p className="text-sm font-semibold text-slate-400 mt-2">Preencher dados manualmente</p>
        </button>
      </div>

      {/* Só mostra o formulário quando necessário: "outro" sempre, "eu" só se perfil incompleto */}
      {tipoDestino && !(tipoDestino === "eu" && usuario && usuario.cpf && usuario.dataNascimento && usuario.telefone) && (
        <div className="space-y-6 bg-white shadow-sm rounded-[2rem] p-6 sm:p-8 border border-slate-100 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-[#274BB5] to-[#60A5FA]" />

          {tipoDestino === "eu" && usuario ? (
            <FormEu
              usuario={usuario}
              formBenef={formBenef}
              setFormBenef={setFormBenef}
              cpfStatus={cpfStatus}
              buscarPorCpf={buscarPorCpf}
              resetCpfStatus={resetCpfStatus}
            />
          ) : tipoDestino === "outro" ? (
            <FormOutro
              formBenef={formBenef}
              setFormBenef={setFormBenef}
              cpfStatus={cpfStatus}
              buscarPorCpf={buscarPorCpf}
              resetCpfStatus={resetCpfStatus}
            />
          ) : null}
        </div>
      )}

      {erroForm && (
        <div className="flex items-center gap-3 bg-red-50/50 border border-red-200 rounded-2xl p-4 text-sm font-semibold text-red-600 shadow-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          {erroForm}
        </div>
      )}

      <div className="flex gap-4 pt-4">
        <button
          onClick={() => handleAvancar()}
          disabled={salvando}
          className="flex-1 flex items-center justify-center gap-3 bg-[#274BB5] hover:bg-[#163FB8] disabled:opacity-50 text-white font-black text-lg rounded-2xl py-4 transition-all shadow-[0_8px_20px_rgb(39,75,181,0.25)] hover:shadow-[0_12px_25px_rgb(39,75,181,0.35)] active:scale-[0.98] cursor-pointer disabled:cursor-not-allowed"
        >
          {salvando ? <Loader2 className="w-6 h-6 animate-spin" /> : <>Vincular Inscrição <ArrowRight className="w-5 h-5" /></>}
        </button>
      </div>
    </div>
  );
}

export const BeneficiarioStep = memo(BeneficiarioStepInternal);

// ─── Subforms (mantém o JSX legível) ──────────────────────────────────────────

interface SubformProps {
  formBenef: BeneficiarioFormState;
  setFormBenef: React.Dispatch<React.SetStateAction<BeneficiarioFormState>>;
  cpfStatus: ReturnType<typeof useCpfLookup>["cpfStatus"];
  buscarPorCpf: ReturnType<typeof useCpfLookup>["buscarPorCpf"];
  resetCpfStatus: ReturnType<typeof useCpfLookup>["resetCpfStatus"];
}

function FormEu({ usuario, formBenef, setFormBenef, cpfStatus, buscarPorCpf, resetCpfStatus }: SubformProps & { usuario: UsuarioLogado }) {
  const perfilIncompleto = !usuario.cpf || !usuario.dataNascimento || !usuario.telefone;

  return (
    <div className="space-y-5 pt-2">
      <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100 shadow-sm">
        <p className="font-black text-xl text-slate-900 truncate">{usuario.nome}</p>
        <div className="flex flex-col sm:flex-row gap-3 mt-4">
          <span className="inline-flex items-center px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-600 max-w-full">
            <span className="truncate">{usuario.email}</span>
          </span>
          {usuario.cpf && (
            <span className="inline-flex items-center px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-600 max-w-max">
              CPF: <span className="ml-1 text-slate-900 font-bold">{formatarCPF(usuario.cpf)}</span>
            </span>
          )}
        </div>
      </div>

      {perfilIncompleto && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-blue-50/50 border border-blue-100 rounded-2xl p-5 sm:p-6">
          <div className="sm:col-span-2 flex items-start gap-3 mb-2">
            <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
              <AlertCircle className="w-4 h-4 text-[#274BB5]" />
            </div>
            <div>
              <p className="text-sm font-black text-[#274BB5]">Ação Necessária</p>
              <p className="text-xs font-semibold text-slate-600 mt-0.5">Complete seu perfil para prosseguir com a inscrição.</p>
            </div>
          </div>

          {!usuario.cpf && (
            <div className="sm:col-span-2">
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">CPF</label>
                <button
                  type="button"
                  onClick={() => buscarPorCpf(formBenef.cpf, { force: true }).then(dados => {
                    if (dados) setFormBenef(prev => ({
                      ...prev,
                      dataNascimento: dados.dataNascimento ?? prev.dataNascimento,
                      sexo: dados.sexo ?? prev.sexo,
                    }));
                  })}
                  disabled={cpfStatus === "buscando" || formBenef.cpf.replace(/\D/g, "").length < 11}
                  className="flex items-center gap-1.5 text-xs font-bold text-[#274BB5] hover:text-[#163FB8] disabled:text-slate-400 disabled:cursor-not-allowed transition-colors"
                >
                  {cpfStatus === "buscando" ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                  <span>Buscar</span>
                </button>
              </div>
              <input
                type="text"
                inputMode="numeric"
                placeholder="000.000.000-00"
                value={formBenef.cpf}
                onChange={e => {
                  const masked = aplicarMascaraCPF(e.target.value);
                  setFormBenef(prev => ({ ...prev, cpf: masked }));
                  if (masked.replace(/\D/g, "").length < 11) resetCpfStatus();
                }}
                className={`w-full appearance-none h-12 sm:h-14 bg-white border rounded-xl px-4 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#274BB5]/20 focus:border-[#274BB5] transition-all ${
                  formBenef.cpf.replace(/\D/g, "").length === 11 && !validarCPF(formBenef.cpf)
                    ? "border-red-400 bg-red-50 focus:border-red-500 focus:ring-red-500/20"
                    : "border-slate-200"
                }`}
              />
              {formBenef.cpf.replace(/\D/g, "").length === 11 && !validarCPF(formBenef.cpf) && (
                <p className="text-xs font-semibold text-red-500 mt-1.5">CPF inválido</p>
              )}
            </div>
          )}

          {!usuario.dataNascimento && (
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-widest">Data de nascimento</label>
              <input
                type="date"
                value={formBenef.dataNascimento}
                onChange={e => setFormBenef(prev => ({ ...prev, dataNascimento: e.target.value }))}
                className="w-full appearance-none h-12 sm:h-14 bg-white border border-slate-200 rounded-xl px-4 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#274BB5]/20 focus:border-[#274BB5] transition-all"
              />
            </div>
          )}

          {!usuario.telefone && (
            <div>
              <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-widest">WhatsApp</label>
              <input
                type="tel"
                placeholder="(00) 00000-0000"
                value={formBenef.telefone}
                onChange={e => setFormBenef(prev => ({ ...prev, telefone: e.target.value }))}
                className="w-full appearance-none h-12 sm:h-14 bg-white border border-slate-200 rounded-xl px-4 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#274BB5]/20 focus:border-[#274BB5] transition-all"
              />
            </div>
          )}

        </div>
      )}
    </div>
  );
}

function mascaraTelefone(v: string): string {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length === 11) return d.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3");
  return d.replace(/(\d{2})(\d{4})(\d{0,4})/, "($1) $2-$3");
}

function FormOutro({ formBenef, setFormBenef, cpfStatus, buscarPorCpf, resetCpfStatus }: SubformProps) {
  const inputCls = "w-full appearance-none h-12 sm:h-14 border border-slate-200 bg-slate-50 focus:bg-white rounded-xl px-4 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#274BB5]/20 focus:border-[#274BB5] transition-all";

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
      {/* CPF + Buscar */}
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">CPF</label>
          <button
            type="button"
            onClick={() => buscarPorCpf(formBenef.cpf, { force: true }).then(dados => {
              if (dados) setFormBenef(prev => ({
                ...prev,
                nome: dados.nome ?? prev.nome,
                dataNascimento: dados.dataNascimento ?? prev.dataNascimento,
                sexo: dados.sexo ?? prev.sexo,
              }));
            })}
            disabled={cpfStatus === "buscando" || formBenef.cpf.replace(/\D/g, "").length < 11}
            className="flex items-center gap-1.5 text-xs font-bold text-[#274BB5] hover:text-[#163FB8] disabled:text-slate-400 disabled:cursor-not-allowed transition-colors"
          >
            {cpfStatus === "buscando" ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" strokeWidth={2.5} />}
            <span>Buscar dados</span>
          </button>
        </div>
        <input
          type="text"
          inputMode="numeric"
          placeholder="000.000.000-00"
          value={formBenef.cpf}
          onChange={e => {
            const masked = aplicarMascaraCPF(e.target.value);
            setFormBenef(prev => ({ ...prev, cpf: masked }));
            if (masked.replace(/\D/g, "").length < 11) resetCpfStatus();
          }}
          className={`w-full appearance-none h-12 sm:h-14 bg-slate-50 focus:bg-white border rounded-xl px-4 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#274BB5]/20 focus:border-[#274BB5] transition-all ${
            formBenef.cpf.replace(/\D/g, "").length === 11 && !validarCPF(formBenef.cpf)
              ? "border-red-400 bg-red-50 focus:border-red-500 focus:ring-red-500/20"
              : "border-slate-200"
          }`}
        />
        {formBenef.cpf.replace(/\D/g, "").length === 11 && !validarCPF(formBenef.cpf) && (
          <p className="text-xs font-semibold text-red-500 mt-1.5">CPF inválido</p>
        )}
        {cpfStatus === "nao_encontrado" && (
          <p className="text-xs font-semibold text-amber-600 mt-1.5">CPF não encontrado. Preencha os dados manualmente.</p>
        )}
        {cpfStatus === "encontrado" && (
          <p className="text-xs font-semibold text-emerald-600 mt-1.5">Dados encontrados e preenchidos automaticamente.</p>
        )}
      </div>

      {/* Nome */}
      <div>
        <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-widest">Nome completo</label>
        <input
          type="text"
          placeholder="Nome do atleta"
          value={formBenef.nome}
          onChange={e => setFormBenef(prev => ({ ...prev, nome: e.target.value }))}
          className={inputCls}
        />
      </div>

      {/* Email */}
      <div className="sm:col-span-2">
        <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-widest">Email</label>
        <input
          type="email"
          placeholder="email@exemplo.com"
          value={formBenef.email}
          onChange={e => setFormBenef(prev => ({ ...prev, email: e.target.value }))}
          className={inputCls}
        />
      </div>

      {/* Data de nascimento */}
      <div>
        <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-widest">Data de nascimento</label>
        <input
          type="date"
          value={formBenef.dataNascimento}
          onChange={e => setFormBenef(prev => ({ ...prev, dataNascimento: e.target.value }))}
          className={inputCls}
        />
      </div>

      {/* Sexo */}
      <div>
        <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-widest">Sexo</label>
        <select
          value={formBenef.sexo}
          onChange={e => setFormBenef(prev => ({ ...prev, sexo: e.target.value }))}
          className={inputCls}
        >
          <option value="">Selecionar</option>
          <option value="M">Masculino</option>
          <option value="F">Feminino</option>
          <option value="NAO_INFORMAR">Prefiro não informar</option>
        </select>
      </div>

      {/* WhatsApp — último campo */}
      <div>
        <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-widest">WhatsApp</label>
        <input
          type="tel"
          placeholder="(00) 00000-0000"
          value={formBenef.telefone}
          onChange={e => setFormBenef(prev => ({ ...prev, telefone: mascaraTelefone(e.target.value) }))}
          className={inputCls}
        />
      </div>

    </div>
  );
}
