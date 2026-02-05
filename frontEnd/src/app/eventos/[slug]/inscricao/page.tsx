"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  User,
  Trophy,
  Ticket,
  CreditCard,
  CheckCircle,
  XCircle,
  Loader2,
  MapPin,
  Calendar,
  Clock,
  AlertCircle,
  Tag,
  Percent,
  Check,
  Info,
} from "lucide-react";

interface Categoria {
  id: string;
  nome: string;
  descricao: string | null;
  distancia: string;
  genero: string;
  vagasTotal: number | null;
  vagasOcupadas: number;
  idadeMinima: number | null;
  idadeMaxima: number | null;
}

interface Lote {
  id: string;
  nome: string;
  descricao: string | null;
  valor: number;
  valorPcd: number | null;
  dataInicio: string;
  dataFim: string;
  quantidadeTotal: number | null;
  quantidadeVendida: number;
  status: string;
}

interface Evento {
  id: string;
  titulo: string;
  slug: string;
  descricao: string;
  dataEvento: string;
  horarioLargada: string | null;
  localNome: string;
  endereco: string;
  cidade: string;
  estado: string;
  imagemCapa: string | null;
  status: string;
  possuiKit: boolean;
  descricaoKit: string | null;
  tamanhosDisponiveis: string[];
  idadeMinima: number;
  permiteIdoso: boolean;
  categorias: Categoria[];
  lotes: Lote[];
}

interface FormData {
  // Dados do atleta
  nomeAtleta: string;
  cpf: string;
  email: string;
  telefone: string;
  dataNascimento: string;
  sexo: "M" | "F" | "";
  cidade: string;
  estado: string;
  equipe: string;
  pcd: boolean;
  tipoPcd: string;
  // Inscrição
  categoriaId: string;
  tamanhoKit: string;
  cupomCodigo: string;
  tempoEstimado: string;
}

const estadosBrasileiros = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA",
  "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN",
  "RS", "RO", "RR", "SC", "SP", "SE", "TO"
];

// Validação matemática do CPF
function validarCPF(cpf: string): boolean {
  // Remove caracteres não numéricos
  const cpfLimpo = cpf.replace(/\D/g, "");

  // CPF deve ter 11 dígitos
  if (cpfLimpo.length !== 11) return false;

  // Verifica se todos os dígitos são iguais (ex: 111.111.111-11)
  if (/^(\d)\1+$/.test(cpfLimpo)) return false;

  // Validação do primeiro dígito verificador
  let soma = 0;
  for (let i = 0; i < 9; i++) {
    soma += parseInt(cpfLimpo.charAt(i)) * (10 - i);
  }
  let resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== parseInt(cpfLimpo.charAt(9))) return false;

  // Validação do segundo dígito verificador
  soma = 0;
  for (let i = 0; i < 10; i++) {
    soma += parseInt(cpfLimpo.charAt(i)) * (11 - i);
  }
  resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== parseInt(cpfLimpo.charAt(10))) return false;

  return true;
}

// Calcula idade a partir da data de nascimento
function calcularIdade(dataNascimento: string): number {
  if (!dataNascimento) return 0;

  const hoje = new Date();
  const nascimento = new Date(dataNascimento);

  let idade = hoje.getFullYear() - nascimento.getFullYear();
  const mesAtual = hoje.getMonth();
  const mesNascimento = nascimento.getMonth();

  // Ajusta se ainda não fez aniversário este ano
  if (mesAtual < mesNascimento || (mesAtual === mesNascimento && hoje.getDate() < nascimento.getDate())) {
    idade--;
  }

  return idade;
}

// Verifica se é idoso (60+ anos)
function isIdoso(dataNascimento: string): boolean {
  return calcularIdade(dataNascimento) >= 60;
}

// Verifica se é menor de idade
function isMenorDeIdade(dataNascimento: string): boolean {
  return calcularIdade(dataNascimento) < 18;
}

export default function InscricaoPage() {
  const params = useParams();
  const router = useRouter();
  const [evento, setEvento] = useState<Evento | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [cupomAplicado, setCupomAplicado] = useState<{ codigo: string; desconto: number } | null>(null);
  const [validandoCupom, setValidandoCupom] = useState(false);

  const [formData, setFormData] = useState<FormData>({
    nomeAtleta: "",
    cpf: "",
    email: "",
    telefone: "",
    dataNascimento: "",
    sexo: "",
    cidade: "",
    estado: "",
    equipe: "",
    pcd: false,
    tipoPcd: "",
    categoriaId: "",
    tamanhoKit: "",
    cupomCodigo: "",
    tempoEstimado: "",
  });

  const totalSteps = evento?.possuiKit ? 4 : 3;

  useEffect(() => {
    if (params.slug) {
      fetchEvento();
      loadUserData();
    }
  }, [params.slug]);

  async function fetchEvento() {
    try {
      const response = await fetch(`http://localhost:4000/api/eventos/${params.slug}`);
      if (response.ok) {
        const data = await response.json();
        setEvento(data.evento);
      } else if (response.status === 404) {
        router.push("/");
      }
    } catch (error) {
      console.error("Erro ao buscar evento:", error);
    } finally {
      setLoading(false);
    }
  }

  async function loadUserData() {
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        router.push(`/login?redirect=/eventos/${params.slug}/inscricao`);
        return;
      }

      const response = await fetch("http://localhost:4000/api/usuarios/me", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        const user = data.usuario;
        setFormData((prev) => ({
          ...prev,
          nomeAtleta: user.nome || "",
          cpf: user.cpf || "",
          email: user.email || "",
          telefone: user.telefone || "",
          dataNascimento: user.dataNascimento ? user.dataNascimento.split("T")[0] : "",
          sexo: user.sexo || "",
          cidade: user.cidade || "",
          estado: user.estado || "",
        }));
      }
    } catch (error) {
      console.error("Erro ao carregar dados do usuário:", error);
    }
  }

  function getLoteAtivo(): Lote | null {
    if (!evento) return null;
    const agora = new Date();
    return evento.lotes.find(
      (lote) =>
        lote.status === "ATIVO" &&
        new Date(lote.dataInicio) <= agora &&
        new Date(lote.dataFim) >= agora &&
        (!lote.quantidadeTotal || lote.quantidadeVendida < lote.quantidadeTotal)
    ) || null;
  }

  function formatCurrency(value: number) {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value / 100);
  }

  function formatDate(dateString: string) {
    const date = new Date(dateString);
    return date.toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
  }

  function formatCPF(value: string): string {
    const numbers = value.replace(/\D/g, "").slice(0, 11);
    return numbers
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d)/, "$1.$2")
      .replace(/(\d{3})(\d{1,2})/, "$1-$2");
  }

  function formatPhone(value: string): string {
    const numbers = value.replace(/\D/g, "").slice(0, 11);
    if (numbers.length <= 10) {
      return numbers
        .replace(/(\d{2})(\d)/, "($1) $2")
        .replace(/(\d{4})(\d)/, "$1-$2");
    }
    return numbers
      .replace(/(\d{2})(\d)/, "($1) $2")
      .replace(/(\d{5})(\d)/, "$1-$2");
  }

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    const { name, value, type } = e.target;

    if (type === "checkbox") {
      const checked = (e.target as HTMLInputElement).checked;
      setFormData((prev) => ({ ...prev, [name]: checked }));
      return;
    }

    let formattedValue = value;

    if (name === "cpf") {
      formattedValue = formatCPF(value);
    } else if (name === "telefone") {
      formattedValue = formatPhone(value);
    }

    setFormData((prev) => ({ ...prev, [name]: formattedValue }));
  }

  async function validarCupom() {
    if (!formData.cupomCodigo.trim()) return;

    setValidandoCupom(true);
    try {
      const token = localStorage.getItem("token");
      const lote = getLoteAtivo();

      // For now, simulate cupom validation since we don't have a dedicated endpoint
      // In production, this would call an API endpoint to validate the coupon
      setTimeout(() => {
        // Simulate no cupom found for now
        setError("Cupom inválido ou expirado");
        setValidandoCupom(false);
      }, 1000);
    } catch (error) {
      setError("Erro ao validar cupom");
      setValidandoCupom(false);
    }
  }

  function getCategoriaSelecionada(): Categoria | null {
    if (!evento) return null;
    return evento.categorias.find((c) => c.id === formData.categoriaId) || null;
  }

  function calcularValorFinal(): number {
    const lote = getLoteAtivo();
    if (!lote) return 0;

    let valor = formData.pcd && lote.valorPcd ? lote.valorPcd : lote.valor;

    if (cupomAplicado) {
      valor = Math.max(0, valor - cupomAplicado.desconto);
    }

    return valor;
  }

  function validateStep(step: number): boolean {
    setError(null);

    if (step === 1) {
      // Validar dados pessoais
      if (!formData.nomeAtleta.trim() || formData.nomeAtleta.length < 3) {
        setError("Nome deve ter pelo menos 3 caracteres");
        return false;
      }

      // Validação matemática do CPF
      if (!validarCPF(formData.cpf)) {
        setError("CPF inválido. Verifique se digitou corretamente.");
        return false;
      }

      if (!formData.email.includes("@")) {
        setError("Email inválido");
        return false;
      }
      if (formData.telefone.replace(/\D/g, "").length < 10) {
        setError("Telefone inválido");
        return false;
      }
      if (!formData.dataNascimento) {
        setError("Data de nascimento é obrigatória");
        return false;
      }

      // Validação de idade mínima (evento)
      const idade = calcularIdade(formData.dataNascimento);
      if (evento && evento.idadeMinima && idade < evento.idadeMinima) {
        setError(`Idade mínima para este evento é ${evento.idadeMinima} anos. Sua idade: ${idade} anos.`);
        return false;
      }

      // Validação de menor de idade
      if (isMenorDeIdade(formData.dataNascimento)) {
        setError("É necessário ter pelo menos 18 anos para se inscrever. Menores devem ser inscritos por responsável legal.");
        return false;
      }

      if (!formData.sexo) {
        setError("Selecione o sexo");
        return false;
      }
      if (!formData.cidade.trim()) {
        setError("Cidade é obrigatória");
        return false;
      }
      if (!formData.estado) {
        setError("Estado é obrigatório");
        return false;
      }
    }

    if (step === 2) {
      // Validar categoria
      if (!formData.categoriaId) {
        setError("Selecione uma categoria");
        return false;
      }

      // Validar idade para categoria selecionada
      const categoria = getCategoriaSelecionada();
      if (categoria && formData.dataNascimento) {
        const idade = calcularIdade(formData.dataNascimento);

        if (categoria.idadeMinima && idade < categoria.idadeMinima) {
          setError(`Esta categoria exige idade mínima de ${categoria.idadeMinima} anos. Sua idade: ${idade} anos.`);
          return false;
        }

        if (categoria.idadeMaxima && idade > categoria.idadeMaxima) {
          setError(`Esta categoria exige idade máxima de ${categoria.idadeMaxima} anos. Sua idade: ${idade} anos.`);
          return false;
        }

        // Validação especial para categorias de idoso
        const nomeCategoria = categoria.nome.toLowerCase();
        if ((nomeCategoria.includes("idoso") || nomeCategoria.includes("60+") || nomeCategoria.includes("melhor idade")) && !isIdoso(formData.dataNascimento)) {
          setError(`Esta categoria é exclusiva para idosos (60+ anos). Sua idade: ${idade} anos.`);
          return false;
        }
      }
    }

    if (step === 3 && evento?.possuiKit) {
      // Validar kit
      if (!formData.tamanhoKit) {
        setError("Selecione o tamanho do kit");
        return false;
      }
    }

    return true;
  }

  function nextStep() {
    if (validateStep(currentStep)) {
      setCurrentStep((prev) => Math.min(prev + 1, totalSteps));
    }
  }

  function prevStep() {
    setCurrentStep((prev) => Math.max(prev - 1, 1));
    setError(null);
  }

  async function handleSubmit() {
    if (!validateStep(currentStep)) return;

    const lote = getLoteAtivo();
    if (!lote || !evento) {
      setError("Não há lote disponível para inscrição");
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const token = localStorage.getItem("token");
      if (!token) {
        router.push(`/login?redirect=/eventos/${params.slug}/inscricao`);
        return;
      }

      const payload = {
        eventoId: evento.id,
        categoriaId: formData.categoriaId,
        loteId: lote.id,
        nomeAtleta: formData.nomeAtleta,
        cpf: formData.cpf.replace(/\D/g, ""),
        email: formData.email,
        telefone: formData.telefone.replace(/\D/g, ""),
        dataNascimento: formData.dataNascimento,
        sexo: formData.sexo,
        cidade: formData.cidade,
        estado: formData.estado,
        equipe: formData.equipe || undefined,
        pcd: formData.pcd,
        tipoPcd: formData.pcd ? formData.tipoPcd : undefined,
        tamanhoKit: evento.possuiKit ? formData.tamanhoKit : undefined,
        tempoEstimado: formData.tempoEstimado || undefined,
        cupomCodigo: formData.cupomCodigo || undefined,
      };

      const response = await fetch("http://localhost:4000/api/inscricoes", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (response.ok) {
        // Redirect to confirmation page or my inscriptions
        router.push(`/atleta/inscricoes/${data.inscricao.id}?nova=true`);
      } else {
        setError(data.error || "Erro ao criar inscrição");
      }
    } catch (error) {
      console.error("Erro ao criar inscrição:", error);
      setError("Erro ao processar inscrição. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 animate-spin text-[#ed7424]" />
      </div>
    );
  }

  if (!evento) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50">
        <Ticket className="w-16 h-16 text-slate-300 mb-4" />
        <h1 className="text-2xl font-bold text-slate-900 mb-2">Evento não encontrado</h1>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold rounded-xl"
        >
          <ArrowLeft className="w-5 h-5" />
          Voltar para Home
        </Link>
      </div>
    );
  }

  const loteAtivo = getLoteAtivo();
  const categoriaSelecionada = getCategoriaSelecionada();
  const valorFinal = calcularValorFinal();

  if (!loteAtivo) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-4">
        <AlertCircle className="w-16 h-16 text-yellow-500 mb-4" />
        <h1 className="text-2xl font-bold text-slate-900 mb-2 text-center">Inscrições não disponíveis</h1>
        <p className="text-slate-500 mb-6 text-center">Não há lotes disponíveis para este evento no momento.</p>
        <Link
          href={`/eventos/${evento.slug}`}
          className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold rounded-xl"
        >
          <ArrowLeft className="w-5 h-5" />
          Voltar para o Evento
        </Link>
      </div>
    );
  }

  const steps = [
    { id: 1, name: "Dados Pessoais", icon: User },
    { id: 2, name: "Categoria", icon: Trophy },
    ...(evento.possuiKit ? [{ id: 3, name: "Kit", icon: Ticket }] : []),
    { id: evento.possuiKit ? 4 : 3, name: "Confirmar", icon: CheckCircle },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <Link
              href={`/eventos/${evento.slug}`}
              className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div className="flex-1">
              <h1 className="text-lg font-bold text-slate-900 line-clamp-1">{evento.titulo}</h1>
              <div className="flex items-center gap-3 text-sm text-slate-500">
                <span className="flex items-center gap-1">
                  <Calendar className="w-4 h-4" />
                  {formatDate(evento.dataEvento)}
                </span>
                <span className="flex items-center gap-1">
                  <MapPin className="w-4 h-4" />
                  {evento.cidade}/{evento.estado}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Progress Steps */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            {steps.map((step, index) => {
              const Icon = step.icon;
              const isCompleted = currentStep > step.id;
              const isCurrent = currentStep === step.id;

              return (
                <div key={step.id} className="flex items-center">
                  <div className="flex flex-col items-center">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                        isCompleted
                          ? "bg-emerald-500 text-white"
                          : isCurrent
                          ? "bg-[#ed7424] text-white"
                          : "bg-slate-200 text-slate-500"
                      }`}
                    >
                      {isCompleted ? <Check className="w-5 h-5" /> : <Icon className="w-5 h-5" />}
                    </div>
                    <span
                      className={`text-xs mt-1 font-medium hidden sm:block ${
                        isCurrent ? "text-[#ed7424]" : "text-slate-500"
                      }`}
                    >
                      {step.name}
                    </span>
                  </div>
                  {index < steps.length - 1 && (
                    <div
                      className={`w-12 sm:w-20 h-1 mx-2 rounded ${
                        currentStep > step.id ? "bg-emerald-500" : "bg-slate-200"
                      }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Form Content */}
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Form */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              {/* Error Alert */}
              {error && (
                <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                  <p className="text-red-700 text-sm">{error}</p>
                </div>
              )}

              {/* Step 1: Dados Pessoais */}
              {currentStep === 1 && (
                <div className="space-y-6">
                  <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                    <User className="w-6 h-6 text-[#ed7424]" />
                    Dados Pessoais
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Nome Completo *
                      </label>
                      <input
                        type="text"
                        name="nomeAtleta"
                        value={formData.nomeAtleta}
                        onChange={handleInputChange}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424]"
                        placeholder="Seu nome completo"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        CPF *
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          name="cpf"
                          value={formData.cpf}
                          onChange={handleInputChange}
                          className={`w-full px-4 py-3 pr-12 bg-slate-50 border rounded-xl text-slate-900 focus:outline-none focus:ring-1 ${
                            formData.cpf.replace(/\D/g, "").length === 11
                              ? validarCPF(formData.cpf)
                                ? "border-emerald-300 focus:border-emerald-500 focus:ring-emerald-500"
                                : "border-red-300 focus:border-red-500 focus:ring-red-500"
                              : "border-slate-200 focus:border-[#ed7424] focus:ring-[#ed7424]"
                          }`}
                          placeholder="000.000.000-00"
                        />
                        {formData.cpf.replace(/\D/g, "").length === 11 && (
                          <div className="absolute right-3 top-1/2 -translate-y-1/2">
                            {validarCPF(formData.cpf) ? (
                              <CheckCircle className="w-5 h-5 text-emerald-500" />
                            ) : (
                              <XCircle className="w-5 h-5 text-red-500" />
                            )}
                          </div>
                        )}
                      </div>
                      {formData.cpf.replace(/\D/g, "").length === 11 && !validarCPF(formData.cpf) && (
                        <p className="text-sm text-red-600 mt-1">CPF inválido</p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Email *
                      </label>
                      <input
                        type="email"
                        name="email"
                        value={formData.email}
                        onChange={handleInputChange}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424]"
                        placeholder="seu@email.com"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Telefone *
                      </label>
                      <input
                        type="tel"
                        name="telefone"
                        value={formData.telefone}
                        onChange={handleInputChange}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424]"
                        placeholder="(00) 00000-0000"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Data de Nascimento *
                      </label>
                      <input
                        type="date"
                        name="dataNascimento"
                        value={formData.dataNascimento}
                        onChange={handleInputChange}
                        max={new Date().toISOString().split("T")[0]}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424]"
                      />
                      {formData.dataNascimento && (
                        <p className="text-sm text-slate-500 mt-1">
                          Idade: <span className="font-semibold text-slate-700">{calcularIdade(formData.dataNascimento)} anos</span>
                          {isIdoso(formData.dataNascimento) && (
                            <span className="ml-2 text-emerald-600">(Idoso 60+)</span>
                          )}
                          {isMenorDeIdade(formData.dataNascimento) && (
                            <span className="ml-2 text-red-600">(Menor de idade)</span>
                          )}
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Sexo *
                      </label>
                      <select
                        name="sexo"
                        value={formData.sexo}
                        onChange={handleInputChange}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424]"
                      >
                        <option value="">Selecione</option>
                        <option value="M">Masculino</option>
                        <option value="F">Feminino</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Cidade *
                      </label>
                      <input
                        type="text"
                        name="cidade"
                        value={formData.cidade}
                        onChange={handleInputChange}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424]"
                        placeholder="Sua cidade"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Estado *
                      </label>
                      <select
                        name="estado"
                        value={formData.estado}
                        onChange={handleInputChange}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424]"
                      >
                        <option value="">Selecione</option>
                        {estadosBrasileiros.map((uf) => (
                          <option key={uf} value={uf}>
                            {uf}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Equipe/Assessoria (opcional)
                      </label>
                      <input
                        type="text"
                        name="equipe"
                        value={formData.equipe}
                        onChange={handleInputChange}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424]"
                        placeholder="Nome da equipe ou assessoria"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="flex items-center gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          name="pcd"
                          checked={formData.pcd}
                          onChange={handleInputChange}
                          className="w-5 h-5 text-[#ed7424] border-slate-300 rounded focus:ring-[#ed7424]"
                        />
                        <span className="text-sm text-slate-700">
                          Sou Pessoa com Deficiência (PCD)
                        </span>
                      </label>
                    </div>

                    {formData.pcd && (
                      <div className="sm:col-span-2">
                        <label className="block text-sm font-medium text-slate-700 mb-1">
                          Tipo de Deficiência
                        </label>
                        <input
                          type="text"
                          name="tipoPcd"
                          value={formData.tipoPcd}
                          onChange={handleInputChange}
                          className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424]"
                          placeholder="Descreva sua deficiência"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Step 2: Categoria */}
              {currentStep === 2 && (
                <div className="space-y-6">
                  <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                    <Trophy className="w-6 h-6 text-[#ed7424]" />
                    Escolha sua Categoria
                  </h2>

                  <div className="space-y-3">
                    {evento.categorias.map((categoria) => {
                      const vagasRestantes = categoria.vagasTotal
                        ? categoria.vagasTotal - categoria.vagasOcupadas
                        : null;
                      const esgotada = categoria.vagasTotal
                        ? categoria.vagasOcupadas >= categoria.vagasTotal
                        : false;
                      const selected = formData.categoriaId === categoria.id;

                      return (
                        <label
                          key={categoria.id}
                          className={`block p-4 rounded-xl border-2 cursor-pointer transition-all ${
                            esgotada
                              ? "border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed"
                              : selected
                              ? "border-[#ed7424] bg-orange-50"
                              : "border-slate-200 hover:border-slate-300"
                          }`}
                        >
                          <div className="flex items-start gap-4">
                            <input
                              type="radio"
                              name="categoriaId"
                              value={categoria.id}
                              checked={selected}
                              disabled={esgotada}
                              onChange={handleInputChange}
                              className="mt-1 w-5 h-5 text-[#ed7424] border-slate-300 focus:ring-[#ed7424]"
                            />
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="font-bold text-slate-900">{categoria.nome}</span>
                                <span className="px-2 py-0.5 bg-[#ed7424]/10 text-[#ed7424] text-sm font-semibold rounded-full">
                                  {categoria.distancia}
                                </span>
                                {esgotada && (
                                  <span className="px-2 py-0.5 bg-red-100 text-red-600 text-sm font-semibold rounded-full">
                                    Esgotado
                                  </span>
                                )}
                              </div>
                              {categoria.descricao && (
                                <p className="text-sm text-slate-500 mb-2">{categoria.descricao}</p>
                              )}
                              <div className="flex flex-wrap gap-3 text-sm text-slate-500">
                                <span>{categoria.genero}</span>
                                {categoria.idadeMinima && (
                                  <span>Idade mín: {categoria.idadeMinima} anos</span>
                                )}
                                {vagasRestantes !== null && (
                                  <span className={vagasRestantes < 10 ? "text-orange-600 font-medium" : ""}>
                                    {vagasRestantes} vagas restantes
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>

                  {/* Tempo estimado */}
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Tempo Estimado de Prova (opcional)
                    </label>
                    <input
                      type="text"
                      name="tempoEstimado"
                      value={formData.tempoEstimado}
                      onChange={handleInputChange}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424]"
                      placeholder="Ex: 45:00, 1:30:00"
                    />
                    <p className="text-xs text-slate-500 mt-1">
                      Informe seu tempo estimado para ajudar na organização das largadas
                    </p>
                  </div>
                </div>
              )}

              {/* Step 3: Kit (se possuiKit) */}
              {currentStep === 3 && evento.possuiKit && (
                <div className="space-y-6">
                  <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                    <Ticket className="w-6 h-6 text-[#ed7424]" />
                    Kit do Atleta
                  </h2>

                  {evento.descricaoKit && (
                    <div className="p-4 bg-slate-50 rounded-xl">
                      <p className="text-sm text-slate-600">{evento.descricaoKit}</p>
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-3">
                      Tamanho da Camiseta *
                    </label>
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-3">
                      {evento.tamanhosDisponiveis.map((tamanho) => (
                        <label
                          key={tamanho}
                          className={`flex items-center justify-center p-4 rounded-xl border-2 cursor-pointer transition-all font-bold ${
                            formData.tamanhoKit === tamanho
                              ? "border-[#ed7424] bg-orange-50 text-[#ed7424]"
                              : "border-slate-200 hover:border-slate-300 text-slate-700"
                          }`}
                        >
                          <input
                            type="radio"
                            name="tamanhoKit"
                            value={tamanho}
                            checked={formData.tamanhoKit === tamanho}
                            onChange={handleInputChange}
                            className="sr-only"
                          />
                          {tamanho}
                        </label>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Step Final: Confirmar */}
              {currentStep === totalSteps && (
                <div className="space-y-6">
                  <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                    <CheckCircle className="w-6 h-6 text-[#ed7424]" />
                    Confirmar Inscrição
                  </h2>

                  {/* Resumo do Atleta */}
                  <div className="p-4 bg-slate-50 rounded-xl space-y-2">
                    <h3 className="font-semibold text-slate-900 mb-3">Dados do Atleta</h3>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <span className="text-slate-500">Nome:</span>
                      <span className="text-slate-900 font-medium">{formData.nomeAtleta}</span>
                      <span className="text-slate-500">CPF:</span>
                      <span className="text-slate-900 font-medium">{formData.cpf}</span>
                      <span className="text-slate-500">Email:</span>
                      <span className="text-slate-900 font-medium">{formData.email}</span>
                      <span className="text-slate-500">Telefone:</span>
                      <span className="text-slate-900 font-medium">{formData.telefone}</span>
                      <span className="text-slate-500">Cidade:</span>
                      <span className="text-slate-900 font-medium">{formData.cidade}/{formData.estado}</span>
                      {formData.equipe && (
                        <>
                          <span className="text-slate-500">Equipe:</span>
                          <span className="text-slate-900 font-medium">{formData.equipe}</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Resumo da Inscrição */}
                  <div className="p-4 bg-slate-50 rounded-xl space-y-2">
                    <h3 className="font-semibold text-slate-900 mb-3">Inscrição</h3>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <span className="text-slate-500">Categoria:</span>
                      <span className="text-slate-900 font-medium">
                        {categoriaSelecionada?.nome} - {categoriaSelecionada?.distancia}
                      </span>
                      <span className="text-slate-500">Lote:</span>
                      <span className="text-slate-900 font-medium">{loteAtivo.nome}</span>
                      {evento.possuiKit && formData.tamanhoKit && (
                        <>
                          <span className="text-slate-500">Kit:</span>
                          <span className="text-slate-900 font-medium">Tamanho {formData.tamanhoKit}</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Cupom de Desconto */}
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Cupom de Desconto (opcional)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        name="cupomCodigo"
                        value={formData.cupomCodigo}
                        onChange={handleInputChange}
                        className="flex-1 px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 uppercase focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424]"
                        placeholder="Digite o cupom"
                      />
                      <button
                        type="button"
                        onClick={validarCupom}
                        disabled={validandoCupom || !formData.cupomCodigo.trim()}
                        className="px-4 py-3 bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold rounded-xl transition-colors disabled:opacity-50"
                      >
                        {validandoCupom ? (
                          <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                          "Aplicar"
                        )}
                      </button>
                    </div>
                    {cupomAplicado && (
                      <p className="text-sm text-emerald-600 mt-2 flex items-center gap-1">
                        <CheckCircle className="w-4 h-4" />
                        Cupom {cupomAplicado.codigo} aplicado: -{formatCurrency(cupomAplicado.desconto)}
                      </p>
                    )}
                  </div>

                  {/* Termos */}
                  <div className="p-4 bg-yellow-50 border border-yellow-200 rounded-xl">
                    <p className="text-sm text-yellow-800">
                      Ao confirmar sua inscrição, você declara que está ciente e aceita o regulamento do evento.
                      A inscrição estará confirmada após a confirmação do pagamento.
                    </p>
                  </div>
                </div>
              )}

              {/* Navigation Buttons */}
              <div className="flex justify-between mt-8 pt-6 border-t border-slate-200">
                {currentStep > 1 ? (
                  <button
                    type="button"
                    onClick={prevStep}
                    className="inline-flex items-center gap-2 px-6 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition-colors"
                  >
                    <ArrowLeft className="w-5 h-5" />
                    Voltar
                  </button>
                ) : (
                  <div />
                )}

                {currentStep < totalSteps ? (
                  <button
                    type="button"
                    onClick={nextStep}
                    className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold rounded-xl shadow-lg shadow-orange-500/30 hover:shadow-orange-500/50 transition-all"
                  >
                    Continuar
                    <ArrowRight className="w-5 h-5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-emerald-500 to-emerald-600 text-white font-semibold rounded-xl shadow-lg shadow-emerald-500/30 hover:shadow-emerald-500/50 transition-all disabled:opacity-50"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Processando...
                      </>
                    ) : (
                      <>
                        <CheckCircle className="w-5 h-5" />
                        Confirmar Inscrição
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Sidebar - Resumo */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 sticky top-32">
              <h3 className="text-lg font-bold text-slate-900 mb-4">Resumo</h3>

              <div className="space-y-4">
                {/* Evento */}
                <div className="pb-4 border-b border-slate-100">
                  <p className="text-sm text-slate-500 mb-1">Evento</p>
                  <p className="font-semibold text-slate-900">{evento.titulo}</p>
                  <p className="text-sm text-slate-500">{formatDate(evento.dataEvento)}</p>
                </div>

                {/* Categoria */}
                {categoriaSelecionada && (
                  <div className="pb-4 border-b border-slate-100">
                    <p className="text-sm text-slate-500 mb-1">Categoria</p>
                    <p className="font-semibold text-slate-900">
                      {categoriaSelecionada.nome} - {categoriaSelecionada.distancia}
                    </p>
                  </div>
                )}

                {/* Kit */}
                {evento.possuiKit && formData.tamanhoKit && (
                  <div className="pb-4 border-b border-slate-100">
                    <p className="text-sm text-slate-500 mb-1">Kit</p>
                    <p className="font-semibold text-slate-900">Tamanho {formData.tamanhoKit}</p>
                  </div>
                )}

                {/* Preço */}
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">{loteAtivo.nome}</span>
                    <span className="text-slate-900">
                      {formatCurrency(formData.pcd && loteAtivo.valorPcd ? loteAtivo.valorPcd : loteAtivo.valor)}
                    </span>
                  </div>

                  {cupomAplicado && (
                    <div className="flex justify-between text-sm text-emerald-600">
                      <span>Desconto ({cupomAplicado.codigo})</span>
                      <span>-{formatCurrency(cupomAplicado.desconto)}</span>
                    </div>
                  )}

                  <div className="flex justify-between pt-2 border-t border-slate-100">
                    <span className="font-bold text-slate-900">Total</span>
                    <span className="text-2xl font-extrabold text-[#ed7424]">
                      {formatCurrency(valorFinal)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
