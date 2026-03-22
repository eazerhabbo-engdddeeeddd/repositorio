"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { apiFetch } from "@/lib/api";
import type { Kit } from "@/types/kit";
import Loading from "@/app/loading";
import {
  ArrowLeft,
  Search,
  Filter,
  Download,
  Users,
  CheckCircle,
  XCircle,
  Clock,
  CreditCard,
  AlertCircle,
  MoreVertical,
  Loader2,
  Calendar,
  MapPin,
  ChevronDown,
  RefreshCw,
  X,
  FileSpreadsheet,
  UserCheck,
  Eye,
  UserPlus,
  ShieldBan,
  ShieldCheck,
  ReceiptText,
  Ban,
  Package,
  Printer
} from "lucide-react";
import { KPIGrid, KPIItem } from "@/components/admin/KPIGrid";
import { Drawer } from "@/components/admin/Drawer";
import { useCpfLookup } from "@/hooks/useCpfLookup";

interface Inscricao {
  id: string;
  usuarioId: string;
  numero: number;
  status: string;
  nomeAtleta: string;
  cpf: string;
  email: string;
  telefone: string;
  dataNascimento: string;
  sexo: string;
  cidade: string;
  estado: string;
  equipe: string | null;
  pcd: boolean;
  tamanhoKit: string | null;
  valorInscricao: number;
  valorDesconto: number;
  valorTaxaServico: number;
  valorFinal: number;
  criadoEm: string;
  confirmadaEm: string | null;
  categoria: {
    id: string;
    nome: string;
    distancia: string;
  };
  pagamentos?: Array<{
    id: string;
    status: string;
    metodoPagamento: string;
  }>;
  kit?: { id: string; nome: string } | null;
  itensKit?: Array<{
    itemKitId: string;
    tamanho: string | null;
    itemKit: { id: string; nome: string; isOpcional: boolean };
  }>;
}

interface Evento {
  id: string;
  titulo: string;
  slug: string;
  dataEvento: string;
  cidade: string;
  estado: string;
}

interface CategoriaEvento {
  id: string;
  nome: string;
  distancia: string;
}

const UFS = ["AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA", "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO"];

interface Estatisticas {
  status: string;
  _count: number;
}

const statusConfig: Record<string, { label: string; color: string; bgColor: string; borderColor: string; icon: any }> = {
  CONFIRMADA: {
    label: "Confirmada",
    color: "text-emerald-700",
    bgColor: "bg-emerald-50",
    borderColor: "border-emerald-200",
    icon: CheckCircle,
  },
  PENDENTE_PAGAMENTO: {
    label: "Pendente",
    color: "text-yellow-700",
    bgColor: "bg-yellow-50",
    borderColor: "border-yellow-200",
    icon: CreditCard,
  },
  AGUARDANDO_CONFIRMACAO: {
    label: "Aguardando",
    color: "text-blue-700",
    bgColor: "bg-blue-50",
    borderColor: "border-blue-200",
    icon: Clock,
  },
  CANCELADA: {
    label: "Cancelada",
    color: "text-red-700",
    bgColor: "bg-red-50",
    borderColor: "border-red-200",
    icon: XCircle,
  },
  EXPIRADA: {
    label: "Cancelada",
    color: "text-red-700",
    bgColor: "bg-red-50",
    borderColor: "border-red-200",
    icon: XCircle,
  },
  REEMBOLSADA: {
    label: "Cancelada",
    color: "text-red-700",
    bgColor: "bg-red-50",
    borderColor: "border-red-200",
    icon: XCircle,
  },
};

function getStatusConfig(inscricao: Inscricao): { label: string; color: string; bgColor: string; borderColor: string; icon: any } {
  const { status, pagamentos } = inscricao;
  const pag = pagamentos?.[0];

  if (status === "CONFIRMADA") return statusConfig.CONFIRMADA;
  if (status === "PENDENTE_PAGAMENTO") return statusConfig.PENDENTE_PAGAMENTO;
  if (status === "AGUARDANDO_CONFIRMACAO") return statusConfig.AGUARDANDO_CONFIRMACAO;

  if (status === "REEMBOLSADA") {
    return { label: "Reembolsada", color: "text-purple-700", bgColor: "bg-purple-50", borderColor: "border-purple-200", icon: RefreshCw };
  }

  if (status === "CANCELADA" || status === "EXPIRADA") {
    if (pag?.metodoPagamento === "PIX" && pag?.status === "EXPIRADO") {
      return { label: "PIX Expirado", color: "text-orange-700", bgColor: "bg-orange-50", borderColor: "border-orange-200", icon: Clock };
    }
    if (pag?.status === "RECUSADO") {
      return { label: "Cartão Recusado", color: "text-red-700", bgColor: "bg-red-50", borderColor: "border-red-200", icon: CreditCard };
    }
    return { label: "Cancelada", color: "text-red-700", bgColor: "bg-red-50", borderColor: "border-red-200", icon: XCircle };
  }

  return statusConfig[status] ?? statusConfig.PENDENTE_PAGAMENTO;
}

function calcularIdade(dataNascimento: string): number {
  const hoje = new Date();
  const nasc = new Date(dataNascimento);
  let idade = hoje.getFullYear() - nasc.getFullYear();
  if (
    hoje.getMonth() < nasc.getMonth() ||
    (hoje.getMonth() === nasc.getMonth() && hoje.getDate() < nasc.getDate())
  ) idade--;
  return idade;
}

function formatMetodoPagamento(metodo: string): string {
  const mapa: Record<string, string> = {
    PIX: "PIX",
    CARTAO_CREDITO: "Cartão de Crédito",
    CARTAO_DEBITO: "Cartão de Débito",
    BOLETO: "Boleto Bancário",
  };
  return mapa[metodo] ?? metodo;
}

export default function InscritosEventoPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [evento, setEvento] = useState<Evento | null>(null);
  const [inscricoes, setInscricoes] = useState<Inscricao[]>([]);
  const [estatisticas, setEstatisticas] = useState<Estatisticas[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMais, setLoadingMais] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [paginaAtual, setPaginaAtual] = useState(1);
  const [hasNextPage, setHasNextPage] = useState(false);
  const LIMIT = 100;

  // Filtros
  const [filtroStatus, setFiltroStatus] = useState<string>("TODOS");
  const [filtroCategoria, setFiltroCategoria] = useState<string>("TODAS");
  const [statusAberto, setStatusAberto] = useState(false);
  const [categoriaAberta, setCategoriaAberta] = useState(false);
  const statusRef = useRef<HTMLDivElement>(null);
  const categoriaRef = useRef<HTMLDivElement>(null);
  const [categoriaCriarAberta, setCategoriaCriarAberta] = useState(false);
  const categoriaCriarRef = useRef<HTMLDivElement>(null);
  const [busca, setBusca] = useState(() => searchParams.get("search") ?? "");
  const [menuAberto, setMenuAberto] = useState<string | null>(null);
  const [modalDetalhes, setModalDetalhes] = useState<Inscricao | null>(null);

  // Terceiros
  const [terceirosInscricoes, setTerceirosInscricoes] = useState<Inscricao[]>([]);
  const [loadingTerceiros, setLoadingTerceiros] = useState(false);
  const [erroTerceiros, setErroTerceiros] = useState<string | null>(null);
  const [painelTerceiros, setPainelTerceiros] = useState<"fechado" | "lista" | "detalhe">("fechado");
  const [terceiroDetalhe, setTerceiroDetalhe] = useState<Inscricao | null>(null);

  // Banimento de CPF
  const [banindoCpf, setBanindoCpf] = useState<string | null>(null);
  const [modalBanirCpf, setModalBanirCpf] = useState<Inscricao | null>(null);
  const [motivoBanimento, setMotivoBanimento] = useState("");
  const [erroBanimento, setErroBanimento] = useState<string | null>(null);
  const [banStatusMap, setBanStatusMap] = useState<Record<string, string | null>>({});
  const [modalDesbanirCpf, setModalDesbanirCpf] = useState<Inscricao | null>(null);
  const [desbanindo, setDesbanindo] = useState(false);
  const [erroDesbanir, setErroDesbanir] = useState<string | null>(null);

  // Reembolso
  const [modalReembolso, setModalReembolso] = useState<Inscricao | null>(null);
  const [motivoReembolso, setMotivoReembolso] = useState("");
  const [reembolsando, setReembolsando] = useState(false);
  const [erroReembolso, setErroReembolso] = useState<string | null>(null);

  // Confirmação Manual
  const [modalConfirmar, setModalConfirmar] = useState<Inscricao | null>(null);
  const [confirmandoManual, setConfirmandoManual] = useState(false);

  // Modal criar inscrição manual
  const [modalCriar, setModalCriar] = useState(false);
  const [abrindoModal, setAbrindoModal] = useState(false);
  const [criandoInscricao, setCriandoInscricao] = useState(false);
  const [erroCriar, setErroCriar] = useState<string | null>(null);
  const [categoriasEvento, setCategoriasEvento] = useState<CategoriaEvento[]>([]);
  const [kitsEvento, setKitsEvento] = useState<Kit[]>([]);
  const [kitSelecionadoId, setKitSelecionadoId] = useState("");
  const [kitAberto, setKitAberto] = useState(false);
  const kitRef = useRef<HTMLDivElement>(null);
  const [kitSelecoes, setKitSelecoes] = useState<Record<string, string>>({});
  const [extrasSelecao, setExtrasSelecao] = useState<Record<string, boolean>>({});
  const [formCriar, setFormCriar] = useState({
    categoriaId: "",
    nomeAtleta: "",
    cpf: "",
    email: "",
    telefone: "",
    dataNascimento: "",
    sexo: "",
    cidade: "",
    estado: "",
  });

  // Vincular conta existente
  const [buscarContaAberto, setBuscarContaAberto] = useState(false);
  const [buscaQuery, setBuscaQuery] = useState("");
  const [buscaResultados, setBuscaResultados] = useState<any[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [contaVinculada, setContaVinculada] = useState<any | null>(null);
  const buscaTimeout = useRef<NodeJS.Timeout | null>(null);

  const { buscarPorCpf, cpfStatus, resetCpfStatus } = useCpfLookup();
  const CPF_STATUS_BADGE: Record<string, string> = {
    buscando: "text-slate-500 bg-slate-50 border border-slate-200",
    encontrado: "text-emerald-700 bg-emerald-50 border border-emerald-200",
    nao_encontrado: "text-slate-500 bg-slate-50 border border-slate-200",
  };
  const CPF_STATUS_TEXT: Record<string, string> = {
    buscando: "Buscando dados...",
    encontrado: "Preenchido automaticamente",
    nao_encontrado: "CPF não encontrado — preencha manualmente",
  };

  function handleBuscaChange(q: string) {
    setBuscaQuery(q);
    if (buscaTimeout.current) clearTimeout(buscaTimeout.current);
    if (q.length < 2) { setBuscaResultados([]); return; }
    buscaTimeout.current = setTimeout(async () => {
      setBuscando(true);
      try {
        const res = await apiFetch(`/usuarios/buscar?q=${encodeURIComponent(q)}`);
        const data = await (res as any).json();
        setBuscaResultados(data.usuarios ?? []);
      } finally {
        setBuscando(false);
      }
    }, 300);
  }

  function vincularConta(usuario: any) {
    setContaVinculada(usuario);
    setBuscarContaAberto(false);
    setBuscaQuery("");
    setBuscaResultados([]);
    const cpfFormatado = usuario.cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
    const telFormatado = (usuario.telefone ?? "").replace(/(\d{2})(\d{4,5})(\d{4})/, "($1) $2-$3");
    const nascFormatado = usuario.dataNascimento
      ? new Date(usuario.dataNascimento).toISOString().split("T")[0]
      : "";
    setFormCriar(prev => ({
      ...prev,
      nomeAtleta: usuario.nome,
      cpf: cpfFormatado,
      email: usuario.email,
      telefone: telFormatado,
      dataNascimento: nascFormatado,
      sexo: usuario.sexo ?? "",
      cidade: usuario.cidade ?? "",
      estado: usuario.estado ?? "",
    }));
  }

  function desvincularConta() {
    setContaVinculada(null);
    resetCpfStatus();
    setFormCriar(prev => ({
      ...prev,
      nomeAtleta: "", cpf: "", email: "", telefone: "",
      dataNascimento: "", sexo: "", cidade: "", estado: "",
    }));
  }

  // Categorias únicas para o filtro
  const categorias = [...new Set(inscricoes.map((i) => JSON.stringify({ id: i.categoria.id, nome: i.categoria.nome })))].map((c) => JSON.parse(c));

  const STATUS_OPTS = [
    { value: "TODOS", label: "Todos os status" },
    { value: "CONFIRMADA", label: "Confirmadas" },
    { value: "PENDENTE_PAGAMENTO", label: "Pendentes" },
    { value: "CANCELADA", label: "Canceladas" },
  ];
  const statusLabel = STATUS_OPTS.find((o) => o.value === filtroStatus)?.label ?? "Todos os status";
  const categoriasVisiveis = categoriasEvento
    .filter((c) => !c.nome.includes("21"))
    .sort((a, b) => parseFloat(a.distancia) - parseFloat(b.distancia));
  const categoriaLabel = filtroCategoria === "TODAS" ? "Todas as categorias" : (categoriasVisiveis.find((c) => c.id === filtroCategoria)?.nome ?? "Todas as categorias");

  useEffect(() => {
    if (params.id) {
      fetchDados();
    }
  }, [params.id]);

  // Re-fetch inscrições quando filtros mudam (reseta para página 1)
  useEffect(() => {
    if (!params.id) return;
    setPaginaAtual(1);
    setInscricoes([]);
    fetchInscricoes(1, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtroStatus, filtroCategoria]);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (statusRef.current && !statusRef.current.contains(e.target as Node)) setStatusAberto(false);
      if (categoriaRef.current && !categoriaRef.current.contains(e.target as Node)) setCategoriaAberta(false);
      if (categoriaCriarRef.current && !categoriaCriarRef.current.contains(e.target as Node)) setCategoriaCriarAberta(false);
      if (kitRef.current && !kitRef.current.contains(e.target as Node)) setKitAberto(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  async function fetchDados() {
    try {
      // Todos os 4 requests em paralelo — de 4×RTT para 1×RTT
      const [eventoRes, inscricoesRes, catsRes, kitsRes] = await Promise.all([
        apiFetch(`/eventos/admin/${params.id}`),
        apiFetch(`/inscricoes/evento/${params.id}?page=1&limit=${LIMIT}${filtroStatus !== 'TODOS' ? `&status=${filtroStatus}` : ''}${filtroCategoria !== 'TODAS' ? `&categoriaId=${filtroCategoria}` : ''}`),
        apiFetch(`/eventos/${params.id}/categorias`),
        apiFetch(`/kits/evento/${params.id}`),
      ]);

      if (eventoRes.ok) {
        const eventoData = await eventoRes.json();
        setEvento(eventoData.evento);
      }

      if (inscricoesRes.ok) {
        const data = await inscricoesRes.json();
        setInscricoes(data.inscricoes);
        setEstatisticas(data.estatisticas);
        setHasNextPage(data.hasNextPage ?? false);
        setPaginaAtual(1);
      }

      if (catsRes.ok) {
        const catsData = await catsRes.json();
        setCategoriasEvento(catsData.categorias ?? []);
      }

      if (kitsRes.ok) {
        const kitsData = await kitsRes.json();
        setKitsEvento(kitsData.kits ?? []);
      }
    } catch (error) {
      console.error("Erro ao buscar dados:", error);
    } finally {
      setLoading(false);
    }
  }

  async function fetchInscricoes(page: number, resetar: boolean = false) {
    if (page === 1) {
      resetar ? setLoading(true) : setLoadingMais(true);
    } else {
      setLoadingMais(true);
    }
    try {
      const qs = new URLSearchParams({ page: String(page), limit: String(LIMIT) });
      if (filtroStatus !== 'TODOS') qs.set('status', filtroStatus);
      if (filtroCategoria !== 'TODAS') qs.set('categoriaId', filtroCategoria);
      const res = await apiFetch(`/inscricoes/evento/${params.id}?${qs.toString()}`);
      if (res.ok) {
        const data = await res.json();
        const lista = page === 1 ? data.inscricoes : [...inscricoes, ...data.inscricoes];
        setInscricoes(lista);
        setEstatisticas(data.estatisticas);
        setHasNextPage(data.hasNextPage ?? false);
        setPaginaAtual(page);
        carregarStatusBan(lista);
      }
    } catch (error) {
      console.error("Erro ao buscar inscrições:", error);
    } finally {
      setLoading(false);
      setLoadingMais(false);
    }
  }

  async function confirmarInscricaoManual() {
    if (!modalConfirmar) return;
    setConfirmandoManual(true);
    setActionLoading(modalConfirmar.id);
    try {
      const response = await apiFetch(`/inscricoes/${modalConfirmar.id}/confirmar`, {
        method: "PUT",
      });

      if (response.ok) {
        setModalConfirmar(null);
        fetchDados();
      } else {
        const data = await response.json();
        alert(data.error || "Erro ao confirmar inscrição");
      }
    } catch (error) {
      alert("Erro ao confirmar inscrição");
    } finally {
      setActionLoading(null);
      setConfirmandoManual(false);
    }
  }

  async function handleReembolsar() {
    if (!modalReembolso || !motivoReembolso.trim()) return;
    setReembolsando(true);
    setErroReembolso(null);
    try {
      const res = await apiFetch(`/admin/inscricoes/${modalReembolso.id}/reembolso`, {
        method: "POST",
        body: JSON.stringify({ motivo: motivoReembolso }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErroReembolso(data.error || "Erro ao processar reembolso.");
        return;
      }
      setModalReembolso(null);
      setMotivoReembolso("");
      await fetchDados();
    } catch (err: any) {
      if (err.message !== "SESSION_EXPIRED") {
        setErroReembolso("Erro de rede. Tente novamente.");
      }
    } finally {
      setReembolsando(false);
    }
  }

  async function carregarStatusBan(lista: Inscricao[]) {
    const cpfs = [...new Set(lista.map(i => i.cpf).filter(Boolean))];
    if (cpfs.length === 0) return;
    try {
      const res = await apiFetch("/admin/cpf-bans/check-batch", {
        method: "POST",
        body: JSON.stringify({ cpfs }),
      });
      if (res.ok) {
        const { result } = await res.json();
        setBanStatusMap(result);
      }
    } catch { /* silencioso — não bloqueia o carregamento da página */ }
  }

  function abrirModalBanimento(inscricao: Inscricao) {
    setModalBanirCpf(inscricao);
    setMotivoBanimento("");
    setErroBanimento(null);
    setMenuAberto(null);
  }

  async function confirmarBanimento() {
    if (!modalBanirCpf) return;
    setBanindoCpf(modalBanirCpf.cpf);
    setErroBanimento(null);
    try {
      const res = await apiFetch("/admin/cpf-bans", {
        method: "POST",
        body: JSON.stringify({ cpf: modalBanirCpf.cpf, motivo: motivoBanimento || undefined }),
      });
      if (res.ok) {
        const { banId } = await res.json();
        const cpfNorm = modalBanirCpf.cpf.replace(/\D/g, '');
        setBanStatusMap(prev => ({ ...prev, [cpfNorm]: banId }));
        setModalBanirCpf(null);
      } else {
        const data = await res.json();
        setErroBanimento(data.error || "Erro ao banir CPF.");
      }
    } catch {
      setErroBanimento("Erro de conexão ao tentar banir CPF.");
    } finally {
      setBanindoCpf(null);
    }
  }

  async function confirmarDesbanir() {
    if (!modalDesbanirCpf) return;
    const cpfNorm = modalDesbanirCpf.cpf.replace(/\D/g, '');
    const banId = banStatusMap[cpfNorm];
    if (!banId) return;
    setDesbanindo(true);
    setErroDesbanir(null);
    try {
      const res = await apiFetch(`/admin/cpf-bans/${banId}/unban`, { method: "POST" });
      if (res.ok) {
        setBanStatusMap(prev => ({ ...prev, [cpfNorm]: null }));
        setModalDesbanirCpf(null);
      } else {
        const data = await res.json();
        setErroDesbanir(data.error || "Erro ao desbanir.");
      }
    } catch {
      setErroDesbanir("Erro de conexão ao tentar desbanir.");
    } finally {
      setDesbanindo(false);
    }
  }

  async function abrirTerceiros(inscricao: Inscricao) {
    setTerceirosInscricoes([]);
    setErroTerceiros(null);
    setTerceiroDetalhe(null);
    setPainelTerceiros("lista");
    setLoadingTerceiros(true);
    try {
      const res = await apiFetch(`/inscricoes/evento/${params.id}/terceiros/${inscricao.usuarioId}`);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErroTerceiros("Erro ao carregar inscrições de terceiros.");
        return;
      }
      setTerceirosInscricoes(data.inscricoes ?? []);
    } catch {
      setErroTerceiros("Erro ao carregar inscrições de terceiros.");
    } finally {
      setLoadingTerceiros(false);
    }
  }

  async function handleCriarInscricao() {
    if (!formCriar.nomeAtleta || !formCriar.cpf || !formCriar.email || !formCriar.telefone ||
      !formCriar.dataNascimento || !formCriar.sexo || !formCriar.cidade || !formCriar.estado ||
      !formCriar.categoriaId) {
      setErroCriar("Preencha todos os campos obrigatórios.");
      return;
    }

    setCriandoInscricao(true);
    setErroCriar(null);
    try {
      const extrasPayload: { itemId: string; tamanho?: string }[] = [];
      if (kitSelecionadoId) {
        const kit = kitsEvento.find((k) => k.id === kitSelecionadoId)!;
        for (const item of kit.itens) {
          if (extrasSelecao[item.id] === true) {
            extrasPayload.push({ itemId: item.id, tamanho: kitSelecoes[item.id] || undefined });
          }
        }
      }
      const res = await apiFetch("/inscricoes/admin-create", {
        method: "POST",
        body: JSON.stringify({
          eventoId: params.id,
          categoriaId: formCriar.categoriaId,
          kitId: kitSelecionadoId || undefined,
          nomeAtleta: formCriar.nomeAtleta,
          cpf: formCriar.cpf.replace(/\D/g, ""),
          email: formCriar.email,
          telefone: formCriar.telefone.replace(/\D/g, ""),
          dataNascimento: formCriar.dataNascimento,
          sexo: formCriar.sexo,
          cidade: formCriar.cidade,
          estado: formCriar.estado,
          extras: extrasPayload.length > 0 ? extrasPayload : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg =
          data.code === "CPF_DUPLICADO" ? "CPF já cadastrado com outro e-mail." :
            data.code === "INSCRICAO_DUPLICADA" ? "Atleta já inscrito nesta categoria." :
              data.error || "Erro ao criar inscrição.";
        setErroCriar(msg);
        return;
      }
      setModalCriar(false);
      setFormCriar({ categoriaId: "", nomeAtleta: "", cpf: "", email: "", telefone: "", dataNascimento: "", sexo: "", cidade: "", estado: "" });
      resetCpfStatus();
      setKitSelecionadoId(""); setKitSelecoes({}); setExtrasSelecao({});
      setContaVinculada(null); setBuscarContaAberto(false); setBuscaQuery(""); setBuscaResultados([]);
      alert(`Inscrição criada! Número de peito: #${data.inscricao.numero}`);
      await fetchDados();
    } finally {
      setCriandoInscricao(false);
    }
  }

  function exportarCSV() {
    const inscricoesFiltradas = getInscricoesFiltradas();

    const headers = [
      "Número",
      "Nome",
      "CPF",
      "Email",
      "Telefone",
      "Sexo",
      "Cidade",
      "Estado",
      "Categoria",
      "Distância",
      "Valor",
      "Status",
      "Kit",
      "Equipe",
      "PCD",
      "Data Inscrição",
    ];

    const rows = inscricoesFiltradas.map((i) => [
      i.numero,
      i.nomeAtleta,
      formatCPF(i.cpf),
      i.email,
      formatPhone(i.telefone),
      i.sexo === "M" ? "Masculino" : "Feminino",
      i.cidade,
      i.estado,
      i.categoria.nome,
      i.categoria.distancia,
      formatCurrency(i.valorFinal),
      statusConfig[i.status]?.label || i.status,
      i.tamanhoKit || "-",
      i.equipe || "-",
      i.pcd ? "Sim" : "Não",
      formatDate(i.criadoEm),
    ]);

    const csvContent = [
      headers.join(";"),
      ...rows.map((row) => row.map((cell) => `"${cell}"`).join(";")),
    ].join("\n");

    const blob = new Blob(["\ufeff" + csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `inscritos_${evento?.slug || "evento"}_${new Date().toISOString().split("T")[0]}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  function getInscricoesFiltradas(): Inscricao[] {
    return inscricoes.filter((inscricao) => {
      const matchStatus = filtroStatus === "TODOS" || inscricao.status === filtroStatus;
      const matchCategoria = filtroCategoria === "TODAS" || inscricao.categoria.id === filtroCategoria;
      const matchBusca =
        busca === "" ||
        inscricao.nomeAtleta.toLowerCase().includes(busca.toLowerCase()) ||
        inscricao.cpf.includes(busca.replace(/\D/g, "")) ||
        inscricao.email.toLowerCase().includes(busca.toLowerCase()) ||
        inscricao.numero?.toString().includes(busca);

      return matchStatus && matchCategoria && matchBusca;
    });
  }

  function formatCurrency(value: number) {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value / 100);
  }

  function formatDate(dateString: string) {
    return new Date(dateString).toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  }

  function formatDateTime(dateString: string) {
    return new Date(dateString).toLocaleString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function formatCPF(cpf: string) {
    return cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  }

  function formatPhone(phone: string) {
    if (phone.length === 11) {
      return phone.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3");
    }
    return phone.replace(/(\d{2})(\d{4})(\d{4})/, "($1) $2-$3");
  }

  function getEstatistica(status: string): number {
    return estatisticas.find((e) => e.status === status)?._count || 0;
  }

  const inscricoesFiltradas = getInscricoesFiltradas();
  const totalConfirmadas = getEstatistica("CONFIRMADA");
  const totalCanceladas = getEstatistica("CANCELADA") + getEstatistica("EXPIRADA") + getEstatistica("REEMBOLSADA");
  const totalPendentes = getEstatistica("RESERVADA") + getEstatistica("PENDENTE_PAGAMENTO") + getEstatistica("AGUARDANDO_CONFIRMACAO");

  function handlePrint(insc: Inscricao) {
    const statusLabel = getStatusConfig(insc).label.toUpperCase();
    const fmt = (v: number) =>
      v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    const fmtDate = (s: string) => new Date(s).toLocaleDateString("pt-BR");
    const fmtDateTime = (s: string) =>
      new Date(s).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

    const kitBlock = insc.kit
      ? `<p style="margin:0;font-weight:bold;">${insc.kit.nome}${insc.tamanhoKit ? " — " + insc.tamanhoKit.toUpperCase() : ""}</p>` +
        ((insc.itensKit ?? []).length > 0
          ? (insc.itensKit ?? [])
              .map(e => `<p style="margin:0;">• ${e.itemKit.nome}${e.tamanho ? " (" + e.tamanho.toUpperCase() + ")" : ""}${e.itemKit.isOpcional ? " [OPC]" : ""}</p>`)
              .join("")
          : "")
      : insc.tamanhoKit
      ? `<p style="margin:0;">Camisa: ${insc.tamanhoKit.toUpperCase()}</p>`
      : "";

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8"/>
  <title>Inscrição #${insc.numero}</title>
  <style>
    @page { size: 80mm auto; margin: 4mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Courier New', Courier, monospace;
      font-size: 11px;
      width: 72mm;
      margin: 0 auto;
      color: #000;
      background: #fff;
    }
    .center { text-align: center; }
    .bold { font-weight: bold; }
    .big { font-size: 15px; font-weight: bold; }
    .dash { border-top: 1px dashed #000; margin: 6px 0; }
    .row { display: flex; justify-content: space-between; }
    .label { color: #444; font-size: 10px; }
    p { margin: 2px 0; }
    .total { font-size: 14px; font-weight: bold; }
  </style>
</head>
<body>
  <div class="center bold" style="font-size:13px;">CONTA PASSOS</div>
  <div class="center" style="font-size:10px;">${evento?.titulo ?? ""}</div>
  <div class="center" style="font-size:10px;">${evento ? fmtDate(evento.dataEvento) + " — " + evento.cidade + "/" + evento.estado : ""}</div>
  <div class="dash"></div>

  <p class="center big">#${insc.numero}</p>
  <p class="center" style="font-size:10px;">${statusLabel}</p>
  <div class="dash"></div>

  <p class="label">ATLETA</p>
  <p class="bold">${insc.nomeAtleta}</p>
  <p>${formatCPF(insc.cpf)}</p>
  <p>${insc.email}</p>
  <p>${formatPhone(insc.telefone)}</p>
  <p>${insc.sexo === "M" ? "Masculino" : "Feminino"} — ${fmtDate(insc.dataNascimento)}</p>
  <p>${insc.cidade}/${insc.estado}</p>
  ${insc.equipe ? `<p>Equipe: ${insc.equipe}</p>` : ""}
  ${insc.pcd ? `<p class="bold">PCD: Sim</p>` : ""}
  <div class="dash"></div>

  <p class="label">CATEGORIA</p>
  <p class="bold">${insc.categoria.nome} — ${insc.categoria.distancia}</p>
  ${kitBlock ? `<div class="dash"></div><p class="label">KIT</p>${kitBlock}` : ""}
  <div class="dash"></div>

  <p class="label">PAGAMENTO</p>
  ${insc.pagamentos?.[0] ? `<p>${formatMetodoPagamento(insc.pagamentos[0].metodoPagamento)}</p>` : "<p>—</p>"}
  <p class="label">Criação: ${fmtDateTime(insc.criadoEm)}</p>
  ${insc.confirmadaEm ? `<p class="label">Confirmação: ${fmtDateTime(insc.confirmadaEm)}</p>` : ""}
  <div class="dash"></div>

  <div class="row"><span>Inscrição base</span><span>${fmt(insc.valorInscricao)}</span></div>
  ${insc.valorDesconto > 0 ? `<div class="row"><span>Desconto</span><span>-${fmt(insc.valorDesconto)}</span></div>` : ""}
  ${insc.valorTaxaServico > 0 ? `<div class="row"><span>Taxa serviço</span><span>${fmt(insc.valorTaxaServico)}</span></div>` : ""}
  <div class="dash"></div>
  <div class="row total"><span>TOTAL</span><span>${fmt(insc.valorFinal)}</span></div>
  <div class="dash"></div>
  <p class="center" style="font-size:9px;margin-top:8px;">contapassos.com.br</p>
</body>
</html>`;

    const win = window.open("", "_blank", "width=400,height=700");
    if (!win) return;
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); win.close(); }, 300);
  }

  if (loading) {
    return <Loading />;
  }

  return (
    <div className="relative min-h-screen bg-slate-50/50 pb-20">
      {/* Background Grid Pattern */}
      <div className="absolute inset-0 bg-[url('/admin-grid.svg')] bg-center [mask-image:linear-gradient(180deg,white,rgba(255,255,255,0))] opacity-[0.02]" />

      <div className="relative space-y-8 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8">

        {/* Header e Ações */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <Link
              href="/admin/eventos"
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-white rounded-xl border border-transparent hover:border-slate-200 transition-all shadow-sm shadow-transparent hover:shadow-sm bg-slate-50"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <div className="flex items-center gap-3">
                <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Atletas</h1>
                <span className="px-2.5 py-1 bg-emerald-100 text-emerald-700 text-xs font-semibold rounded-full items-center inline-flex gap-1 border border-emerald-200/50">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shadow-sm animate-pulse" />
                  Ativo
                </span>
              </div>
              {evento ? (
                <p className="text-slate-500 mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm">
                  <span className="font-medium text-slate-700 truncate max-w-[180px] sm:max-w-none">{evento.titulo}</span>
                  <span className="w-1 h-1 rounded-full bg-slate-300 hidden sm:inline-block" />
                  <span className="flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    {formatDate(evento.dataEvento)}
                  </span>
                  <span className="w-1 h-1 rounded-full bg-slate-300 hidden sm:inline-block" />
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {evento.cidade}/{evento.estado}
                  </span>
                </p>
              ) : (
                <div className="h-5 w-64 bg-slate-200 rounded animate-pulse mt-1" />
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <button
              onClick={exportarCSV}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 text-slate-700 font-semibold rounded-xl hover:bg-slate-50 hover:text-slate-900 transition-all shadow-sm text-sm"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              Exportar CSV
            </button>
            <button
              onClick={() => {
                setAbrindoModal(true);
                setTimeout(() => {
                  setModalCriar(true);
                  setErroCriar(null);
                  setAbrindoModal(false);
                }, 300);
              }}
              disabled={abrindoModal}
              className="cursor-pointer inline-flex items-center gap-2 px-4 py-2.5 bg-[#ed7424] text-white font-semibold rounded-xl hover:bg-[#de5a1a] transition-all shadow-sm shadow-[#ed7424]/20 text-sm disabled:opacity-70"
            >
              {abrindoModal ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
              {abrindoModal ? "Carregando..." : "Criar inscrição"}
            </button>
          </div>
        </div>

        {/* Estatísticas Inteligentes (KPI Grid) */}
        <div>
          <KPIGrid
            kpis={[
              {
                label: "Confirmadas",
                value: totalConfirmadas,
                icon: <CheckCircle className="w-5 h-5" />,
                color: "emerald",
                colorValue: true,
                subtext: "Pagamento aprovado",
              },
              {
                label: "Pendentes",
                value: totalPendentes,
                icon: <Clock className="w-5 h-5" />,
                color: "amber",
                colorValue: true,
                subtext: "Aguardando pagamento",
              },
              {
                label: "Canceladas",
                value: totalCanceladas,
                icon: <XCircle className="w-5 h-5" />,
                color: "red",
                colorValue: true,
                subtext: "Pendências ou estornos",
              },
            ]}
          />
        </div>

        {/* Sessão de Lista, Busca e Filtros */}
        <div className="bg-white rounded-3xl border border-slate-200/60 shadow-sm overflow-hidden flex flex-col relative z-20">

          {/* Barra de Filtros In-loco Responsiva */}
          <div className="p-4 sm:p-5 border-b border-slate-100 bg-slate-50/50 flex flex-col lg:flex-row gap-4 lg:items-center">

            {/* Busca central */}
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                placeholder="Buscar (nome, CPF, email...)"
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="w-full pl-10 pr-10 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#ed7424]/20 focus:border-[#ed7424] shadow-sm transition-all"
              />
              {busca && (
                <button onClick={() => setBusca("")} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors">
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Agrupamento de Dropdowns */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">

              {/* Dropdown Status */}
              <div ref={statusRef} className="relative w-full sm:w-auto sm:min-w-[160px]">
                <button
                  onClick={() => { setStatusAberto(!statusAberto); setCategoriaAberta(false); }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 bg-white border rounded-xl text-sm font-medium transition-all shadow-sm ${statusAberto ? "border-[#ed7424] ring-1 ring-[#ed7424]" :
                    filtroStatus !== "TODOS" ? "border-[#ed7424]/40 bg-orange-50/30 text-slate-800" :
                      "border-slate-200 hover:border-slate-300 text-slate-700"
                    }`}
                >
                  <div className="flex items-center gap-2 truncate pr-2">
                    <Filter className={`w-3.5 h-3.5 shrink-0 ${filtroStatus !== "TODOS" ? "text-[#ed7424]" : "text-slate-400"}`} />
                    <span className="truncate">{statusLabel}</span>
                  </div>
                  <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${statusAberto ? "rotate-180 text-[#ed7424]" : "text-slate-400"}`} />
                </button>
                {statusAberto && (
                  <div className="absolute right-0 top-full mt-2 w-52 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150 p-1.5">
                    {STATUS_OPTS.map((opt) => (
                      <button
                        key={opt.value}
                        onClick={() => { setFiltroStatus(opt.value); setStatusAberto(false); }}
                        className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors text-left ${filtroStatus === opt.value ? "bg-[#ed7424]/10 text-[#ed7424] font-semibold" : "text-slate-700 hover:bg-slate-50"
                          }`}
                      >
                        {filtroStatus === opt.value && <span className="w-1.5 h-1.5 rounded-full bg-[#ed7424] shrink-0" />}
                        <span className={filtroStatus === opt.value ? "" : "pl-3.5"}>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Dropdown Categoria */}
              <div ref={categoriaRef} className="relative w-full sm:w-auto sm:min-w-[200px]">
                <button
                  onClick={() => { setCategoriaAberta(!categoriaAberta); setStatusAberto(false); }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 bg-white border rounded-xl text-sm font-medium transition-all shadow-sm ${categoriaAberta ? "border-[#ed7424] ring-1 ring-[#ed7424]" :
                    filtroCategoria !== "TODAS" ? "border-[#ed7424]/40 bg-orange-50/30 text-slate-800" :
                      "border-slate-200 hover:border-slate-300 text-slate-700"
                    }`}
                >
                  <div className="flex items-center gap-2 truncate pr-2">
                    <MapPin className={`w-3.5 h-3.5 shrink-0 ${filtroCategoria !== "TODAS" ? "text-[#ed7424]" : "text-slate-400"}`} />
                    <span className="truncate">{categoriaLabel}</span>
                  </div>
                  <ChevronDown className={`w-4 h-4 shrink-0 transition-transform ${categoriaAberta ? "rotate-180 text-[#ed7424]" : "text-slate-400"}`} />
                </button>
                {categoriaAberta && (
                  <div className="absolute right-0 top-full mt-2 w-64 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150 p-1.5">
                    {[{ id: "TODAS", nome: "Todas as categorias" }, ...categoriasVisiveis].map((cat, idx) => (
                      <div key={cat.id}>
                        {idx === 1 && <div className="mx-2 my-1 border-t border-slate-100" />}
                        <button
                          onClick={() => { setFiltroCategoria(cat.id); setCategoriaAberta(false); }}
                          className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors text-left ${filtroCategoria === cat.id ? "bg-[#ed7424]/10 text-[#ed7424] font-semibold" : "text-slate-700 hover:bg-slate-50"
                            }`}
                        >
                          {filtroCategoria === cat.id && <span className="w-1.5 h-1.5 rounded-full bg-[#ed7424] shrink-0" />}
                          <span className={`truncate ${filtroCategoria === cat.id ? "" : "pl-3.5"}`}>{cat.nome}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          </div>

          {/* Tabela de Inscrições / Empty State */}
          {inscricoesFiltradas.length === 0 ? (
            <div className="text-center py-20 px-6">
              <div className="w-16 h-16 bg-slate-50 border border-slate-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Users className="w-8 h-8 text-slate-300" />
              </div>
              <h3 className="text-base font-semibold text-slate-900 mb-1">Nenhum resultado</h3>
              <p className="text-sm text-slate-500 max-w-sm mx-auto mb-6">
                {(busca || filtroStatus !== "TODOS" || filtroCategoria !== "TODAS")
                  ? "Não encontramos inscrições com os filtros atuais. Tente limpar a busca ou mudar os filtros."
                  : "Ainda não existem atletas registrados para esse evento."}
              </p>
              {(busca || filtroStatus !== "TODOS" || filtroCategoria !== "TODAS") && (
                <button
                  onClick={() => { setBusca(""); setFiltroStatus("TODOS"); setFiltroCategoria("TODAS"); }}
                  className="text-sm font-medium text-[#ed7424] hover:text-[#de5a1a] px-4 py-2 bg-orange-50 rounded-lg transition-colors"
                >
                  Limpar todos os filtros
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto table-scroll min-h-[400px]">
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead className="bg-white sticky top-0 z-10 shadow-sm shadow-slate-200/50">
                  <tr>
                    <th className="py-3.5 px-5 font-semibold text-slate-500 w-16">Nº</th>
                    <th className="py-3.5 px-5 font-semibold text-slate-500">Atleta</th>
                    <th className="py-3.5 px-5 font-semibold text-slate-500">Categoria</th>
                    <th className="py-3.5 px-5 font-semibold text-slate-500">Status</th>
                    <th className="py-3.5 px-5 font-semibold text-slate-500">Valor Pago</th>
                    <th className="py-3.5 px-5 font-semibold text-slate-500 text-right">Data</th>
                    <th className="py-3.5 px-5 font-semibold text-slate-500 text-center w-20">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {inscricoesFiltradas.map((inscricao) => {
                    const config = getStatusConfig(inscricao);
                    const StatusIcon = config.icon;
                    // Inicial do nome para o Avatar
                    const initial = inscricao.nomeAtleta.charAt(0).toUpperCase();

                    return (
                      <tr
                        key={inscricao.id}
                        className="group hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="py-3 px-5">
                          <span className="font-mono text-xs font-semibold text-slate-400 bg-slate-50 border border-slate-100 px-2 py-1 rounded-md">
                            #{inscricao.numero || "—"}
                          </span>
                        </td>
                        <td className="py-3 px-5 cursor-pointer" onClick={() => setModalDetalhes(inscricao)}>
                          <div className="flex items-center gap-3">
                            <div className="hidden sm:flex w-9 h-9 rounded-full bg-indigo-50 border border-indigo-100 items-center justify-center text-indigo-700 font-bold text-sm shrink-0">
                              {initial}
                            </div>
                            <div className="flex flex-col min-w-0 sm:min-w-[200px]">
                              <p className="font-semibold text-slate-900 truncate group-hover:text-[#ed7424] transition-colors">{inscricao.nomeAtleta}</p>
                              <p className="text-[13px] text-slate-500 truncate">{inscricao.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-5">
                          <div className="flex flex-col">
                            <span className="text-slate-800 font-medium text-sm">{inscricao.categoria.nome}</span>
                            <span className="text-slate-500 text-xs mt-0.5">{inscricao.categoria.distancia}</span>
                          </div>
                        </td>
                        <td className="py-3 px-5">
                          <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md border ${config.borderColor} ${config.bgColor} ${config.color}`}>
                            <StatusIcon className="w-3.5 h-3.5" />
                            {config.label}
                          </span>
                        </td>
                        <td className="py-3 px-5">
                          <div className="flex flex-col">
                            <span className="text-slate-900 font-medium">{formatCurrency(inscricao.valorFinal)}</span>
                            {inscricao.valorDesconto > 0 && (
                              <span className="text-xs font-medium text-emerald-600 bg-emerald-50 px-1.5 rounded-sm inline-flex mt-0.5 w-max">
                                -{formatCurrency(inscricao.valorDesconto)}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-5 text-right">
                          <span className="text-slate-500 text-sm whitespace-nowrap">{formatDate(inscricao.criadoEm)}</span>
                        </td>
                        <td className="py-3 px-5 text-center relative" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-center gap-1">
                            <button
                              onClick={() => setModalDetalhes(inscricao)}
                              className="p-1.5 text-slate-400 hover:text-[#ed7424] hover:bg-orange-50 rounded-lg transition-colors border border-transparent hover:border-orange-100"
                              title="Ver detalhes"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <div className="relative">
                              <button
                                onClick={() => setMenuAberto(menuAberto === inscricao.id ? null : inscricao.id)}
                                className={`p-1.5 rounded-lg transition-colors border ${menuAberto === inscricao.id ? "bg-slate-100 border-slate-200 text-slate-900" : "text-slate-400 border-transparent hover:bg-slate-100 hover:border-slate-200 hover:text-slate-700"}`}
                              >
                                <MoreVertical className="w-4 h-4" />
                              </button>

                              {/* Menu Pró - Popover Acionável */}
                              {menuAberto === inscricao.id && (
                                <div className="absolute right-0 top-full mt-1.5 w-52 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 overflow-hidden text-left origin-top-right animate-in fade-in zoom-in-95 duration-150">
                                  <div className="p-1">
                                    <a
                                      href={`https://wa.me/55${inscricao.telefone.replace(/\D/g, '')}`}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="flex items-center gap-2.5 px-3 py-2 text-sm text-green-700 hover:bg-green-50 rounded-lg transition-colors font-medium"
                                      onClick={() => setMenuAberto(null)}
                                    >
                                      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                                        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                                      </svg>
                                      Enviar Mensagem
                                    </a>

                                    <div className="h-px bg-slate-100 my-1 mx-2" />

                                    {inscricao.status === "CONFIRMADA" && (
                                      <button
                                        onClick={() => {
                                          setMenuAberto(null);
                                          setErroReembolso(null);
                                          setMotivoReembolso("");
                                          setModalReembolso(inscricao);
                                        }}
                                        className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-purple-700 hover:bg-purple-50 rounded-lg transition-colors font-medium text-left"
                                      >
                                        <ReceiptText className="w-4 h-4 shrink-0" />
                                        Efetuar Estorno
                                      </button>
                                    )}

                                    {(() => {
                                      const cpfNorm = inscricao.cpf?.replace(/\D/g, '') ?? '';
                                      const isBanned = banStatusMap[cpfNorm] != null;
                                      return isBanned ? (
                                        <button
                                          onClick={() => { setModalDesbanirCpf(inscricao); setErroDesbanir(null); setMenuAberto(null); }}
                                          className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors font-medium text-left"
                                        >
                                          <ShieldCheck className="w-4 h-4 shrink-0 text-emerald-500" />
                                          Desbanir Atleta
                                        </button>
                                      ) : (
                                        <button
                                          onClick={() => abrirModalBanimento(inscricao)}
                                          disabled={banindoCpf === inscricao.cpf}
                                          className="w-full flex items-center gap-2.5 px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-colors font-medium disabled:opacity-50 text-left"
                                        >
                                          {banindoCpf === inscricao.cpf ? (
                                            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                                          ) : (
                                            <ShieldBan className="w-4 h-4 shrink-0 text-red-500" />
                                          )}
                                          Banir Atleta
                                        </button>
                                      );
                                    })()}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Footer Table — contagem + Carregar mais */}
          {inscricoesFiltradas.length > 0 && (
            <div className="px-5 py-4 bg-slate-50/50 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm">
              <span className="text-slate-500">
                Mostrando <strong className="font-semibold text-slate-800">{inscricoes.length}</strong> atletas
                {hasNextPage && <span className="ml-1 text-slate-400">(há mais resultados)</span>}
              </span>
              {hasNextPage && (
                <button
                  onClick={() => fetchInscricoes(paginaAtual + 1)}
                  disabled={loadingMais}
                  className="inline-flex items-center gap-2 px-5 py-2 bg-white border border-slate-200 hover:border-[#ed7424] hover:text-[#ed7424] text-slate-700 font-semibold rounded-xl transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loadingMais ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                  {loadingMais ? "Carregando..." : "Carregar mais"}
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Drawer de Detalhes da Inscrição */}
      <Drawer
        isOpen={!!modalDetalhes}
        onClose={() => setModalDetalhes(null)}
        title="Detalhes da Inscrição"
      >
        {modalDetalhes && (
          <div className="space-y-8 pb-8">
            {/* Visualizar inscrições de terceiros */}
            <button
              onClick={() => abrirTerceiros(modalDetalhes)}
              disabled={loadingTerceiros}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-50 text-slate-700 border border-slate-200 font-semibold rounded-xl hover:bg-slate-100 transition-all text-sm disabled:opacity-60"
            >
              {loadingTerceiros ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Users className="w-4 h-4" />
              )}
              Visualizar inscrições
            </button>

            {/* Status */}
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Status Atual</span>
              <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider rounded-md border ${getStatusConfig(modalDetalhes).borderColor} ${getStatusConfig(modalDetalhes).bgColor} ${getStatusConfig(modalDetalhes).color}`}>
                {getStatusConfig(modalDetalhes).label}
              </span>
            </div>

            {/* Dados do Atleta */}
            <div className="space-y-4 relative">
              <div className="absolute -left-6 w-1 h-full bg-blue-500 rounded-r-md opacity-20" />
              <h3 className="text-sm font-bold tracking-tight text-slate-900 uppercase">Atleta</h3>
              <div className="grid grid-cols-2 gap-y-4 gap-x-2 text-sm">
                <div className="col-span-2 sm:col-span-1">
                  <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Nome</span>
                  <span className="text-slate-900 font-semibold">{modalDetalhes.nomeAtleta}</span>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">CPF</span>
                  <span className="text-slate-900 font-medium font-mono">{formatCPF(modalDetalhes.cpf)}</span>
                </div>
                <div className="col-span-2">
                  <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Email</span>
                  <span className="text-slate-900 font-medium">{modalDetalhes.email}</span>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Whatsapp</span>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-900 font-medium font-mono">{formatPhone(modalDetalhes.telefone)}</span>
                    <a
                      href={`https://wa.me/55${modalDetalhes.telefone.replace(/\D/g, '')}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-green-500 hover:text-green-600 transition-colors bg-green-50 p-1.5 rounded-md"
                    >
                      <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                      </svg>
                    </a>
                  </div>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Sexo</span>
                  <span className="text-slate-900 font-medium">{modalDetalhes.sexo === "M" ? "Masculino" : "Feminino"}</span>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Nascimento</span>
                  <span className="text-slate-900 font-medium font-mono">
                    {new Date(modalDetalhes.dataNascimento).toLocaleDateString("pt-BR")}
                  </span>
                  {calcularIdade(modalDetalhes.dataNascimento) >= 60 && (
                    <span className="ml-2 text-xs font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">Idoso</span>
                  )}
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Localização</span>
                  <span className="text-slate-900 font-medium">{modalDetalhes.cidade} / {modalDetalhes.estado}</span>
                </div>

                {modalDetalhes.equipe && (
                  <div className="col-span-2">
                    <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Equipe</span>
                    <span className="text-slate-900 font-medium">{modalDetalhes.equipe}</span>
                  </div>
                )}
                {modalDetalhes.pcd && (
                  <div className="col-span-2">
                    <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">PCD</span>
                    <span className="text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded">Sim</span>
                  </div>
                )}
              </div>
            </div>

            <div className="h-px w-full bg-slate-200/60" />

            {/* Dados da Inscrição */}
            <div className="space-y-4 relative">
              <div className="absolute -left-6 w-1 h-full bg-[#ed7424] rounded-r-md opacity-30" />
              <h3 className="text-sm font-bold tracking-tight text-slate-900 uppercase">Evento & Ticket</h3>
              <div className="grid grid-cols-2 gap-y-4 gap-x-2 text-sm">
                <div className="col-span-2 sm:col-span-1">
                  <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Nº Inscrição</span>
                  <span className="text-slate-900 font-bold font-mono">#{modalDetalhes.numero || "-"}</span>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Categoria</span>
                  <span className="text-slate-900 font-medium">{modalDetalhes.categoria.nome} - {modalDetalhes.categoria.distancia}</span>
                </div>

                {modalDetalhes.tamanhoKit && !modalDetalhes.kit && (
                  <div className="col-span-2 sm:col-span-1">
                    <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Tamanho Camisa</span>
                    <span className="text-slate-800 font-bold uppercase">{modalDetalhes.tamanhoKit}</span>
                  </div>
                )}

                <div className="col-span-2 sm:col-span-1">
                  <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Criação</span>
                  <span className="text-slate-900 font-medium font-mono">{formatDateTime(modalDetalhes.criadoEm)}</span>
                </div>

                {modalDetalhes.confirmadaEm && (
                  <div className="col-span-2 sm:col-span-1">
                    <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Confirmação</span>
                    <span className="text-slate-900 font-medium font-mono">{formatDateTime(modalDetalhes.confirmadaEm)}</span>
                  </div>
                )}

                {modalDetalhes.pagamentos?.[0] && (
                  <div className="col-span-2 sm:col-span-1">
                    <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Pagamento via</span>
                    <span className="text-slate-900 font-medium">
                      {formatMetodoPagamento(modalDetalhes.pagamentos[0].metodoPagamento)}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Kit */}
            {modalDetalhes.kit && (
              <>
                <div className="h-px w-full bg-slate-200/60" />
                <div className="space-y-4 relative">
                  <div className="absolute -left-6 w-1 h-full bg-amber-500 rounded-r-md opacity-30" />
                  <h3 className="text-sm font-bold tracking-tight text-slate-900 uppercase flex items-center gap-2">
                    <Package className="w-4 h-4 text-amber-500" />
                    Kit
                  </h3>
                  <div className="space-y-2 text-sm">
                    <div>
                      <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Nome do Kit</span>
                      <span className="text-slate-900 font-semibold">{modalDetalhes.kit.nome}</span>
                    </div>
                    {modalDetalhes.tamanhoKit && (
                      <div>
                        <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Tamanho</span>
                        <span className="text-slate-800 font-bold uppercase">{modalDetalhes.tamanhoKit}</span>
                      </div>
                    )}
                    {(modalDetalhes.itensKit ?? []).length > 0 && (
                      <div>
                        <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-1.5">Itens desta inscrição</span>
                        <ul className="space-y-1">
                          {(modalDetalhes.itensKit ?? []).map(entry => (
                            <li key={entry.itemKitId} className="flex items-center gap-2 text-slate-700">
                              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${entry.itemKit.isOpcional ? "bg-amber-400" : "bg-orange-500"}`} />
                              <span>{entry.itemKit.nome}</span>
                              {entry.tamanho && <span className="text-xs font-bold text-slate-500 uppercase">{entry.tamanho}</span>}
                              {entry.itemKit.isOpcional && (
                                <span className="text-[10px] font-semibold text-amber-600 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">Opcional</span>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}

            <div className="h-px w-full bg-slate-200/60" />

            {/* Valores Detalhados (Recibo Style) */}
            <div className="space-y-4">
              <h3 className="text-sm font-bold tracking-tight text-slate-900 uppercase">Resumo Financeiro</h3>
              <div className="bg-white rounded-xl border border-slate-200/60 shadow-sm p-4 space-y-3 font-mono text-sm">
                <div className="flex justify-between items-center text-slate-500">
                  <span>Inscrição base</span>
                  <span className="text-slate-900">{formatCurrency(modalDetalhes.valorInscricao)}</span>
                </div>
                {modalDetalhes.valorDesconto > 0 && (
                  <div className="flex justify-between items-center text-emerald-600">
                    <span>Desconto aplicado</span>
                    <span>-{formatCurrency(modalDetalhes.valorDesconto)}</span>
                  </div>
                )}
                {modalDetalhes.valorTaxaServico > 0 && (
                  <div className="flex justify-between items-center text-slate-500">
                    <span>Taxa de serviço</span>
                    <span className="text-slate-700">{formatCurrency(modalDetalhes.valorTaxaServico)}</span>
                  </div>
                )}

                <div className="border-t border-dashed border-slate-300 my-2 pt-3 flex justify-between items-center bg-slate-50 -mx-4 px-4 pb-2 rounded-b-lg">
                  <span className="text-slate-900 font-bold uppercase tracking-tight">Valor Final</span>
                  <span className="text-lg font-black text-[#ed7424]">{formatCurrency(modalDetalhes.valorFinal)}</span>
                </div>
              </div>
            </div>

            {/* Ações (Bottom) */}
            <div className="pt-2 space-y-2">
              <button
                onClick={() => handlePrint(modalDetalhes)}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-slate-100 text-slate-700 border border-slate-200 font-semibold rounded-xl hover:bg-slate-200 transition-all font-sans"
              >
                <Printer className="w-4 h-4" />
                Imprimir Comprovante
              </button>
              {modalDetalhes.status !== "CONFIRMADA" && modalDetalhes.status !== "CANCELADA" && (
                <button
                  onClick={() => {
                    setModalConfirmar(modalDetalhes);
                    setModalDetalhes(null);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 bg-emerald-500 text-white shadow-sm shadow-emerald-500/20 font-bold rounded-xl hover:bg-emerald-600 transition-all font-sans"
                >
                  <UserCheck className="w-5 h-5" />
                  Confirmar Manualmente
                </button>
              )}
              {modalDetalhes.status !== "CANCELADA" && (
                <button
                  onClick={() => {
                    setErroReembolso(null);
                    setMotivoReembolso("");
                    setModalReembolso(modalDetalhes);
                    setModalDetalhes(null);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-red-50 text-red-600 border border-red-200 font-semibold rounded-xl hover:bg-red-100 transition-all font-sans"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
                  </svg>
                  Reembolso
                </button>
              )}
            </div>
          </div>
        )}
      </Drawer>

      {/* Painel terceiros — desktop: painel esquerdo fixo; mobile: modal full-screen */}
      {painelTerceiros !== "fechado" && (
        <>
          {/* Overlay (mobile only) */}
          <div
            className="fixed inset-0 z-[90] lg:hidden bg-slate-900/40"
            onClick={() => { setPainelTerceiros("fechado"); setTerceiroDetalhe(null); }}
          />

          {/* Painel */}
          <div className="fixed z-[110] inset-y-0 left-0 w-full lg:w-[420px] bg-white shadow-2xl flex flex-col animate-in slide-in-from-left-8 duration-300">
            {/* Header */}
            <div className="flex items-center gap-3 p-5 border-b border-slate-100 shrink-0">
              {painelTerceiros === "detalhe" ? (
                <button
                  onClick={() => { setPainelTerceiros("lista"); setTerceiroDetalhe(null); }}
                  className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              ) : (
                <button
                  onClick={() => { setPainelTerceiros("fechado"); setTerceiroDetalhe(null); }}
                  className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}
              <div className="flex-1 min-w-0">
                <h2 className="text-base font-bold text-slate-900 truncate">
                  {painelTerceiros === "detalhe" ? "Detalhe da Inscrição" : "Inscrições de Terceiros"}
                </h2>
                {painelTerceiros === "lista" && (
                  <p className="text-xs text-slate-500 truncate mt-0.5">
                    Inscrições feitas por {modalDetalhes?.nomeAtleta ?? "este atleta"}
                  </p>
                )}
              </div>
              <button
                onClick={() => { setPainelTerceiros("fechado"); setTerceiroDetalhe(null); }}
                className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Conteúdo */}
            <div className="flex-1 overflow-y-auto p-5">
              {painelTerceiros === "lista" && (
                <>
                  {loadingTerceiros && (
                    <div className="flex items-center justify-center py-12">
                      <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
                    </div>
                  )}

                  {erroTerceiros && !loadingTerceiros && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 px-4 py-3 bg-red-50 text-red-700 rounded-xl text-sm border border-red-100">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        {erroTerceiros}
                      </div>
                      <button
                        onClick={() => modalDetalhes && abrirTerceiros(modalDetalhes)}
                        className="w-full px-4 py-2.5 bg-slate-100 text-slate-700 font-semibold rounded-xl hover:bg-slate-200 transition-colors text-sm"
                      >
                        Tentar novamente
                      </button>
                    </div>
                  )}

                  {!loadingTerceiros && !erroTerceiros && terceirosInscricoes.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-12 text-center gap-3">
                      <Users className="w-10 h-10 text-slate-300" />
                      <p className="text-sm text-slate-500">Nenhuma inscrição de terceiros encontrada para este atleta neste evento.</p>
                    </div>
                  )}

                  {!loadingTerceiros && terceirosInscricoes.length > 0 && (
                    <div className="space-y-2">
                      {terceirosInscricoes.map((insc) => {
                        const cfg = getStatusConfig(insc);
                        return (
                          <button
                            key={insc.id}
                            onClick={() => { setTerceiroDetalhe(insc); setPainelTerceiros("detalhe"); }}
                            className="w-full text-left p-4 bg-white rounded-xl border border-slate-200 hover:border-slate-300 hover:shadow-sm transition-all"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-900 text-sm truncate">{insc.nomeAtleta}</span>
                              <span className={`shrink-0 inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold rounded-md border ${cfg.borderColor} ${cfg.bgColor} ${cfg.color}`}>
                                {cfg.label}
                              </span>
                            </div>
                            <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-500">
                              <span>{insc.categoria.nome} — {insc.categoria.distancia}</span>
                              {insc.numero && <span className="font-mono font-bold text-slate-600">#{String(insc.numero).padStart(4, "0")}</span>}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </>
              )}

              {painelTerceiros === "detalhe" && terceiroDetalhe && (
                <div className="space-y-8 pb-8">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-500">Status Atual</span>
                    <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider rounded-md border ${getStatusConfig(terceiroDetalhe).borderColor} ${getStatusConfig(terceiroDetalhe).bgColor} ${getStatusConfig(terceiroDetalhe).color}`}>
                      {getStatusConfig(terceiroDetalhe).label}
                    </span>
                  </div>

                  <div className="space-y-4 relative">
                    <div className="absolute -left-6 w-1 h-full bg-blue-500 rounded-r-md opacity-20" />
                    <h3 className="text-sm font-bold tracking-tight text-slate-900 uppercase">Atleta</h3>
                    <div className="grid grid-cols-2 gap-y-4 gap-x-2 text-sm">
                      <div className="col-span-2 sm:col-span-1">
                        <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Nome</span>
                        <span className="text-slate-900 font-semibold">{terceiroDetalhe.nomeAtleta}</span>
                      </div>
                      <div className="col-span-2 sm:col-span-1">
                        <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">CPF</span>
                        <span className="text-slate-900 font-medium font-mono">{formatCPF(terceiroDetalhe.cpf)}</span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Email</span>
                        <span className="text-slate-900 font-medium">{terceiroDetalhe.email}</span>
                      </div>
                      <div className="col-span-2 sm:col-span-1">
                        <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Categoria</span>
                        <span className="text-slate-900 font-medium">{terceiroDetalhe.categoria.nome} — {terceiroDetalhe.categoria.distancia}</span>
                      </div>
                      <div className="col-span-2 sm:col-span-1">
                        <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Nº Inscrição</span>
                        <span className="text-slate-900 font-bold font-mono">#{terceiroDetalhe.numero || "—"}</span>
                      </div>
                    </div>
                  </div>

                  <div className="h-px w-full bg-slate-200/60" />

                  <div className="space-y-4">
                    <h3 className="text-sm font-bold tracking-tight text-slate-900 uppercase">Resumo Financeiro</h3>
                    <div className="bg-white rounded-xl border border-slate-200/60 shadow-sm p-4 space-y-3 font-mono text-sm">
                      <div className="flex justify-between items-center text-slate-500">
                        <span>Inscrição base</span>
                        <span className="text-slate-900">{formatCurrency(terceiroDetalhe.valorInscricao)}</span>
                      </div>
                      {terceiroDetalhe.valorDesconto > 0 && (
                        <div className="flex justify-between items-center text-emerald-600">
                          <span>Desconto aplicado</span>
                          <span>-{formatCurrency(terceiroDetalhe.valorDesconto)}</span>
                        </div>
                      )}
                      {terceiroDetalhe.valorTaxaServico > 0 && (
                        <div className="flex justify-between items-center text-slate-500">
                          <span>Taxa de serviço</span>
                          <span className="text-slate-700">{formatCurrency(terceiroDetalhe.valorTaxaServico)}</span>
                        </div>
                      )}
                      <div className="border-t border-dashed border-slate-300 my-2 pt-3 flex justify-between items-center bg-slate-50 -mx-4 px-4 pb-2 rounded-b-lg">
                        <span className="text-slate-900 font-bold uppercase tracking-tight">Valor Final</span>
                        <span className="text-lg font-black text-[#ed7424]">{formatCurrency(terceiroDetalhe.valorFinal)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Ações */}
                  <div className="pt-2 space-y-2">
                    <button
                      onClick={() => handlePrint(terceiroDetalhe)}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-slate-100 text-slate-700 border border-slate-200 font-semibold rounded-xl hover:bg-slate-200 transition-all font-sans"
                    >
                      <Printer className="w-4 h-4" />
                      Imprimir Comprovante
                    </button>
                    {terceiroDetalhe.status !== "CONFIRMADA" && terceiroDetalhe.status !== "CANCELADA" && (
                      <button
                        onClick={() => {
                          setModalConfirmar(terceiroDetalhe);
                          setPainelTerceiros("fechado");
                          setTerceiroDetalhe(null);
                        }}
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 bg-emerald-500 text-white shadow-sm shadow-emerald-500/20 font-bold rounded-xl hover:bg-emerald-600 transition-all font-sans"
                      >
                        <UserCheck className="w-5 h-5" />
                        Confirmar Manualmente
                      </button>
                    )}
                    {terceiroDetalhe.status !== "CANCELADA" && (
                      <button
                        onClick={() => {
                          setErroReembolso(null);
                          setMotivoReembolso("");
                          setModalReembolso(terceiroDetalhe);
                          setPainelTerceiros("fechado");
                          setTerceiroDetalhe(null);
                        }}
                        className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-red-50 text-red-600 border border-red-200 font-semibold rounded-xl hover:bg-red-100 transition-all font-sans"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
                        </svg>
                        Reembolso
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Modal Criar Inscrição Manual */}
      {modalCriar && (
        <div
          className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center p-4"
          onClick={() => { setModalCriar(false); setKitSelecionadoId(""); setKitSelecoes({}); setExtrasSelecao({}); setContaVinculada(null); setBuscarContaAberto(false); setBuscaQuery(""); setBuscaResultados([]); }}
        >
          <div
            className="bg-white rounded-2xl border border-slate-100 w-full max-w-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <UserPlus className="w-5 h-5 text-[#ed7424]" />
                <h2 className="text-xl font-bold text-slate-900">Criar Inscrição Manual</h2>
              </div>
              <button
                onClick={() => { setModalCriar(false); setKitSelecionadoId(""); setKitSelecoes({}); setExtrasSelecao({}); setContaVinculada(null); setBuscarContaAberto(false); setBuscaQuery(""); setBuscaResultados([]); }}
                className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {erroCriar && (
                <div className="flex items-center gap-3 px-4 py-3 bg-red-50 text-red-700 rounded-xl border border-red-100 text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {erroCriar}
                </div>
              )}

              {/* Vincular conta existente */}
              {contaVinculada ? (
                <div className="flex items-center gap-3 px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-xl">
                  <div className="w-9 h-9 rounded-full bg-emerald-500 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                    {contaVinculada.nome.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-emerald-900 truncate">{contaVinculada.nome}</p>
                    <p className="text-xs text-emerald-700 truncate">{contaVinculada.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={desvincularConta}
                    className="text-xs font-semibold text-emerald-700 hover:text-red-600 transition-colors flex-shrink-0"
                  >
                    Desvincular
                  </button>
                </div>
              ) : (
                <div>
                  <button
                    type="button"
                    onClick={() => setBuscarContaAberto((v) => !v)}
                    className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 hover:border-slate-300 text-slate-700 font-semibold text-sm rounded-xl transition-colors"
                  >
                    <svg className="w-4 h-4 text-[#ed7424]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
                    </svg>
                    Vincular a uma conta existente
                  </button>

                  {buscarContaAberto && (
                    <div className="mt-2 relative">
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                        <input
                          autoFocus
                          type="text"
                          placeholder="Buscar por nome, CPF ou e-mail..."
                          value={buscaQuery}
                          onChange={(e) => handleBuscaChange(e.target.value)}
                          className="w-full pl-9 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424] bg-white"
                        />
                        {buscando && (
                          <div className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 border-2 border-slate-200 border-t-[#ed7424] rounded-full animate-spin" />
                        )}
                      </div>

                      {buscaResultados.length > 0 && (
                        <div className="absolute z-50 w-full mt-1 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden">
                          {buscaResultados.map((u) => (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => vincularConta(u)}
                              className="w-full flex items-center gap-3 px-4 py-3 hover:bg-slate-50 transition-colors text-left border-b border-slate-50 last:border-0"
                            >
                              <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-white font-bold text-xs flex-shrink-0">
                                {u.nome.charAt(0).toUpperCase()}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold text-slate-900 truncate">{u.nome}</p>
                                <p className="text-xs text-slate-500 truncate">{u.email} · {u.cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4")}</p>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}

                      {buscaQuery.length >= 2 && !buscando && buscaResultados.length === 0 && (
                        <p className="mt-2 text-xs text-slate-400 text-center">Nenhuma conta encontrada</p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Categoria */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Categoria</label>
                <div ref={categoriaCriarRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setCategoriaCriarAberta((v) => !v)}
                    className={`w-full flex items-center gap-2 px-4 py-2.5 bg-white border rounded-xl text-sm font-medium transition-all ${categoriaCriarAberta
                      ? "border-[#ed7424] ring-1 ring-[#ed7424] text-[#ed7424]"
                      : formCriar.categoriaId
                        ? "border-[#ed7424]/50 text-slate-700"
                        : "border-slate-200 text-slate-700 hover:border-slate-300"
                      }`}
                  >
                    <span className="flex-1 text-left truncate">
                      {formCriar.categoriaId
                        ? categoriasVisiveis.find((c) => c.id === formCriar.categoriaId)?.nome ?? "Selecione uma categoria"
                        : "Selecione uma categoria"}
                    </span>
                    <ChevronDown className={`w-4 h-4 flex-shrink-0 text-slate-400 transition-transform ${categoriaCriarAberta ? "rotate-180" : ""}`} />
                  </button>
                  {categoriaCriarAberta && (
                    <div className="absolute left-0 top-full mt-2 w-full bg-white border border-slate-200 rounded-2xl shadow-xl shadow-slate-200/60 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                      <div className="p-1.5">
                        {categoriasVisiveis.map((cat, idx) => (
                          <div key={cat.id}>
                            {idx > 0 && <div className="mx-3 border-t border-slate-100" />}
                            <button
                              type="button"
                              onClick={() => { setFormCriar(f => ({ ...f, categoriaId: cat.id })); setCategoriaCriarAberta(false); }}
                              className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors text-left ${formCriar.categoriaId === cat.id
                                ? "bg-[#ed7424]/10 text-[#ed7424] font-semibold"
                                : "text-slate-700 hover:bg-slate-50"
                                }`}
                            >
                              {formCriar.categoriaId === cat.id && (
                                <span className="w-1.5 h-1.5 rounded-full bg-[#ed7424] flex-shrink-0" />
                              )}
                              <span className={formCriar.categoriaId === cat.id ? "" : "pl-3.5"}>{cat.nome}</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Kit */}
              {kitsEvento.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Kit <span className="text-slate-400 font-normal text-xs">(opcional)</span>
                  </label>
                  <div ref={kitRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setKitAberto((v) => !v)}
                      className={`w-full flex items-center gap-2 px-4 py-2.5 bg-white border rounded-xl text-sm font-medium transition-all ${kitAberto
                        ? "border-[#ed7424] ring-1 ring-[#ed7424] text-[#ed7424]"
                        : kitSelecionadoId
                          ? "border-[#ed7424]/50 text-slate-700"
                          : "border-slate-200 text-slate-700 hover:border-slate-300"
                        }`}
                    >
                      <span className="flex-1 text-left truncate">
                        {kitSelecionadoId
                          ? kitsEvento.find((k) => k.id === kitSelecionadoId)?.nome
                          : "Selecione um kit (opcional)"}
                      </span>
                      <ChevronDown className={`w-4 h-4 flex-shrink-0 text-slate-400 transition-transform ${kitAberto ? "rotate-180" : ""}`} />
                    </button>
                    {kitAberto && (
                      <div className="absolute left-0 top-full mt-2 w-full bg-white border border-slate-200 rounded-2xl shadow-xl shadow-slate-200/60 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                        <div className="p-1.5">
                          <button
                            type="button"
                            onClick={() => { setKitSelecionadoId(""); setKitSelecoes({}); setExtrasSelecao({}); setKitAberto(false); }}
                            className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors text-left ${!kitSelecionadoId ? "bg-[#ed7424]/10 text-[#ed7424] font-semibold" : "text-slate-700 hover:bg-slate-50"
                              }`}
                          >
                            {!kitSelecionadoId
                              ? <span className="w-1.5 h-1.5 rounded-full bg-[#ed7424] flex-shrink-0" />
                              : <span className="w-1.5 h-1.5 flex-shrink-0" />}
                            <span className="pl-2">Nenhum kit</span>
                          </button>
                          {kitsEvento.map((kit) => (
                            <div key={kit.id}>
                              <div className="mx-3 border-t border-slate-100" />
                              <button
                                type="button"
                                onClick={() => { setKitSelecionadoId(kit.id); setKitSelecoes({}); setExtrasSelecao(Object.fromEntries(kit.itens.map(i => [i.id, true]))); setKitAberto(false); }}
                                className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors text-left ${kitSelecionadoId === kit.id ? "bg-[#ed7424]/10 text-[#ed7424] font-semibold" : "text-slate-700 hover:bg-slate-50"
                                  }`}
                              >
                                {kitSelecionadoId === kit.id
                                  ? <span className="w-1.5 h-1.5 rounded-full bg-[#ed7424] flex-shrink-0" />
                                  : <span className="w-1.5 h-1.5 flex-shrink-0" />}
                                <span className="pl-2">{kit.nome}</span>
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Itens do kit selecionado */}
                  {kitSelecionadoId && (() => {
                    const kit = kitsEvento.find((k) => k.id === kitSelecionadoId)!;
                    return (
                      <div className="mt-2 rounded-xl border border-slate-200 overflow-hidden">
                        {kit.itens.map((item, idx) => {
                          const checked = extrasSelecao[item.id] ?? true;
                          const obrigatorio = !item.isOpcional;
                          return (
                            <div
                              key={item.id}
                              className={`px-4 py-3 transition-colors ${checked ? "bg-white" : "bg-slate-50"
                                } ${idx > 0 ? "border-t border-slate-100" : ""}`}
                            >
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <button
                                    type="button"
                                    disabled={obrigatorio}
                                    onClick={() => { if (!obrigatorio) setExtrasSelecao((s) => ({ ...s, [item.id]: !checked })); }}
                                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${obrigatorio ? "cursor-not-allowed opacity-70" : "cursor-pointer"} ${checked ? "bg-[#ed7424]" : "bg-slate-300"}`}
                                  >
                                    <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-4" : "translate-x-0.5"
                                      }`} />
                                  </button>
                                  <span className={`text-sm font-medium truncate transition-colors ${checked ? "text-slate-800" : "text-slate-400"
                                    }`}>{item.nome}</span>
                                </div>
                                {obrigatorio && (
                                  <span className="text-xs px-2 py-0.5 bg-blue-50 text-blue-600 rounded-full font-medium shrink-0">incluído</span>
                                )}
                                {item.isOpcional && (!item.preco || item.preco === 0) && (
                                  <span className="text-xs px-2 py-0.5 bg-emerald-50 text-emerald-600 rounded-full font-medium shrink-0">gratuito</span>
                                )}
                                {item.isOpcional && item.preco != null && item.preco > 0 && (
                                  <span className="text-xs px-2 py-0.5 bg-amber-50 text-amber-700 rounded-full font-medium shrink-0">
                                    {(item.preco / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                                  </span>
                                )}
                              </div>
                              {checked && item.temTamanhos && (
                                <div className="flex flex-wrap gap-1.5 mt-2.5 ml-11">
                                  {item.tamanhos.map((t) => (
                                    <button
                                      key={t.id}
                                      type="button"
                                      onClick={() => setKitSelecoes((s) => ({ ...s, [item.id]: t.nome }))}
                                      className={`h-8 min-w-[2rem] px-2 rounded-lg text-xs font-semibold border transition-all ${kitSelecoes[item.id] === t.nome
                                        ? "border-[#ed7424] bg-[#ed7424]/10 text-[#ed7424]"
                                        : "border-slate-200 text-slate-500 hover:border-slate-300 bg-white"
                                        }`}
                                    >{t.nome}</button>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Nome + CPF */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Nome completo</label>
                  <input
                    type="text"
                    value={formCriar.nomeAtleta}
                    onChange={(e) => setFormCriar(f => ({ ...f, nomeAtleta: e.target.value }))}
                    placeholder="Nome do atleta"
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">CPF</label>
                  <input
                    type="text"
                    value={formCriar.cpf}
                    onChange={(e) => {
                      const v = e.target.value.replace(/\D/g, "").slice(0, 11);
                      const mask = v.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4")
                        .replace(/(\d{3})(\d{3})(\d{3})/, "$1.$2.$3")
                        .replace(/(\d{3})(\d{3})/, "$1.$2")
                        .replace(/(\d{3})/, "$1");
                      setFormCriar(f => ({ ...f, cpf: mask }));
                      if (v.length < 11) { resetCpfStatus(); }
                      if (v.length === 11) {
                        buscarPorCpf(v).then((dados) => {
                          if (dados) setFormCriar(f => ({
                            ...f,
                            nomeAtleta: dados.nome ?? f.nomeAtleta,
                            dataNascimento: dados.dataNascimento ?? f.dataNascimento,
                            sexo: dados.sexo ?? f.sexo,
                          }));
                        });
                      }
                    }}
                    placeholder="000.000.000-00"
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                  />
                  {cpfStatus !== "idle" && (
                    <div className={`mt-2 flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg ${CPF_STATUS_BADGE[cpfStatus] ?? ""}`}>
                      {cpfStatus === "buscando" && <Loader2 className="w-3 h-3 animate-spin shrink-0" />}
                      <span>{CPF_STATUS_TEXT[cpfStatus]}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Email + Telefone */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">E-mail</label>
                  <input
                    type="email"
                    value={formCriar.email}
                    onChange={(e) => setFormCriar(f => ({ ...f, email: e.target.value }))}
                    placeholder="atleta@email.com"
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Telefone</label>
                  <input
                    type="text"
                    value={formCriar.telefone}
                    onChange={(e) => {
                      const v = e.target.value.replace(/\D/g, "").slice(0, 11);
                      const mask = v.length === 11
                        ? v.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3")
                        : v.replace(/(\d{2})(\d{4})(\d{0,4})/, "($1) $2-$3");
                      setFormCriar(f => ({ ...f, telefone: mask }));
                    }}
                    placeholder="(00) 00000-0000"
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>
              </div>

              {/* Data nascimento + Sexo */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Data de nascimento</label>
                  <input
                    type="date"
                    value={formCriar.dataNascimento}
                    onChange={(e) => setFormCriar(f => ({ ...f, dataNascimento: e.target.value }))}
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Sexo</label>
                  <select
                    value={formCriar.sexo}
                    onChange={(e) => setFormCriar(f => ({ ...f, sexo: e.target.value }))}
                    className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424]"
                  >
                    <option value="">Selecione</option>
                    <option value="M">Masculino</option>
                    <option value="F">Feminino</option>
                  </select>
                </div>
              </div>

              {/* Cidade + Estado */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Cidade</label>
                  <input
                    type="text"
                    value={formCriar.cidade}
                    onChange={(e) => setFormCriar(f => ({ ...f, cidade: e.target.value }))}
                    placeholder="Cidade"
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Estado</label>
                  <select
                    value={formCriar.estado}
                    onChange={(e) => setFormCriar(f => ({ ...f, estado: e.target.value }))}
                    className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424]"
                  >
                    <option value="">Selecione</option>
                    {UFS.map((uf) => (
                      <option key={uf} value={uf}>{uf}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Aviso */}
              <div className="flex items-start gap-3 px-4 py-3 bg-amber-50 rounded-xl border border-amber-100 text-sm text-amber-800">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                <span>A inscrição será criada com status <strong>Confirmada</strong> e valor <strong>R$ 0,00</strong>. O número do peito será gerado automaticamente.</span>
              </div>

              {/* Botões */}
              <div className="flex gap-3 pt-2 border-t border-slate-100">
                <button
                  onClick={() => { setModalCriar(false); setKitSelecionadoId(""); setKitSelecoes({}); setExtrasSelecao({}); setContaVinculada(null); setBuscarContaAberto(false); setBuscaQuery(""); setBuscaResultados([]); }}
                  className="flex-1 px-4 py-3 bg-slate-100 text-slate-700 font-semibold rounded-xl hover:bg-slate-200 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleCriarInscricao}
                  disabled={criandoInscricao}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 bg-[#ed7424] text-white font-semibold rounded-xl hover:bg-[#de5a1a] transition-colors disabled:opacity-60"
                >
                  {criandoInscricao ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Criando...
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" />
                      Criar inscrição
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Click outside to close menu */}
      {menuAberto && (
        <div className="fixed inset-0 z-10" onClick={() => setMenuAberto(null)} />
      )}

      {/* Modal Banir CPF */}
      {modalBanirCpf && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60" onClick={() => !banindoCpf && setModalBanirCpf(null)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            {/* Header Red */}
            <div className="bg-red-600 px-6 py-5 flex items-start gap-4">
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                <Ban className="w-5 h-5 text-white" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-white">Banir CPF da Plataforma</h3>
                <p className="text-red-100 text-sm mt-0.5">Esta ação impedirá novas inscrições para este documento.</p>
              </div>
            </div>

            <div className="p-6 space-y-5">
              {/* Alert Info */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
                <p className="text-xs text-slate-500 font-medium uppercase tracking-wider mb-1">Atleta selecionado</p>
                <p className="font-bold text-slate-900">{modalBanirCpf.nomeAtleta}</p>
                <p className="font-mono text-sm text-slate-600 mt-0.5">{formatCPF(modalBanirCpf.cpf)}</p>
              </div>

              {erroBanimento && (
                <div className="flex items-center gap-2 px-4 py-3 bg-red-50 text-red-700 rounded-xl text-sm border border-red-100">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {erroBanimento}
                </div>
              )}

              {/* Form Motivo */}
              <div>
                <label className="block text-sm font-semibold text-slate-900 mb-1.5">
                  Motivo do banimento <span className="text-slate-400 font-normal">(opcional)</span>
                </label>
                <textarea
                  value={motivoBanimento}
                  onChange={(e) => setMotivoBanimento(e.target.value)}
                  placeholder="Ex: Fraude de pagamento, Chargeback, Pedido da organização..."
                  rows={3}
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-red-500 focus:ring-1 focus:ring-red-500 resize-none"
                />
                <p className="text-xs text-slate-500 mt-2">O motivo ficará visível apenas para os administradores no histórico da plataforma.</p>
              </div>

              {/* Ações */}
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setModalBanirCpf(null)}
                  disabled={!!banindoCpf}
                  className="flex-1 px-4 py-3 bg-slate-100 text-slate-700 font-semibold rounded-xl hover:bg-slate-200 transition-colors disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  onClick={confirmarBanimento}
                  disabled={!!banindoCpf}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 bg-red-600 text-white font-semibold rounded-xl hover:bg-red-700 transition-colors disabled:opacity-60"
                >
                  {banindoCpf ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Banindo...
                    </>
                  ) : (
                    <>
                      <Ban className="w-4 h-4" />
                      Confirmar Banimento
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Desbanir Atleta */}
      {modalDesbanirCpf && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-slate-900/60" onClick={() => !desbanindo && setModalDesbanirCpf(null)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="bg-emerald-600 px-6 py-5 flex items-start gap-4">
              <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-white" />
              </div>
              <div className="flex-1">
                <h3 className="text-lg font-bold text-white">Desbanir CPF da Plataforma</h3>
                <p className="text-emerald-100 text-sm mt-0.5">O atleta poderá realizar novas inscrições.</p>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                <p className="text-sm font-semibold text-slate-900">{modalDesbanirCpf.nomeAtleta}</p>
                <p className="font-mono text-sm text-slate-600 mt-0.5">{formatCPF(modalDesbanirCpf.cpf)}</p>
              </div>
              {erroDesbanir && (
                <div className="flex items-center gap-2 px-4 py-3 bg-red-50 text-red-700 rounded-xl text-sm border border-red-100">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {erroDesbanir}
                </div>
              )}
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setModalDesbanirCpf(null)}
                  disabled={desbanindo}
                  className="flex-1 px-4 py-3 bg-slate-100 text-slate-700 font-semibold rounded-xl hover:bg-slate-200 transition-colors disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  onClick={confirmarDesbanir}
                  disabled={desbanindo}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 bg-emerald-600 text-white font-semibold rounded-xl hover:bg-emerald-700 transition-colors disabled:opacity-60"
                >
                  {desbanindo ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Desbanindo...
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      Confirmar Desbanir
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Reembolso */}
      {modalReembolso && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Reembolsar Inscrição</h2>
                <p className="text-sm text-slate-500 mt-0.5">{modalReembolso.nomeAtleta}</p>
              </div>
              <button
                onClick={() => { setModalReembolso(null); setErroReembolso(null); }}
                className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="bg-purple-50 rounded-xl p-4 flex items-center justify-between">
                <span className="text-sm text-purple-700 font-medium">Valor pago</span>
                <span className="text-lg font-bold text-purple-700">
                  {new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(modalReembolso.valorFinal / 100)}
                </span>
              </div>
              {erroReembolso && (
                <div className="flex items-center gap-2 px-4 py-3 bg-red-50 text-red-700 rounded-xl text-sm border border-red-100">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {erroReembolso}
                </div>
              )}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5">
                  Motivo <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={motivoReembolso}
                  onChange={(e) => setMotivoReembolso(e.target.value)}
                  placeholder="Ex: Solicitação do atleta, evento cancelado..."
                  rows={3}
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-purple-500 resize-none"
                />
              </div>
              <div className="flex gap-3 pt-1">
                <button
                  onClick={() => { setModalReembolso(null); setErroReembolso(null); }}
                  className="flex-1 px-4 py-2.5 bg-slate-100 text-slate-700 rounded-xl font-medium hover:bg-slate-200 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleReembolsar}
                  disabled={reembolsando || !motivoReembolso.trim()}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-purple-600 text-white rounded-xl font-medium hover:bg-purple-700 transition-colors disabled:opacity-60"
                >
                  {reembolsando ? <Loader2 className="w-4 h-4 animate-spin" /> : <ReceiptText className="w-4 h-4" />}
                  Confirmar Reembolso
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Modal Confirmar Inscrição Manual */}
      {modalConfirmar && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-md overflow-hidden animate-in fade-in zoom-in-95 duration-200 border border-slate-100">
            {/* Header com ícone de sucesso em verde sutil */}
            <div className="bg-emerald-50/50 p-6 flex flex-col items-center justify-center border-b border-emerald-100/50 text-center relative">
              <button
                onClick={() => setModalConfirmar(null)}
                className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 hover:bg-white rounded-full transition-colors"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="w-16 h-16 bg-white rounded-2xl shadow-sm border border-emerald-100 flex items-center justify-center mb-4 text-emerald-500">
                <UserCheck className="w-8 h-8" />
              </div>
              <h2 className="text-xl font-extrabold text-slate-900 mb-1">Confirmar Manualmente?</h2>
              <p className="text-sm text-slate-500 font-medium px-4">
                Você esta prestes a confirmar a inscrição de <br />
                <strong className="text-slate-700">{modalConfirmar.nomeAtleta}</strong>.
              </p>
            </div>

            <div className="p-6">
              <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 mb-6">
                <div className="flex justify-between items-center text-sm font-medium mb-2">
                  <span className="text-slate-500">Valor Base:</span>
                  <span className="text-slate-900">{new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(modalConfirmar.valorInscricao / 100)}</span>
                </div>
                <div className="flex justify-between items-center text-sm font-medium mb-3">
                  <span className="text-slate-500">Categoria:</span>
                  <span className="text-slate-900 text-right">{modalConfirmar.categoria.nome}</span>
                </div>
                <div className="border-t border-slate-200/60 pt-3 flex justify-between items-center text-sm font-bold">
                  <span className="text-slate-900">Total a repassar</span>
                  <span className="text-[#ed7424] text-lg">{new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(modalConfirmar.valorFinal / 100)}</span>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => setModalConfirmar(null)}
                  disabled={confirmandoManual}
                  className="flex-1 px-4 py-3 bg-slate-100 text-slate-700 font-bold rounded-xl hover:bg-slate-200 transition-colors disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  onClick={confirmarInscricaoManual}
                  disabled={confirmandoManual}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 bg-emerald-500 text-white font-bold rounded-xl hover:bg-emerald-600 transition-colors disabled:opacity-60 shadow-sm shadow-emerald-500/20"
                >
                  {confirmandoManual ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Confirmando...
                    </>
                  ) : (
                    <>
                      <CheckCircle className="w-4 h-4" />
                      Confirmar
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
