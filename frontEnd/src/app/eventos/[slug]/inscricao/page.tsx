"use client";

import { useEffect, useState, useCallback, Suspense } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { apiFetch, API_BASE } from "@/lib/api";
import Loading from "@/app/loading";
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
  Copy,
  QrCode,
  RefreshCw,
  Mail,
  X,
  Receipt,
} from "lucide-react";
import { CartaoForm } from "@/components/pagamento/CartaoForm";
import Tds3Modal from "@/components/pagamento/Tds3Modal";

interface Categoria {
  id: string;
  nome: string;
  descricao: string | null;
  distancia: string;
  tipo: string;
  valor: number; // em centavos
  vagasTotal: number | null;
  vagasOcupadas: number;
  idadeMinima: number | null;
  idadeMaxima: number | null;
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
  kitImagemUrl: string | null;
  tamanhosDisponiveis: string[];
  localRetirada: string | null;
  dataRetiradaInicio: string | null;
  dataRetiradaFim: string | null;
  horarioRetirada: string | null;
  informacoesEntregaKit: string | null;
  idadeMinima: number;
  permiteIdoso: boolean;
  categorias: Categoria[];
  regulamento: string;
}

interface FormData {
  nomeAtleta: string;
  cpf: string;
  email: string;
  telefone: string;
  dataNascimento: string;
  sexo: "M" | "F" | "";
  cidade: string;
  estado: string;
  pcd: boolean;
  tipoPcd: string;
  categoriaId: string;
  tamanhoKit: string;
  cupomCodigo: string;
  tempoEstimado: string;
  equipe: string;
  senha: string;
}

interface Inscricao {
  id: string;
  status: string;
  valorFinal: number;
  reservaExpiraEm: string;
}

interface TamanhoItem {
  id: string;
  nome: string;
  ordem: number;
}

interface ItemKit {
  id: string;
  nome: string;
  descricao: string | null;
  temTamanhos: boolean;
  preco: number | null; // null = incluso; valor em centavos = opcional pago
  tamanhos: TamanhoItem[];
}

interface KitGrupo {
  id: string;
  nome: string;
  itens: ItemKit[];
}

interface PagamentoPix {
  id: string;
  status: string;
  pixQrCode: string | null;
  pixQrCodeBase64: string | null;
  pixCopiaECola: string | null;
  vencimento: string;
  valorCentavos: number;
}

const estadosBrasileiros = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA",
  "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN",
  "RS", "RO", "RR", "SC", "SP", "SE", "TO"
];

function validarCPF(cpf: string): boolean {
  const cpfLimpo = cpf.replace(/\D/g, "");
  if (cpfLimpo.length !== 11) return false;
  if (/^(\d)\1+$/.test(cpfLimpo)) return false;

  let soma = 0;
  for (let i = 0; i < 9; i++) {
    soma += parseInt(cpfLimpo.charAt(i)) * (10 - i);
  }
  let resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== parseInt(cpfLimpo.charAt(9))) return false;

  soma = 0;
  for (let i = 0; i < 10; i++) {
    soma += parseInt(cpfLimpo.charAt(i)) * (11 - i);
  }
  resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== parseInt(cpfLimpo.charAt(10))) return false;

  return true;
}

function calcularIdade(dataNascimento: string): number {
  if (!dataNascimento) return 0;
  const hoje = new Date();
  const nascimento = new Date(dataNascimento);
  let idade = hoje.getFullYear() - nascimento.getFullYear();
  const mesAtual = hoje.getMonth();
  const mesNascimento = nascimento.getMonth();
  if (mesAtual < mesNascimento || (mesAtual === mesNascimento && hoje.getDate() < nascimento.getDate())) {
    idade--;
  }
  return idade;
}

function isIdoso(dataNascimento: string): boolean {
  return calcularIdade(dataNascimento) >= 60;
}

function isMenorDeIdade(dataNascimento: string): boolean {
  return calcularIdade(dataNascimento) < 18;
}

function InscricaoPageContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [evento, setEvento] = useState<Evento | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [kitsData, setKitsData] = useState<KitGrupo[]>([]);
  // kitSelecoes: { [itemId]: tamanhoNome | "" }
  const [kitSelecoes, setKitSelecoes] = useState<Record<string, string>>({});
  // extrasSelecao: { [itemId]: boolean } — só para itens com preco !== null
  const [extrasSelecao, setExtrasSelecao] = useState<Record<string, boolean>>({});
  const initialStep = Number(searchParams.get("step")) || 1;
  const [currentStep, setCurrentStep] = useState(initialStep);
  const [error, setError] = useState<string | null>(null);
  const [isDuplicataError, setIsDuplicataError] = useState(false);
  const [duplicataInscricaoId, setDuplicataInscricaoId] = useState<string | null>(null);
  const [cupomAplicado, setCupomAplicado] = useState<{ codigo: string; desconto: number } | null>(null);
  const [validandoCupom, setValidandoCupom] = useState(false);

  // Estados do pagamento
  const [inscricao, setInscricao] = useState<Inscricao | null>(null);
  const [pagamentoPix, setPagamentoPix] = useState<PagamentoPix | null>(null);
  const [metodoPagamento, setMetodoPagamento] = useState<"PIX" | "CARTAO">("PIX");
  const [gerandoPix, setGerandoPix] = useState(false);
  const [pixFalhou, setPixFalhou] = useState(false);
  const [pixRetryEmail, setPixRetryEmail] = useState<string | null>(null);
  const [inscricaoIdParaRetry, setInscricaoIdParaRetry] = useState<string | null>(null);
  const [retryandoPix, setRetryandoPix] = useState(false);
  const [verificandoPagamento, setVerificandoPagamento] = useState(false);
  const [pixCopiado, setPixCopiado] = useState(false);
  const [paginaIniciadaEm] = useState<Date>(() => new Date());
  const [tempoRestante, setTempoRestante] = useState<string>("");
  const [mostrarFormCartao, setMostrarFormCartao] = useState(false);
  const [pagamentoCartaoErro, setPagamentoCartaoErro] = useState<string | null>(null);
  const [tds3, setTds3] = useState<{ pagamentoId: string; externalResourceUrl: string; creq: string } | null>(null);
  const [magicLinkEnviado, setMagicLinkEnviado] = useState(false);
  const [aceitouRegulamento, setAceitouRegulamento] = useState(false);
  const [aceitouSaude, setAceitouSaude] = useState(false);
  const [modalRegulamento, setModalRegulamento] = useState(false);

  const [formData, setFormData] = useState<FormData>({
    nomeAtleta: "",
    cpf: "",
    email: "",
    telefone: "",
    dataNascimento: "",
    sexo: "",
    cidade: "",
    estado: "",
    pcd: false,
    tipoPcd: "",
    categoriaId: "",
    tamanhoKit: "",
    cupomCodigo: "",
    tempoEstimado: "",
    equipe: "",
    senha: "",
  });

  // Steps: 1=Dados, 2=Categoria, 3=Kit(se tiver), 4=Pagamento, 5=Confirmado
  const totalSteps = evento?.possuiKit ? 5 : 4;
  const stepPagamento = evento?.possuiKit ? 4 : 3;
  const stepConfirmado = evento?.possuiKit ? 5 : 4;

  useEffect(() => {
    if (params.slug) {
      // Fetch evento e userData em PARALELO — reduz tempo de carregamento
      Promise.all([fetchEvento(), loadUserData()]);
    }
  }, [params.slug]);

  // Timer de 8 minutos desde o carregamento da página
  useEffect(() => {
    const expiracao = new Date(paginaIniciadaEm.getTime() + 8 * 60 * 1000);
    const interval = setInterval(() => {
      const diff = expiracao.getTime() - Date.now();
      if (diff <= 0) {
        clearInterval(interval);
        router.push(`/eventos/${params.slug}`);
        return;
      }
      const minutos = Math.floor(diff / 60000);
      const segundos = Math.floor((diff % 60000) / 1000);
      setTempoRestante(`${minutos}:${segundos.toString().padStart(2, "0")}`);
    }, 1000);
    return () => clearInterval(interval);
  }, [paginaIniciadaEm]);

  // Polling para verificar status do pagamento
  useEffect(() => {
    if (currentStep !== stepPagamento || !pagamentoPix?.id) return;

    const interval = setInterval(async () => {
      try {
        // Usar fetch direto (não apiFetch) para evitar redirect de 401 em guest users
        const response = await fetch(`${API_BASE}/pagamentos/${pagamentoPix.id}`, {
          credentials: "include",
        });

        if (response.status === 403) {
          clearInterval(interval);
          await fetch(`${API_BASE}/auth/logout`, { method: "POST", credentials: "include" });
          router.push("/login");
          return;
        }

        if (response.ok) {
          const data = await response.json();
          if (data.pagamento.status === "APROVADO") {
            // Pagamento aprovado! Ir para confirmação
            setCurrentStep(stepConfirmado);
            clearInterval(interval);
          }
        }
      } catch (error) {
        console.error("Erro ao verificar pagamento:", error);
      }
    }, 5000); // Verifica a cada 5 segundos

    return () => clearInterval(interval);
  }, [currentStep, stepPagamento, stepConfirmado, pagamentoPix?.id]);

  async function fetchEvento() {
    // Cache sessionStorage: se o user veio da página de detalhe, reutiliza os dados
    try {
      const cacheKey = `cp_evento_${params.slug}`;
      const cached = sessionStorage.getItem(cacheKey);
      if (cached) {
        const { data, expiresAt } = JSON.parse(cached);
        if (Date.now() < expiresAt) {
          setEvento(data.evento);
          if (data.evento?.id && data.evento?.possuiKit) {
            fetch(`${API_BASE}/kits/evento/${data.evento.id}`)
              .then(r => r.ok ? r.json() : { kits: [] })
              .then(d => {
                const kits: KitGrupo[] = d.kits ?? [];
                setKitsData(kits);
                const inicial: Record<string, string> = {};
                const inicialExtras: Record<string, boolean> = {};
                kits.forEach(k => k.itens.forEach(item => {
                  if (item.preco === null) { inicial[item.id] = ""; }
                  else { inicialExtras[item.id] = false; }
                }));
                setKitSelecoes(inicial);
                setExtrasSelecao(inicialExtras);
              })
              .catch(() => { });
          }
          setLoading(false);
          return;
        }
      }
    } catch { }

    try {
      const response = await fetch(`${API_BASE}/eventos/${params.slug}`);
      if (response.ok) {
        const data = await response.json();
        setEvento(data.evento);

        // Salva no sessionStorage por 5 minutos para reutilização
        try {
          sessionStorage.setItem(`cp_evento_${params.slug}`, JSON.stringify({
            data,
            expiresAt: Date.now() + 5 * 60 * 1000,
          }));
        } catch { }

        // Fetch kit items for this event if it has a kit
        if (data.evento?.id && data.evento?.possuiKit) {
          fetch(`${API_BASE}/kits/evento/${data.evento.id}`)
            .then(r => r.ok ? r.json() : { kits: [] })
            .then(d => {
              const kits: KitGrupo[] = d.kits ?? [];
              setKitsData(kits);
              // Pre-initialize selections for required items
              const inicial: Record<string, string> = {};
              const inicialExtras: Record<string, boolean> = {};
              kits.forEach(k => k.itens.forEach(item => {
                if (item.preco === null) {
                  inicial[item.id] = "";
                } else {
                  inicialExtras[item.id] = false;
                }
              }));
              setKitSelecoes(inicial);
              setExtrasSelecao(inicialExtras);
            })
            .catch(() => { });
        }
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
      const response = await apiFetch("/usuarios/me");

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
    setError(null);

    try {
      const categoriaAtual = getCategoriaSelecionada();
      const valorBase = categoriaAtual ? categoriaAtual.valor : 0;

      const response = await apiFetch("/cupons/validar", {
        method: "POST",
        body: JSON.stringify({
          codigo: formData.cupomCodigo.toUpperCase(),
          eventoId: evento?.id,
          valorInscricao: valorBase,
        }),
      });

      const data = await response.json();

      if (response.ok && data.valido) {
        setCupomAplicado({
          codigo: data.cupom.codigo,
          desconto: data.cupom.valorDesconto,
        });
      } else {
        setError(data.error || "Cupom inválido");
        setCupomAplicado(null);
      }
    } catch (error) {
      setError("Erro ao validar cupom");
      setCupomAplicado(null);
    } finally {
      setValidandoCupom(false);
    }
  }

  function removerCupom() {
    setCupomAplicado(null);
    setFormData((prev) => ({ ...prev, cupomCodigo: "" }));
  }

  function getCategoriaSelecionada(): Categoria | null {
    if (!evento) return null;
    return evento.categorias.find((c) => c.id === formData.categoriaId) || null;
  }

  function calcularSubtotal(): number {
    const categoria = getCategoriaSelecionada();
    if (!categoria) return 0;
    let valor = categoria.valor;
    const valorExtras = kitsData
      .flatMap(k => k.itens)
      .filter(i => i.preco !== null && extrasSelecao[i.id])
      .reduce((acc, i) => acc + (i.preco ?? 0), 0);
    valor += valorExtras;
    if (cupomAplicado) {
      valor = Math.max(0, valor - cupomAplicado.desconto);
    }
    return valor;
  }

  function calcularValorFinal(): number {
    const subtotal = calcularSubtotal();
    return subtotal + Math.ceil(subtotal * 0.10);
  }

  function validateStep(step: number): boolean {
    setError(null);
    setIsDuplicataError(false);

    if (step === 1) {
      if (!formData.nomeAtleta.trim() || formData.nomeAtleta.length < 3) {
        setError("Nome deve ter pelo menos 3 caracteres");
        return false;
      }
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
      const idade = calcularIdade(formData.dataNascimento);
      if (evento && evento.idadeMinima && idade < evento.idadeMinima) {
        setError(`Idade mínima para este evento é ${evento.idadeMinima} anos. Sua idade: ${idade} anos.`);
        return false;
      }
      if (isMenorDeIdade(formData.dataNascimento)) {
        setError("É necessário ter pelo menos 18 anos para se inscrever.");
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
      if (formData.senha.length < 6) {
        setError("A senha deve ter pelo menos 6 caracteres");
        return false;
      }
      if (!aceitouRegulamento) {
        setError("Você precisa aceitar o regulamento para continuar.");
        return false;
      }
      if (!aceitouSaude) {
        setError("Você precisa confirmar que está apto(a) de saúde para participar.");
        return false;
      }
    }

    if (step === 2) {
      if (!formData.categoriaId) {
        setError("Selecione uma categoria");
        return false;
      }
      const categoria = getCategoriaSelecionada();
      if (categoria && formData.dataNascimento) {
        const idade = calcularIdade(formData.dataNascimento);
        if (categoria.idadeMinima && idade < categoria.idadeMinima) {
          setError(`Esta categoria exige idade mínima de ${categoria.idadeMinima} anos.`);
          return false;
        }
        if (categoria.idadeMaxima && idade > categoria.idadeMaxima) {
          setError(`Esta categoria exige idade máxima de ${categoria.idadeMaxima} anos.`);
          return false;
        }
        if (categoria.tipo === 'SENIOR' && !isIdoso(formData.dataNascimento)) {
          setError("Você não pode se inscrever nessa modalidade");
          return false;
        }
      }
    }

    if (step === 3 && evento?.possuiKit) {
      if (kitsData.length > 0) {
        for (const grupo of kitsData) {
          for (const item of grupo.itens) {
            if (item.preco === null) {
              // Item incluso: tamanho obrigatório se tiver opções
              if (item.temTamanhos && item.tamanhos.length > 0 && !kitSelecoes[item.id]) {
                setError(`Selecione o tamanho para: ${item.nome}`);
                return false;
              }
            } else {
              // Extra opcional: tamanho obrigatório apenas se selecionado
              if (extrasSelecao[item.id] && item.temTamanhos && item.tamanhos.length > 0 && !kitSelecoes[item.id]) {
                setError(`Selecione o tamanho para o extra: ${item.nome}`);
                return false;
              }
            }
          }
        }
      } else {
        if (!formData.tamanhoKit) {
          setError("Selecione o tamanho do kit");
          return false;
        }
      }
    }

    return true;
  }

  // Auxiliar para UX de preço riscado (Total pré-cupom + taxa)
  const calcularValorComTaxa = useCallback(() => {
    let valor = calcularSubtotal();
    if (valor > 0) {
      valor += Math.ceil(valor * 0.10);
    }
    return valor;
  }, [calcularSubtotal]);

  async function nextStep() {
    if (!validateStep(currentStep)) return;

    if (currentStep === 1) {
      setSubmitting(true);
      try {
        const res = await fetch(`${API_BASE}/auth/verificar-senha`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: formData.email, senha: formData.senha, cpf: formData.cpf.replace(/\D/g, "") }),
        });
        if (!res.ok) {
          const data = await res.json();
          if (data.code === "SENHA_INCORRETA") {
            setError("Senha incorreta para este email. Use a senha da sua conta existente.");
          } else if (data.code === "USE_MAGIC_LINK") {
            setError("Esta conta usa acesso por link. Acesse a página de login e solicite um novo link.");
          } else if (data.code === "CPF_DUPLICADO") {
            setError("Este CPF já está cadastrado com outro email. Use o email e senha da sua conta existente.");
          } else {
            setError(data.error || "Não foi possível verificar os dados. Tente novamente.");
          }
          return;
        }
      } catch {
        // Erro de rede: deixa passar, o backend vai rejeitar no pagamento se necessário
      } finally {
        setSubmitting(false);
      }

      // Verificar inscrição duplicada antes de avançar
      if (evento?.id) {
        try {
          const checkRes = await fetch(
            `${API_BASE}/inscricoes/check-duplicata?eventoId=${evento.id}&email=${encodeURIComponent(formData.email)}`
          );
          if (checkRes.ok) {
            const checkData = await checkRes.json();
            if (checkData.duplicata) {
              setIsDuplicataError(true);
              setDuplicataInscricaoId(checkData.inscricaoId ?? null);
              if (checkData.status === "CONFIRMADA" || checkData.status === "AGUARDANDO_CONFIRMACAO") {
                setError("Você já está inscrito neste evento.");
              } else {
                setError("Você já possui um pagamento pendente para este evento.");
              }
              return;
            }
          }
        } catch {
          // Erro de rede: deixa passar
        }
      }
    }

    setCurrentStep((prev) => Math.min(prev + 1, totalSteps));
  }

  function prevStep() {
    setCurrentStep((prev) => Math.max(prev - 1, 1));
    setError(null);
  }

  async function criarInscricaoEGerarPix() {
    if (!evento) return;

    setSubmitting(true);
    setError(null);

    try {
      // Build kit selections payload
      const kitSelecoesList = kitsData.length > 0
        ? Object.entries(kitSelecoes)
          .filter(([, v]) => v !== undefined)
          .map(([itemId, tamanho]) => ({ itemId, tamanho: tamanho || null }))
        : undefined;

      // Build extras payload (optional paid items)
      const extrasList = kitsData
        .flatMap(k => k.itens)
        .filter(i => i.preco !== null && extrasSelecao[i.id])
        .map(i => ({ itemId: i.id, tamanho: kitSelecoes[i.id] || undefined }));

      // 1. Criar inscrição (reservar vaga)
      const payload = {
        eventoId: evento.id,
        categoriaId: formData.categoriaId,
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
        // Structured kit selections (new format)
        kitSelecoes: evento.possuiKit && kitSelecoesList ? kitSelecoesList : undefined,
        // Legacy single-size field (fallback)
        tamanhoKit: evento.possuiKit && kitsData.length === 0 ? formData.tamanhoKit : undefined,
        kitId: evento.possuiKit && kitsData.length > 0 ? kitsData[0].id : undefined,
        tempoEstimado: formData.tempoEstimado || undefined,
        cupomCodigo: formData.cupomCodigo || undefined,
        senha: formData.senha,
        extras: extrasList.length > 0 ? extrasList : undefined,
        iniciadoEm: paginaIniciadaEm.toISOString(),
      };

      const guestResponse = await fetch(`${API_BASE}/inscricoes/guest`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const guestData = await guestResponse.json();

      if (!guestResponse.ok) {
        if (guestData.code === "PIX_FALHOU") {
          // Inscrição criada mas PIX falhou após 3 tentativas no backend
          // Avançar para tela de pagamento e mostrar botão de retry
          setInscricao({
            id: guestData.inscricaoId,
            status: "PENDENTE_PAGAMENTO",
            valorFinal: 0,
            reservaExpiraEm: guestData.reservaExpiraEm,
          });
          setInscricaoIdParaRetry(guestData.inscricaoId);
          setPixRetryEmail(formData.email);
          setPixFalhou(true);
          setCurrentStep(stepPagamento);
          setSubmitting(false);
          return;
        }
        if (guestData.code === "SENHA_INCORRETA") {
          setError("Senha incorreta para este email. Caso tenha esquecido, acesse a página de login para redefinir.");
        } else if (guestData.code === "USE_MAGIC_LINK") {
          setError("Esta conta usa acesso por link. Acesse a página de login e solicite um novo link.");
        } else {
          setError(guestData.error || "Erro ao criar inscrição");
        }
        setSubmitting(false);
        return;
      }

      setInscricao({
        id: guestData.inscricaoId,
        status: "PENDENTE_PAGAMENTO",
        valorFinal: guestData.pix.valorCentavos,
        reservaExpiraEm: guestData.reservaExpiraEm,
      });

      setPagamentoPix({
        id: guestData.pix.id,
        status: "PENDENTE",
        pixQrCode: guestData.pix.qrCode,
        pixQrCodeBase64: guestData.pix.qrCodeBase64,
        pixCopiaECola: guestData.pix.copiaECola,
        vencimento: guestData.pix.vencimento,
        valorCentavos: guestData.pix.valorCentavos,
      });

      setMagicLinkEnviado(true);
      setCurrentStep(stepPagamento);

    } catch (error) {
      console.error("Erro:", error);
      setError("Erro ao processar. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  }

  async function copiarCodigoPix() {
    if (pagamentoPix?.pixCopiaECola) {
      await navigator.clipboard.writeText(pagamentoPix.pixCopiaECola);
      setPixCopiado(true);
      setTimeout(() => setPixCopiado(false), 3000);
    }
  }

  async function retryGerarPix() {
    if (!inscricaoIdParaRetry || !pixRetryEmail) return;
    setRetryandoPix(true);

    try {
      const res = await fetch(`${API_BASE}/inscricoes/guest/retry-pix`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ inscricaoId: inscricaoIdParaRetry, email: pixRetryEmail }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError("Não foi possível gerar o PIX. Aguarde alguns instantes e tente novamente.");
        return;
      }

      setPagamentoPix({
        id: data.pix.id,
        status: "PENDENTE",
        pixQrCode: data.pix.qrCode,
        pixQrCodeBase64: data.pix.qrCodeBase64,
        pixCopiaECola: data.pix.copiaECola,
        vencimento: data.pix.vencimento,
        valorCentavos: data.pix.valorCentavos,
      });
      setPixFalhou(false);
      setError(null);
    } catch {
      setError("Erro de conexão. Verifique sua internet e tente novamente.");
    } finally {
      setRetryandoPix(false);
    }
  }

  async function criarInscricaoParaCartao(): Promise<string | null> {
    if (!evento) return null;

    try {
      const kitSelecoesList = kitsData.length > 0
        ? Object.entries(kitSelecoes)
          .filter(([, v]) => v !== undefined)
          .map(([itemId, tamanho]) => ({ itemId, tamanho: tamanho || null }))
        : undefined;

      const extrasListCartao = kitsData
        .flatMap(k => k.itens)
        .filter(i => i.preco !== null && extrasSelecao[i.id])
        .map(i => ({ itemId: i.id, tamanho: kitSelecoes[i.id] || undefined }));

      const payload = {
        eventoId: evento.id,
        categoriaId: formData.categoriaId,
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
        kitSelecoes: evento.possuiKit && kitSelecoesList ? kitSelecoesList : undefined,
        tamanhoKit: evento.possuiKit && kitsData.length === 0 ? formData.tamanhoKit : undefined,
        kitId: evento.possuiKit && kitsData.length > 0 ? kitsData[0].id : undefined,
        tempoEstimado: formData.tempoEstimado || undefined,
        cupomCodigo: formData.cupomCodigo || undefined,
        extras: extrasListCartao.length > 0 ? extrasListCartao : undefined,
        iniciadoEm: paginaIniciadaEm.toISOString(),
      };

      const inscricaoResponse = await apiFetch("/inscricoes", {
        method: "POST",
        body: JSON.stringify(payload),
      });

      const inscricaoData = await inscricaoResponse.json();

      if (!inscricaoResponse.ok) {
        setError(inscricaoData.error || "Erro ao criar inscrição");
        return null;
      }

      setInscricao(inscricaoData.inscricao);
      return inscricaoData.inscricao.id;
    } catch (error) {
      console.error("Erro:", error);
      setError("Erro ao processar. Tente novamente.");
      return null;
    }
  }

  async function handlePagamentoCartao(cardToken: string, parcelas: number) {
    setPagamentoCartaoErro(null);
    setSubmitting(true);

    try {
      // Se não tem inscrição ainda, cria primeiro
      let inscricaoId = inscricao?.id;
      if (!inscricaoId) {
        inscricaoId = (await criarInscricaoParaCartao()) ?? undefined;
        if (!inscricaoId) {
          setSubmitting(false);
          return;
        }
      }

      // Processa o pagamento com cartão
      const response = await apiFetch("/pagamentos/cartao", {
        method: "POST",
        body: JSON.stringify({
          inscricaoId,
          token: cardToken,
          parcelas,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setPagamentoCartaoErro(data.error || "Erro ao processar pagamento");
        return;
      }

      if (data.sucesso) {
        setCurrentStep(stepConfirmado);
      } else if (data.pendingChallenge) {
        // 3DS requerido pelo banco — abre o modal de autenticação
        setTds3({
          pagamentoId: data.pagamentoId,
          externalResourceUrl: data.externalResourceUrl,
          creq: data.creq,
        });
      } else {
        setPagamentoCartaoErro(data.mensagem || "Pagamento não aprovado. Tente novamente.");
      }
    } catch (error) {
      console.error("Erro:", error);
      setPagamentoCartaoErro("Erro ao processar pagamento. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  }

  async function aguardarConfirmacao3DS(pagamentoId: string) {
    // Polling a cada 3s por até 5 minutos
    const MAX_TENTATIVAS = 100;
    for (let i = 0; i < MAX_TENTATIVAS; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      try {
        const res = await apiFetch(`/pagamentos/${pagamentoId}`);
        if (!res.ok) continue;
        const data = await res.json();
        if (data.status === "APROVADO") {
          setTds3(null);
          setCurrentStep(stepConfirmado);
          return;
        }
        if (["RECUSADO", "CANCELADO", "EXPIRADO"].includes(data.status)) {
          setTds3(null);
          setPagamentoCartaoErro("Autenticação não concluída. Tente novamente.");
          return;
        }
      } catch {
        // continua polling
      }
    }
    setTds3(null);
    setPagamentoCartaoErro("Tempo de autenticação esgotado. Tente novamente.");
  }

  function iniciarPagamentoCartao() {
    setMostrarFormCartao(true);
    setPagamentoCartaoErro(null);
  }

  function cancelarPagamentoCartao() {
    setMostrarFormCartao(false);
    setPagamentoCartaoErro(null);
  }

  async function verificarPagamentoManual() {
    if (!pagamentoPix?.id) return;
    setVerificandoPagamento(true);

    try {
      // Usar fetch direto para evitar redirect de 401 em guest users
      const response = await fetch(`${API_BASE}/pagamentos/${pagamentoPix.id}`, {
        credentials: "include",
      });

      if (response.status === 403) {
        await fetch(`${API_BASE}/auth/logout`, { method: "POST", credentials: "include" });
        router.push("/login");
        return;
      }

      if (response.ok) {
        const data = await response.json();
        if (data.pagamento.status === "APROVADO") {
          setCurrentStep(stepConfirmado);
        } else {
          setError("Pagamento ainda não confirmado. Aguarde alguns instantes.");
        }
      } else {
        setError("Pagamento ainda não confirmado. Aguarde alguns instantes.");
      }
    } catch (error) {
      setError("Erro ao verificar pagamento");
    } finally {
      setVerificandoPagamento(false);
    }
  }

  if (loading) return <Loading />;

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

  const categoriaSelecionada = getCategoriaSelecionada();
  const valorFinal = calcularValorFinal();
  const todosItensKit = kitsData.flatMap(k => k.itens);
  const extrasAtivos = todosItensKit.filter(i => i.preco !== null && extrasSelecao[i.id]);
  const valorExtrasTotal = extrasAtivos.reduce((acc, i) => acc + (i.preco ?? 0), 0);

  const steps = [
    { id: 1, name: "Dados Pessoais", icon: User },
    { id: 2, name: "Categoria", icon: Trophy },
    ...(evento.possuiKit ? [{ id: 3, name: "Kit", icon: Ticket }] : []),
    { id: stepPagamento, name: "Pagamento", icon: CreditCard },
    { id: stepConfirmado, name: "Confirmado", icon: CheckCircle },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Modal 3DS */}
      {tds3 && (
        <Tds3Modal
          externalResourceUrl={tds3.externalResourceUrl}
          creq={tds3.creq}
          onSuccess={() => aguardarConfirmacao3DS(tds3.pagamentoId)}
          onFailure={() => {
            setTds3(null);
            setPagamentoCartaoErro("Autenticação não concluída. Tente novamente.");
          }}
          onClose={() => {
            setTds3(null);
            setPagamentoCartaoErro("Autenticação cancelada. Tente novamente.");
          }}
        />
      )}

      {/* Modal Regulamento */}
      {modalRegulamento && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setModalRegulamento(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-900">Regulamento</h3>
              <button onClick={() => setModalRegulamento(false)} className="p-1 text-slate-400 hover:text-slate-600 transition-colors">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto whitespace-pre-wrap text-slate-700 text-sm leading-relaxed">
              {evento?.regulamento || "Regulamento não disponível."}
            </div>
            <div className="p-4 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => { setAceitouRegulamento(true); setModalRegulamento(false); }}
                className="px-5 py-2.5 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold rounded-xl text-sm shadow-lg shadow-orange-500/25 hover:shadow-orange-500/40 transition-all"
              >
                Li e aceito o regulamento
              </button>
            </div>
          </div>
        </div>
      )}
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
                      className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${isCompleted
                        ? "bg-emerald-500 text-white"
                        : isCurrent
                          ? "bg-[#ed7424] text-white"
                          : "bg-slate-200 text-slate-500"
                        }`}
                    >
                      {isCompleted ? <Check className="w-5 h-5" /> : <Icon className="w-5 h-5" />}
                    </div>
                    <span
                      className={`text-xs mt-1 font-medium hidden sm:block ${isCurrent ? "text-[#ed7424]" : "text-slate-500"
                        }`}
                    >
                      {step.name}
                    </span>
                  </div>
                  {index < steps.length - 1 && (
                    <div
                      className={`w-8 sm:w-16 h-1 mx-1 sm:mx-2 rounded ${currentStep > step.id ? "bg-emerald-500" : "bg-slate-200"
                        }`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Badge: Vaga reservada (Mobile) */}
      {tempoRestante && tempoRestante !== "Expirado" && currentStep < stepConfirmado && (
        <div className="flex lg:hidden justify-center -mt-3.5 relative z-10 mb-2">
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs sm:text-sm font-bold px-4 py-1.5 rounded-full shadow-sm flex items-center gap-2">
            <Clock className="w-4 h-4 shrink-0 text-emerald-600 animate-pulse" />
            <span>Sua vaga está garantida por: <span className="tabular-nums font-black text-emerald-800">{tempoRestante}</span></span>
          </div>
        </div>
      )}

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
                  <div className="text-red-700 text-sm">
                    <p>{error}</p>
                    {isDuplicataError && (
                      <Link
                        href={duplicataInscricaoId ? `/atleta/inscricoes/${duplicataInscricaoId}` : "/atleta/inscricoes"}
                        className="inline-block mt-2 font-semibold underline hover:text-red-900"
                      >
                        {duplicataInscricaoId ? "Ver pagamento pendente →" : "Ver minhas inscrições →"}
                      </Link>
                    )}
                  </div>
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
                      <label className="block text-sm font-medium text-slate-700 mb-1">Nome Completo</label>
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
                      <label className="block text-sm font-medium text-slate-700 mb-1">CPF</label>
                      <div className="relative">
                        <input
                          type="text"
                          name="cpf"
                          value={formData.cpf}
                          onChange={handleInputChange}
                          className={`w-full px-4 py-3 pr-12 bg-slate-50 border rounded-xl text-slate-900 focus:outline-none focus:ring-1 ${formData.cpf.replace(/\D/g, "").length === 11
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
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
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
                      <label className="block text-sm font-medium text-slate-700 mb-1">Telefone</label>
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
                      <label className="block text-sm font-medium text-slate-700 mb-1">Data de Nascimento</label>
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
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Sexo</label>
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
                      <label className="block text-sm font-medium text-slate-700 mb-1">Cidade</label>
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
                      <label className="block text-sm font-medium text-slate-700 mb-1">Estado</label>
                      <select
                        name="estado"
                        value={formData.estado}
                        onChange={handleInputChange}
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424]"
                      >
                        <option value="">Selecione</option>
                        {estadosBrasileiros.map((uf) => (
                          <option key={uf} value={uf}>{uf}</option>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="block text-sm font-medium text-slate-700 mb-1">
                        Senha <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="password"
                        name="senha"
                        value={formData.senha}
                        onChange={handleInputChange}
                        placeholder="Crie uma senha para acessar sua conta"
                        className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424]"
                      />
                      <div className="flex items-center justify-between mt-1">
                        <p className="text-xs text-slate-400">
                          Ainda não tem conta? Sem problemas, preencha os dados que uma será criada para você.
                        </p>
                        <Link
                          href={`/forgot-password${formData.email ? `?email=${encodeURIComponent(formData.email)}` : ""}`}
                          className="text-xs text-[#ed7424] hover:underline whitespace-nowrap ml-3"
                          tabIndex={-1}
                        >
                          Esqueci minha senha
                        </Link>
                      </div>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="flex items-center gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={aceitouRegulamento}
                          onChange={(e) => setAceitouRegulamento(e.target.checked)}
                          className="w-5 h-5 text-[#ed7424] border-slate-300 rounded focus:ring-[#ed7424]"
                        />
                        <span className="text-sm text-slate-700">Li e concordo com o regulamento da corrida</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setModalRegulamento(true)}
                        className="mt-1 ml-8 text-xs text-blue-600 hover:text-blue-800 hover:underline"
                      >
                        Clique aqui e leia o regulamento
                      </button>
                    </div>

                    <div className="sm:col-span-2">
                      <label className="flex items-center gap-3 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={aceitouSaude}
                          onChange={(e) => setAceitouSaude(e.target.checked)}
                          className="w-5 h-5 text-[#ed7424] border-slate-300 rounded focus:ring-[#ed7424]"
                        />
                        <span className="text-sm text-slate-700">Estou apto(a) de saúde para participar deste evento</span>
                      </label>
                    </div>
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
                      const vagasRestantes = categoria.vagasTotal ? categoria.vagasTotal - categoria.vagasOcupadas : null;
                      const esgotada = categoria.vagasTotal ? categoria.vagasOcupadas >= categoria.vagasTotal : false;
                      const selected = formData.categoriaId === categoria.id;

                      // Formatação requintada para Km e Pcd
                      const formatText = (text: string) => text.replace(/KM/gi, 'Km').replace(/PCD/gi, 'Pcd');

                      return (
                        <label
                          key={categoria.id}
                          className={`block p-5 rounded-2xl border transition-all duration-300 cursor-pointer relative overflow-hidden group ${esgotada
                            ? "border-slate-100 bg-slate-50/50 opacity-60 cursor-not-allowed"
                            : selected
                              ? "border-[#ed7424] bg-orange-50/30 shadow-sm shadow-orange-900/5 ring-1 ring-orange-200"
                              : "border-slate-200 hover:border-[#ed7424]/50 hover:shadow-md hover:shadow-slate-200/50 bg-white"
                            }`}
                        >
                          <div className="flex items-start gap-5">
                            <div className={`mt-1 flex items-center justify-center w-5 h-5 rounded-full border-2 transition-colors ${selected ? "border-[#ed7424] bg-[#ed7424]" : "border-slate-300 group-hover:border-[#ed7424]/50"
                              }`}>
                              {selected && <div className="w-2 h-2 bg-white rounded-full" />}
                            </div>

                            <input
                              type="radio"
                              name="categoriaId"
                              value={categoria.id}
                              checked={selected}
                              disabled={esgotada}
                              onChange={handleInputChange}
                              className="sr-only"
                            />

                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-3 mb-1.5 flex-wrap">
                                <span className={`text-lg font-bold tracking-tight ${selected ? "text-[#ed7424]" : "text-slate-900"}`}>
                                  {formatText(categoria.nome)}
                                </span>
                                {esgotada && (
                                  <span className="px-2.5 py-0.5 bg-red-50 text-red-600 text-[11px] font-bold uppercase tracking-wider rounded-md border border-red-100">
                                    Esgotado
                                  </span>
                                )}
                              </div>

                              {categoria.descricao && (
                                <p className="text-sm text-slate-500 mb-0 leading-relaxed border-l-2 border-slate-100 pl-3">
                                  {formatText(categoria.descricao)}
                                </p>
                              )}
                            </div>

                            <div className="text-right shrink-0 flex flex-col items-end">
                              <span className={`text-xl font-extrabold ${selected ? "text-[#ed7424]" : "text-slate-900"}`}>
                                {formatCurrency(categoria.valor)}
                              </span>
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Step 3: Kit */}
              {currentStep === 3 && evento.possuiKit && (
                <div className="space-y-6">
                  <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                    <Ticket className="w-6 h-6 text-[#ed7424]" />
                    Kit do Atleta
                  </h2>

                  {evento.kitImagemUrl && (
                    <div className="rounded-2xl overflow-hidden border border-slate-100 shadow-sm">
                      <img
                        src={evento.kitImagemUrl}
                        alt="Kit do Atleta"
                        className="w-full object-cover"
                      />
                    </div>
                  )}

                  {evento.descricaoKit && (
                    <div className="p-4 bg-slate-50 rounded-xl">
                      <p className="text-sm text-slate-600">{evento.descricaoKit}</p>
                    </div>
                  )}

                  {(evento.localRetirada || evento.dataRetiradaInicio || evento.horarioRetirada || evento.informacoesEntregaKit) && (
                    <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4 shadow-sm">
                      <p className="text-xs font-extrabold text-slate-400 uppercase tracking-widest flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-slate-300" />
                        Retirada do Kit
                      </p>
                      <div className="space-y-3">
                        {evento.localRetirada && (
                          <div className="flex items-start gap-3 text-slate-700">
                            <span className="font-medium">{evento.localRetirada}</span>
                          </div>
                        )}
                        {(evento.dataRetiradaInicio || evento.dataRetiradaFim) && (
                          <div className="flex items-start gap-2 text-sm text-slate-600">
                            <Calendar className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                            <span>
                              {evento.dataRetiradaInicio && new Date(evento.dataRetiradaInicio).toLocaleDateString("pt-BR", { timeZone: "UTC", day: "2-digit", month: "long", year: "numeric" })}
                              {evento.dataRetiradaInicio && evento.dataRetiradaFim && " até "}
                              {evento.dataRetiradaFim && new Date(evento.dataRetiradaFim).toLocaleDateString("pt-BR", { timeZone: "UTC", day: "2-digit", month: "long", year: "numeric" })}
                            </span>
                          </div>
                        )}
                        {evento.horarioRetirada && (
                          <div className="flex items-start gap-2 text-sm text-slate-600">
                            <Clock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                            <span>{evento.horarioRetirada}</span>
                          </div>
                        )}
                        {evento.informacoesEntregaKit && (
                          <div className="flex items-start gap-2 text-sm text-slate-600 mt-2 bg-slate-50 p-3 rounded-xl border border-slate-100">
                            <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                            <span className="whitespace-pre-line leading-relaxed">{evento.informacoesEntregaKit}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* ── Structured kit items from API ─────────────── */}
                  {kitsData.length > 0 ? (
                    <div className="space-y-6">
                      {/* Itens inclusos */}
                      {(() => {
                        const itensInclusos = kitsData.flatMap(k => k.itens).filter(i => i.preco === null);
                        return itensInclusos.length > 0 ? (
                          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                            <p className="text-[11px] font-extrabold text-slate-400 uppercase tracking-widest mb-4">Itens do Kit Base</p>
                            <div className="space-y-5">
                              {itensInclusos.map((item, idx) => (
                                <div key={item.id} className={idx !== 0 ? "pt-5 border-t border-slate-100" : ""}>
                                  <div className="flex items-start gap-3 mb-3">
                                    <div className="w-1.5 h-1.5 rounded-full bg-slate-300/80 mt-2 shrink-0" />
                                    <div>
                                      <p className="font-bold text-slate-900 leading-snug">{item.nome}</p>
                                      {item.descricao && (
                                        <p className="text-sm text-slate-500 mt-1 leading-relaxed">{item.descricao}</p>
                                      )}
                                    </div>
                                  </div>
                                  {item.temTamanhos && item.tamanhos.length > 0 ? (
                                    <div className="ml-5 mt-4">
                                      <p className="text-xs font-semibold text-slate-500 mb-2.5 uppercase tracking-wide">Selecione o tamanho</p>
                                      <div className="flex flex-wrap gap-2">
                                        {item.tamanhos.slice().sort((a, b) => a.ordem - b.ordem).map(t => (
                                          <button
                                            key={t.id}
                                            type="button"
                                            onClick={() => setKitSelecoes(prev => ({ ...prev, [item.id]: t.nome }))}
                                            className={`min-w-[48px] h-10 px-3 rounded-lg border font-bold text-sm transition-all focus:outline-none ${kitSelecoes[item.id] === t.nome ? "border-[#ed7424] bg-orange-50 text-[#ed7424] ring-1 ring-orange-200" : "border-slate-200 hover:border-slate-300 text-slate-700 bg-white"}`}
                                          >{t.nome}</button>
                                        ))}
                                      </div>
                                    </div>
                                  ) : (
                                    <p className="ml-5 text-[11px] uppercase tracking-wide font-bold text-emerald-600/90 flex items-center gap-1.5 mt-2">
                                      <Check className="w-3.5 h-3.5" /> Incluso
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : null;
                      })()}

                      {/* Extras opcionais */}
                      {(() => {
                        const itensExtras = kitsData.flatMap(k => k.itens).filter(i => i.preco !== null);
                        return itensExtras.length > 0 ? (
                          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
                            <p className="text-[11px] font-extrabold text-slate-400 uppercase tracking-widest mb-4">Turbine sua Experiência (Opcionais)</p>
                            <div className="space-y-4">
                              {itensExtras.map(item => {
                                const selecionado = extrasSelecao[item.id] ?? false;
                                return (
                                  <div
                                    key={item.id}
                                    className={`rounded-xl border p-5 transition-all duration-300 cursor-pointer relative overflow-hidden group ${selecionado
                                      ? "border-[#ed7424] bg-orange-50/30 ring-1 ring-[#ed7424]/20 shadow-sm"
                                      : "border-slate-200 hover:border-[#ed7424]/40 hover:shadow-md bg-white"
                                      }`}
                                    onClick={() => setExtrasSelecao(prev => ({ ...prev, [item.id]: !selecionado }))}
                                  >
                                    <div className="flex items-start justify-between gap-4">
                                      <div className="flex items-start gap-4">
                                        <div className={`mt-1 flex items-center justify-center w-5 h-5 rounded border transition-colors ${selecionado ? "border-[#ed7424] bg-[#ed7424]" : "border-slate-300 group-hover:border-[#ed7424]/50"
                                          }`}>
                                          {selecionado && <Check className="w-3.5 h-3.5 text-white" strokeWidth={3} />}
                                        </div>
                                        <div>
                                          <p className={`font-bold transition-colors ${selecionado ? "text-[#ed7424]" : "text-slate-900"}`}>{item.nome}</p>
                                          {item.descricao && (
                                            <p className="text-sm text-slate-500 mt-1 leading-relaxed">{item.descricao}</p>
                                          )}
                                        </div>
                                      </div>
                                      <span className={`text-lg font-extrabold shrink-0 mix-blend-multiply ${selecionado ? "text-[#ed7424]" : "text-slate-900"}`}>
                                        + {formatCurrency(item.preco ?? 0)}
                                      </span>
                                    </div>

                                    {selecionado && item.temTamanhos && item.tamanhos.length > 0 && (
                                      <div className="mt-5 ml-9 pt-4 border-t border-slate-200/60" onClick={e => e.stopPropagation()}>
                                        <p className="text-xs font-semibold text-slate-500 mb-2.5 uppercase tracking-wide">Selecione o tamanho</p>
                                        <div className="flex flex-wrap gap-2">
                                          {item.tamanhos.slice().sort((a, b) => a.ordem - b.ordem).map(t => (
                                            <button
                                              key={t.id}
                                              type="button"
                                              onClick={() => setKitSelecoes(prev => ({ ...prev, [item.id]: t.nome }))}
                                              className={`min-w-[48px] h-10 px-3 rounded-lg border font-bold text-sm transition-all focus:outline-none ${kitSelecoes[item.id] === t.nome ? "border-[#ed7424] bg-[#ed7424] text-white shadow-md shadow-orange-500/20" : "border-slate-200 hover:border-slate-300 text-slate-700 bg-white"}`}
                                            >{t.nome}</button>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        ) : null;
                      })()}
                    </div>
                  ) : (
                    /* ── Legacy fallback: single size field ─────── */
                    <div>
                      <label className="block text-sm font-medium text-slate-700 mb-3">
                        Tamanho da Camiseta
                      </label>
                      <div className="grid grid-cols-4 sm:grid-cols-6 gap-3">
                        {evento.tamanhosDisponiveis.map((tamanho) => (
                          <label
                            key={tamanho}
                            className={`flex items-center justify-center p-4 rounded-xl border-2 cursor-pointer transition-all font-bold ${formData.tamanhoKit === tamanho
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
                  )}
                </div>
              )}

              {/* Step Pagamento */}
              {currentStep === stepPagamento && (
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                      <CreditCard className="w-6 h-6 text-[#ed7424]" />
                      Pagamento
                    </h2>
                    {inscricao && tempoRestante && tempoRestante !== "Expirado" && (
                      <div className="flex items-center gap-2 px-3 py-1.5 bg-orange-100 text-orange-700 rounded-full text-sm font-medium">
                        <Clock className="w-4 h-4" />
                        Reserva expira em: {tempoRestante}
                      </div>
                    )}
                  </div>

                  {/* Se ainda não iniciou pagamento, mostrar seleção de método */}
                  {!inscricao && (
                    <>
                      {/* Seleção de método */}
                      <div className="grid grid-cols-2 gap-4">
                        <label
                          className={`relative flex flex-col p-5 rounded-2xl border transition-all duration-300 cursor-pointer overflow-hidden group ${metodoPagamento === "PIX"
                            ? "border-[#ed7424] bg-orange-50/30 ring-1 ring-[#ed7424]/20 shadow-sm"
                            : "border-slate-200 hover:border-[#ed7424]/40 hover:shadow-md bg-white"
                            }`}
                        >
                          <input
                            type="radio"
                            name="metodoPagamento"
                            value="PIX"
                            checked={metodoPagamento === "PIX"}
                            onChange={() => setMetodoPagamento("PIX")}
                            className="sr-only"
                          />
                          <div className="absolute top-4 right-4">
                            <div className={`w-5 h-5 rounded-full border-2 transition-colors flex items-center justify-center ${metodoPagamento === "PIX" ? "border-[#ed7424] bg-[#ed7424]" : "border-slate-300 group-hover:border-[#ed7424]/50"
                              }`}>
                              {metodoPagamento === "PIX" && <div className="w-2 h-2 bg-white rounded-full" />}
                            </div>
                          </div>
                          <QrCode strokeWidth={1.5} className={`w-8 h-8 mb-4 transition-colors ${metodoPagamento === "PIX" ? "text-[#ed7424]" : "text-slate-400 group-hover:text-slate-600"}`} />
                          <p className={`font-bold text-lg tracking-tight mb-1 transition-colors ${metodoPagamento === "PIX" ? "text-[#ed7424]" : "text-slate-900"}`}>Pix</p>
                          <p className="text-sm text-slate-500 font-medium">Aprovação imediata</p>
                        </label>

                        <label
                          className={`relative flex flex-col p-5 rounded-2xl border transition-all duration-300 cursor-pointer overflow-hidden group ${metodoPagamento === "CARTAO"
                            ? "border-[#ed7424] bg-orange-50/30 ring-1 ring-[#ed7424]/20 shadow-sm"
                            : "border-slate-200 hover:border-[#ed7424]/40 hover:shadow-md bg-white"
                            }`}
                        >
                          <input
                            type="radio"
                            name="metodoPagamento"
                            value="CARTAO"
                            checked={metodoPagamento === "CARTAO"}
                            onChange={() => setMetodoPagamento("CARTAO")}
                            className="sr-only"
                          />
                          <div className="absolute top-4 right-4">
                            <div className={`w-5 h-5 rounded-full border-2 transition-colors flex items-center justify-center ${metodoPagamento === "CARTAO" ? "border-[#ed7424] bg-[#ed7424]" : "border-slate-300 group-hover:border-[#ed7424]/50"
                              }`}>
                              {metodoPagamento === "CARTAO" && <div className="w-2 h-2 bg-white rounded-full" />}
                            </div>
                          </div>
                          <CreditCard strokeWidth={1.5} className={`w-8 h-8 mb-4 transition-colors ${metodoPagamento === "CARTAO" ? "text-[#ed7424]" : "text-slate-400 group-hover:text-slate-600"}`} />
                          <p className={`font-bold text-lg tracking-tight mb-1 transition-colors ${metodoPagamento === "CARTAO" ? "text-[#ed7424]" : "text-slate-900"}`}>Cartão de Crédito</p>
                          <p className="text-sm text-slate-500 font-medium">Até 12x sem juros</p>
                        </label>
                      </div>

                      {/* Resumo antes de confirmar */}
                      <div className="p-6 bg-slate-50/80 rounded-2xl border border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-6">
                        <div className="space-y-1.5 flex-1 min-w-0">
                          <p className="text-[11px] font-extrabold text-slate-400 uppercase tracking-widest mb-2">Confirme sua Vaga</p>
                          <div className="flex items-center gap-2">
                            <User className="w-4 h-4 text-slate-400" />
                            <span className="text-slate-900 font-medium text-sm truncate">{formData.nomeAtleta}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Trophy className="w-4 h-4 text-slate-400" />
                            <span className="text-slate-600 font-medium text-sm truncate">
                              {categoriaSelecionada?.nome} - {categoriaSelecionada?.distancia}
                            </span>
                          </div>
                        </div>
                        <div className="pt-4 md:pt-0 md:pl-6 md:border-l border-slate-200/60 text-left md:text-right shrink-0">
                          <p className="text-sm text-slate-500 mb-0.5">Total a pagar</p>
                          <p className="text-3xl font-extrabold text-[#ed7424] tracking-tight">{formatCurrency(valorFinal)}</p>
                        </div>
                      </div>

                      {/* Aviso de reserva */}
                      <div className="flex items-start gap-4 p-5 bg-orange-50/50 rounded-2xl border border-orange-100/50">
                        <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center shrink-0">
                          <Clock className="w-5 h-5 text-orange-600" />
                        </div>
                        <div>
                          <p className="font-bold text-slate-800 mb-1 leading-snug">Sua vaga está congelada por 15 minutos</p>
                          <p className="text-sm text-slate-600 leading-relaxed">
                            Após clicar no botão de pagamento abaixo, seu lugar e kit estarão garantidos pelo tempo do contador aguardando o processamento do pagamento.
                          </p>
                        </div>
                      </div>

                      {/* Botão de iniciar pagamento */}
                      {metodoPagamento === "PIX" && (
                        <button
                          onClick={criarInscricaoEGerarPix}
                          disabled={submitting}
                          className="w-full py-4 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-bold rounded-xl shadow-lg shadow-orange-500/30 hover:shadow-orange-500/50 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                        >
                          {submitting ? (
                            <>
                              <Loader2 className="w-5 h-5 animate-spin" />
                              Gerando PIX...
                            </>
                          ) : (
                            <>
                              <QrCode className="w-5 h-5" />
                              Pagar com PIX - {formatCurrency(valorFinal)}
                            </>
                          )}
                        </button>
                      )}

                      {metodoPagamento === "CARTAO" && !mostrarFormCartao && (
                        <>
                          {pagamentoCartaoErro && (
                            <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3 mb-4">
                              <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                              <p className="text-red-700 text-sm">{pagamentoCartaoErro}</p>
                            </div>
                          )}
                          <button
                            onClick={iniciarPagamentoCartao}
                            disabled={submitting}
                            className="w-full py-4 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-bold rounded-xl shadow-lg shadow-orange-500/30 hover:shadow-orange-500/50 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                          >
                            <CreditCard className="w-5 h-5" />
                            Pagar com Cartão - {formatCurrency(valorFinal)}
                          </button>
                        </>
                      )}

                      {metodoPagamento === "CARTAO" && mostrarFormCartao && (
                        <CartaoForm
                          valorCentavos={valorFinal}
                          cpf={formData.cpf.replace(/\D/g, "")}
                          nomeCompleto={formData.nomeAtleta}
                          onSubmit={handlePagamentoCartao}
                          onCancel={cancelarPagamentoCartao}
                          disabled={submitting}
                        />
                      )}
                    </>
                  )}

                  {/* PIX falhou - botão de retry */}
                  {inscricao && pixFalhou && !pagamentoPix && (
                    <div className="space-y-4">
                      <div className="flex items-start gap-4 p-5 bg-amber-50 rounded-2xl border border-amber-200">
                        <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center shrink-0">
                          <AlertCircle className="w-5 h-5 text-amber-600" />
                        </div>
                        <div>
                          <p className="font-bold text-slate-800 mb-1">Sua inscrição foi reservada!</p>
                          <p className="text-sm text-slate-600 leading-relaxed">
                            Houve uma instabilidade ao gerar o PIX. Sua vaga está garantida — clique abaixo para gerar o código de pagamento.
                          </p>
                        </div>
                      </div>

                      {error && (
                        <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3">
                          <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                          <p className="text-red-700 text-sm">{error}</p>
                        </div>
                      )}

                      <button
                        onClick={retryGerarPix}
                        disabled={retryandoPix}
                        className="w-full py-4 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-bold rounded-xl shadow-lg shadow-orange-500/30 hover:shadow-orange-500/50 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                      >
                        {retryandoPix ? (
                          <>
                            <Loader2 className="w-5 h-5 animate-spin" />
                            Gerando PIX...
                          </>
                        ) : (
                          <>
                            <QrCode className="w-5 h-5" />
                            Gerar código PIX
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {/* PIX gerado - aguardando pagamento */}
                  {inscricao && pagamentoPix && (
                    <div className="space-y-4">
                      <div className="p-6 bg-slate-50 rounded-xl text-center">
                        {pagamentoPix.pixQrCodeBase64 ? (
                          <img
                            src={`data:image/png;base64,${pagamentoPix.pixQrCodeBase64}`}
                            alt="QR Code PIX"
                            className="w-48 h-48 mx-auto mb-4 rounded-lg"
                          />
                        ) : (
                          <div className="w-48 h-48 mx-auto mb-4 bg-slate-200 rounded-lg flex items-center justify-center">
                            <QrCode className="w-16 h-16 text-slate-400" />
                          </div>
                        )}
                        <p className="text-sm text-slate-600 mb-4">
                          Escaneie o QR Code acima ou copie o código PIX abaixo
                        </p>

                        {pagamentoPix.pixCopiaECola && (
                          <div className="relative">
                            <input
                              type="text"
                              readOnly
                              value={pagamentoPix.pixCopiaECola}
                              className="w-full px-4 py-3 pr-24 bg-white border border-slate-200 rounded-xl text-slate-700 text-sm"
                            />
                            <button
                              onClick={copiarCodigoPix}
                              className="absolute right-2 top-1/2 -translate-y-1/2 px-4 py-1.5 bg-[#ed7424] text-white text-sm font-medium rounded-lg hover:bg-[#de5a1a] transition-colors flex items-center gap-1"
                            >
                              {pixCopiado ? (
                                <>
                                  <Check className="w-4 h-4" />
                                  Copiado!
                                </>
                              ) : (
                                <>
                                  <Copy className="w-4 h-4" />
                                  Copiar
                                </>
                              )}
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl">
                        <div className="flex items-start gap-3">
                          <Loader2 className="w-5 h-5 text-emerald-600 animate-spin flex-shrink-0 mt-0.5" />
                          <div>
                            <p className="text-emerald-800 font-medium">Aguardando pagamento...</p>
                            <p className="text-emerald-600 text-sm">
                              Após o pagamento, sua inscrição será confirmada automaticamente.
                            </p>
                          </div>
                        </div>
                      </div>

                      {magicLinkEnviado && (
                        <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl">
                          <div className="flex items-start gap-3">
                            <Mail className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                            <div>
                              <p className="text-blue-800 font-medium">Link de acesso enviado!</p>
                              <p className="text-blue-600 text-sm">
                                Enviamos um link para <strong>{formData.email}</strong> para você acompanhar sua inscrição.
                              </p>
                            </div>
                          </div>
                        </div>
                      )}

                      <button
                        onClick={verificarPagamentoManual}
                        disabled={verificandoPagamento}
                        className="w-full py-3 border border-slate-200 rounded-xl text-slate-700 font-medium hover:bg-slate-50 transition-colors flex items-center justify-center gap-2"
                      >
                        {verificandoPagamento ? (
                          <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                          <RefreshCw className="w-5 h-5" />
                        )}
                        Já paguei, verificar pagamento
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Step Confirmado */}
              {currentStep === stepConfirmado && (
                <div className="space-y-6 text-center py-8">
                  <div className="w-20 h-20 mx-auto bg-emerald-100 rounded-full flex items-center justify-center">
                    <CheckCircle className="w-12 h-12 text-emerald-500" />
                  </div>

                  <div>
                    <h2 className="text-2xl font-bold text-slate-900 mb-2">Inscrição Confirmada!</h2>
                    <p className="text-slate-600">
                      Parabéns! Sua inscrição para <strong>{evento.titulo}</strong> foi confirmada com sucesso.
                    </p>
                  </div>

                  <div className="p-4 bg-slate-50 rounded-xl text-left">
                    <h3 className="font-semibold text-slate-900 mb-3">Detalhes da Inscrição</h3>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-slate-500">Atleta:</span>
                        <span className="text-slate-900 font-medium">{formData.nomeAtleta}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">Categoria:</span>
                        <span className="text-slate-900 font-medium">
                          {categoriaSelecionada?.nome} - {categoriaSelecionada?.distancia}
                        </span>
                      </div>
                      {evento.possuiKit && formData.tamanhoKit && (
                        <div className="flex justify-between">
                          <span className="text-slate-500">Kit:</span>
                          <span className="text-slate-900 font-medium">Tamanho {formData.tamanhoKit}</span>
                        </div>
                      )}
                      <div className="flex justify-between pt-2 border-t border-slate-200">
                        <span className="text-slate-500">Valor pago:</span>
                        <span className="text-emerald-600 font-bold">{formatCurrency(valorFinal)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3 justify-center">
                    <Link
                      href="/atleta/inscricoes"
                      className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold rounded-xl"
                    >
                      Ver Minhas Inscrições
                    </Link>
                    <Link
                      href="/"
                      className="inline-flex items-center justify-center gap-2 px-6 py-3 border border-slate-200 text-slate-700 font-semibold rounded-xl hover:bg-slate-50"
                    >
                      Voltar ao Início
                    </Link>
                  </div>
                </div>
              )}

              {/* Navigation Buttons - Steps before payment */}
              {currentStep < stepPagamento && (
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

                  <button
                    type="button"
                    onClick={nextStep}
                    disabled={submitting}
                    className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold rounded-xl shadow-lg shadow-orange-500/30 hover:shadow-orange-500/50 transition-all disabled:opacity-50"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Processando...
                      </>
                    ) : currentStep === stepPagamento - 1 ? (
                      <>
                        Ir para Pagamento
                        <CreditCard className="w-5 h-5" />
                      </>
                    ) : (
                      <>
                        Continuar
                        <ArrowRight className="w-5 h-5" />
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* Navigation Buttons - Payment step (only show back if inscription not created) */}
              {currentStep === stepPagamento && !inscricao && (
                <div className="flex justify-start mt-8 pt-6 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={prevStep}
                    className="inline-flex items-center gap-2 px-6 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-xl transition-colors"
                  >
                    <ArrowLeft className="w-5 h-5" />
                    Voltar
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Sidebar - Resumo */}
          <div className="lg:col-span-1">
            <div className="bg-slate-50/50 rounded-2xl border border-slate-200 p-6 sticky top-32">
              <h3 className="text-lg font-extrabold text-slate-900 mb-6 flex items-center gap-2">
                <Receipt className="w-5 h-5 text-slate-400" />
                Resumo da Inscrição
              </h3>

              <div className="space-y-5">
                <div className="pb-5 border-b border-slate-200/60">
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-1">Evento</p>
                  <p className="font-bold text-slate-900">{evento.titulo}</p>
                  <p className="text-sm font-medium text-slate-500">{formatDate(evento.dataEvento)}</p>
                </div>

                {categoriaSelecionada && (
                  <div className="pb-5 border-b border-slate-200/60">
                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-1">Categoria</p>
                    <p className="font-bold text-slate-900">
                      {categoriaSelecionada.nome.replace(/KM/gi, 'Km').replace(/PCD/gi, 'Pcd')} <span className="font-medium text-slate-500 ml-1">• {categoriaSelecionada.distancia.replace(/KM/gi, 'Km').replace(/PCD/gi, 'Pcd')}</span>
                    </p>
                  </div>
                )}

                {evento.possuiKit && (kitsData.length > 0 ? Object.values(kitSelecoes).some(v => v) : formData.tamanhoKit) && (
                  <div className="pb-5 border-b border-slate-200/60">
                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-2">Composição do Kit</p>
                    {kitsData.length > 0 ? (
                      <div className="space-y-1.5">
                        {kitsData.map(g => g.itens.map(item => (
                          kitSelecoes[item.id] ? (
                            <div key={item.id} className="flex items-center justify-between text-sm">
                              <span className="font-medium text-slate-700">{item.nome}</span>
                              <span className="font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded">{kitSelecoes[item.id]}</span>
                            </div>
                          ) : !item.temTamanhos ? (
                            <div key={item.id} className="flex items-center text-sm font-medium text-slate-700">
                              <span className="w-1 h-1 rounded-full bg-slate-300 mr-2" />
                              {item.nome}
                            </div>
                          ) : null
                        )))}
                      </div>
                    ) : (
                      <p className="font-bold text-slate-900">Tamanho {formData.tamanhoKit}</p>
                    )}
                  </div>
                )}

                {/* Campo de Cupom */}
                {currentStep >= 2 && currentStep <= stepPagamento && (
                  <div className="pb-5 border-b border-slate-200/60">
                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-2">Cupom de Desconto</p>
                    {cupomAplicado ? (
                      <div className="flex items-center justify-between p-3.5 bg-emerald-50 border border-emerald-100/50 rounded-xl relative overflow-hidden group">
                        <div className="absolute left-0 top-0 bottom-0 w-1 bg-emerald-400" />
                        <div className="flex items-center gap-2.5">
                          <Tag className="w-4 h-4 text-emerald-600" />
                          <span className="font-bold text-emerald-700 tracking-tight">{cupomAplicado.codigo}</span>
                        </div>
                        <button
                          type="button"
                          onClick={removerCupom}
                          className="text-emerald-600/50 hover:text-emerald-600 transition-colors"
                        >
                          <XCircle className="w-5 h-5" />
                        </button>
                      </div>
                    ) : (
                      <div className="relative">
                        <input
                          type="text"
                          name="cupomCodigo"
                          value={formData.cupomCodigo}
                          onChange={handleInputChange}
                          placeholder="CUPOM"
                          className="w-full pl-4 pr-24 py-3 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424] text-sm uppercase font-medium transition-all"
                        />
                        <button
                          type="button"
                          onClick={validarCupom}
                          disabled={validandoCupom || !formData.cupomCodigo.trim()}
                          className="absolute right-1 top-1 bottom-1 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg transition-colors disabled:opacity-50 text-xs tracking-wider uppercase"
                        >
                          {validandoCupom ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            "Aplicar"
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-3">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-500 font-medium">{categoriaSelecionada?.nome.replace(/KM/gi, 'Km').replace(/PCD/gi, 'Pcd') ?? "Categoria"}</span>
                    <span className="text-slate-900 font-bold">
                      {formatCurrency(categoriaSelecionada?.valor ?? 0)}
                    </span>
                  </div>

                  {extrasAtivos.map(i => (
                    <div key={i.id} className="flex justify-between items-center text-sm">
                      <span className="flex items-center gap-2 text-slate-600 font-medium">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#ed7424]/40" />
                        <span className="truncate max-w-[140px]">{i.nome}</span>
                      </span>
                      <span className="text-slate-900 font-bold">{formatCurrency(i.preco ?? 0)}</span>
                    </div>
                  ))}

                  {cupomAplicado && (
                    <div className="flex items-center justify-between text-sm text-emerald-600 font-medium">
                      <span className="flex items-center gap-1.5">
                        <Tag className="w-3.5 h-3.5" />
                        {cupomAplicado.codigo}
                      </span>
                      <span className="font-bold">-{formatCurrency(cupomAplicado.desconto)}</span>
                    </div>
                  )}

                  {calcularSubtotal() > 0 && (
                    <div className="flex justify-between items-center text-sm font-medium">
                      <span className="text-slate-500">Taxa de serviço (10%)</span>
                      <span className="text-slate-900 font-bold">{formatCurrency(Math.ceil(calcularSubtotal() * 0.10))}</span>
                    </div>
                  )}

                  <div className="flex justify-between items-end pt-5 border-t-2 border-dashed border-slate-200 mt-2">
                    <span className="font-extrabold text-slate-900 uppercase tracking-widest text-sm mb-1">Total</span>
                    <div className="text-right">
                      {cupomAplicado && (
                        <p className="text-xs text-slate-400 line-through mb-0.5">
                          {formatCurrency(calcularValorComTaxa())}
                        </p>
                      )}
                      <span className="text-3xl font-black text-[#ed7424] tracking-tight">
                        {formatCurrency(valorFinal)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Badge: Vaga reservada (Desktop) */}
                {tempoRestante && tempoRestante !== "Expirado" && currentStep < stepConfirmado && (
                  <div className="hidden lg:flex flex-col pt-5 border-t border-slate-200/60 items-center justify-center text-center">
                    <div className="flex items-center gap-2 text-emerald-600 mb-1">
                      <Clock className="w-4 h-4 animate-pulse" />
                      <span className="text-xs font-bold uppercase tracking-widest">Reserva Garantida</span>
                    </div>
                    <span className="text-2xl tabular-nums font-black text-emerald-700 tracking-tight">{tempoRestante}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function InscricaoPage() {
  return (
    <Suspense>
      <InscricaoPageContent />
    </Suspense>
  );
}
