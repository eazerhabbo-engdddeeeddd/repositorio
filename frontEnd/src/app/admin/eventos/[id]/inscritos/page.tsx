"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import type { Kit } from "@/types/kit";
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
  Mail,
  Phone,
  Loader2,
  Calendar,
  MapPin,
  ChevronDown,
  ChevronRight,
  RefreshCw,
  X,
  FileSpreadsheet,
  UserCheck,
  UserX,
  Eye,
  UserPlus,
  ShieldBan,
  ReceiptText,
} from "lucide-react";

interface Inscricao {
  id: string;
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
  lote: {
    id: string;
    nome: string;
  };
  pagamentos?: Array<{
    id: string;
    status: string;
    metodoPagamento: string;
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

const UFS = ["AC","AL","AM","AP","BA","CE","DF","ES","GO","MA","MG","MS","MT","PA","PB","PE","PI","PR","RJ","RN","RO","RR","RS","SC","SE","SP","TO"];

interface Estatisticas {
  status: string;
  _count: number;
}

const statusConfig: Record<string, { label: string; color: string; bgColor: string; icon: any }> = {
  CONFIRMADA: {
    label: "Confirmada",
    color: "text-emerald-700",
    bgColor: "bg-emerald-50",
    icon: CheckCircle,
  },
  PENDENTE_PAGAMENTO: {
    label: "Pendente",
    color: "text-yellow-700",
    bgColor: "bg-yellow-50",
    icon: CreditCard,
  },
  AGUARDANDO_CONFIRMACAO: {
    label: "Aguardando",
    color: "text-blue-700",
    bgColor: "bg-blue-50",
    icon: Clock,
  },
  CANCELADA: {
    label: "Cancelada",
    color: "text-red-700",
    bgColor: "bg-red-50",
    icon: XCircle,
  },
  EXPIRADA: {
    label: "Cancelada",
    color: "text-red-700",
    bgColor: "bg-red-50",
    icon: XCircle,
  },
  REEMBOLSADA: {
    label: "Cancelada",
    color: "text-red-700",
    bgColor: "bg-red-50",
    icon: XCircle,
  },
};

function getStatusConfig(inscricao: Inscricao): { label: string; color: string; bgColor: string; icon: any } {
  const { status, pagamentos } = inscricao;
  const pag = pagamentos?.[0];

  if (status === "CONFIRMADA") return statusConfig.CONFIRMADA;
  if (status === "PENDENTE_PAGAMENTO") return statusConfig.PENDENTE_PAGAMENTO;
  if (status === "AGUARDANDO_CONFIRMACAO") return statusConfig.AGUARDANDO_CONFIRMACAO;

  if (status === "REEMBOLSADA") {
    return { label: "Reembolsada", color: "text-purple-700", bgColor: "bg-purple-50", icon: RefreshCw };
  }

  if (status === "CANCELADA" || status === "EXPIRADA") {
    if (pag?.metodoPagamento === "PIX" && pag?.status === "EXPIRADO") {
      return { label: "PIX Expirado", color: "text-orange-700", bgColor: "bg-orange-50", icon: Clock };
    }
    if (pag?.status === "RECUSADO") {
      return { label: "Cartão Recusado", color: "text-red-700", bgColor: "bg-red-50", icon: CreditCard };
    }
    return { label: "Cancelada", color: "text-red-700", bgColor: "bg-red-50", icon: XCircle };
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
  const [evento, setEvento] = useState<Evento | null>(null);
  const [inscricoes, setInscricoes] = useState<Inscricao[]>([]);
  const [estatisticas, setEstatisticas] = useState<Estatisticas[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Filtros
  const [filtroStatus, setFiltroStatus] = useState<string>("TODOS");
  const [filtroCategoria, setFiltroCategoria] = useState<string>("TODAS");
  const [statusAberto, setStatusAberto] = useState(false);
  const [categoriaAberta, setCategoriaAberta] = useState(false);
  const statusRef = useRef<HTMLDivElement>(null);
  const categoriaRef = useRef<HTMLDivElement>(null);
  const [categoriaCriarAberta, setCategoriaCriarAberta] = useState(false);
  const categoriaCriarRef = useRef<HTMLDivElement>(null);
  const [busca, setBusca] = useState("");
  const [menuAberto, setMenuAberto] = useState<string | null>(null);
  const [submenuStatus, setSubmenuStatus] = useState<string | null>(null);
  const [modalDetalhes, setModalDetalhes] = useState<Inscricao | null>(null);

  // Banimento de CPF
  const [banindoCpf, setBanindoCpf] = useState<string | null>(null);

  // Reembolso
  const [modalReembolso, setModalReembolso] = useState<Inscricao | null>(null);
  const [motivoReembolso, setMotivoReembolso] = useState("");
  const [reembolsando, setReembolsando] = useState(false);
  const [erroReembolso, setErroReembolso] = useState<string | null>(null);

  // Modal criar inscrição manual
  const [modalCriar, setModalCriar] = useState(false);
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
      // Buscar evento
      const eventoRes = await apiFetch(`/eventos/admin/${params.id}`);

      if (eventoRes.ok) {
        const eventoData = await eventoRes.json();
        setEvento(eventoData.evento);
      }

      // Buscar inscrições
      const inscricoesRes = await apiFetch(`/inscricoes/evento/${params.id}`);

      if (inscricoesRes.ok) {
        const data = await inscricoesRes.json();
        setInscricoes(data.inscricoes);
        setEstatisticas(data.estatisticas);
      }

      // Buscar categorias do evento para o modal de criação
      const catsRes = await apiFetch(`/eventos/${params.id}/categorias`);
      if (catsRes.ok) {
        const catsData = await catsRes.json();
        setCategoriasEvento(catsData.categorias ?? []);
      }

      // Buscar kits do evento para o modal de criação
      const kitsRes = await apiFetch(`/kits/evento/${params.id}`);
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

  async function handleConfirmar(inscricaoId: string) {
    if (!confirm("Confirmar esta inscrição manualmente?")) return;

    setActionLoading(inscricaoId);
    try {
      const response = await apiFetch(`/inscricoes/${inscricaoId}/confirmar`, {
        method: "PUT",
      });

      if (response.ok) {
        fetchDados();
      } else {
        const data = await response.json();
        alert(data.error || "Erro ao confirmar inscrição");
      }
    } catch (error) {
      alert("Erro ao confirmar inscrição");
    } finally {
      setActionLoading(null);
      setMenuAberto(null);
    }
  }

  async function handleCancelar(inscricaoId: string) {
    if (!confirm("Tem certeza que deseja cancelar esta inscrição?")) return;

    setActionLoading(inscricaoId);
    try {
      const response = await apiFetch(`/inscricoes/${inscricaoId}/cancelar`, {
        method: "PUT",
      });

      if (response.ok) {
        fetchDados();
      } else {
        const data = await response.json();
        alert(data.error || "Erro ao cancelar inscrição");
      }
    } catch (error) {
      alert("Erro ao cancelar inscrição");
    } finally {
      setActionLoading(null);
      setMenuAberto(null);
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
      const data = await res.json();
      if (!res.ok) {
        setErroReembolso(data.error || "Erro ao processar reembolso.");
        return;
      }
      setModalReembolso(null);
      setMotivoReembolso("");
      await fetchDados();
    } finally {
      setReembolsando(false);
    }
  }

  async function handleBanirCpf(inscricao: Inscricao) {
    const motivo = prompt(`Banir CPF de "${inscricao.nomeAtleta}"?\nMotivo (opcional):`);
    if (motivo === null) return; // cancelou
    setBanindoCpf(inscricao.cpf);
    setMenuAberto(null);
    try {
      const res = await apiFetch("/admin/cpf-bans", {
        method: "POST",
        body: JSON.stringify({ cpf: inscricao.cpf, motivo: motivo || undefined }),
      });
      if (res.ok) {
        alert(`CPF banido com sucesso.`);
      } else {
        const data = await res.json();
        alert(data.error || "Erro ao banir CPF.");
      }
    } finally {
      setBanindoCpf(null);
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
          const checked = extrasSelecao[item.id] !== undefined ? extrasSelecao[item.id] : item.preco === null;
          if (checked) {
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
      setKitSelecionadoId(""); setKitSelecoes({}); setExtrasSelecao({});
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
      "Lote",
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
      i.lote.nome,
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
        inscricao.numero.toString().includes(busca);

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

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-[#ed7424]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4">
        <div className="flex items-center gap-4">
          <Link
            href="/admin/eventos"
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-slate-900">Inscritos</h1>
            {evento && (
              <p className="text-slate-500 mt-1">
                {evento.titulo} - {formatDate(evento.dataEvento)}
              </p>
            )}
          </div>
          <button
            onClick={exportarCSV}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-50 text-emerald-600 font-semibold rounded-xl hover:bg-emerald-100 transition-colors"
          >
            <FileSpreadsheet className="w-5 h-5" />
            Exportar CSV
          </button>
        </div>
      </div>

      {/* Estatísticas */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-100">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center">
              <Users className="w-5 h-5 text-blue-600" />
            </div>
            <span className="text-slate-500 text-sm">Total</span>
          </div>
          <p className="text-3xl font-bold text-slate-900">{inscricoes.length}</p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-slate-100">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-emerald-600" />
            </div>
            <span className="text-slate-500 text-sm">Confirmadas</span>
          </div>
          <p className="text-3xl font-bold text-emerald-600">{totalConfirmadas}</p>
        </div>
        <div className="bg-white rounded-2xl p-5 border border-slate-100">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-red-50 rounded-xl flex items-center justify-center">
              <XCircle className="w-5 h-5 text-red-600" />
            </div>
            <span className="text-slate-500 text-sm">Canceladas</span>
          </div>
          <p className="text-3xl font-bold text-red-600">{totalCanceladas}</p>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500" />
          <input
            type="text"
            placeholder="Buscar por nome, CPF, email ou número..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="w-full pl-10 pr-4 py-3 bg-white border border-slate-100 rounded-xl text-slate-900 placeholder-gray-400 focus:outline-none focus:border-[#ed7424]"
          />
        </div>
        <div className="flex gap-3">
          {/* Filtro Status */}
          <div ref={statusRef} className="relative flex-shrink-0">
            <button
              onClick={() => { setStatusAberto((v) => !v); setCategoriaAberta(false); }}
              className={`flex items-center gap-2 pl-3 pr-3 py-3 bg-white border rounded-xl text-sm font-medium transition-all min-w-[170px] ${
                statusAberto ? "border-[#ed7424] ring-1 ring-[#ed7424] text-[#ed7424]"
                : filtroStatus !== "TODOS" ? "border-[#ed7424]/50 text-slate-700"
                : "border-slate-200 text-slate-700 hover:border-slate-300"
              }`}
            >
              <Filter className={`w-4 h-4 flex-shrink-0 ${filtroStatus !== "TODOS" ? "text-[#ed7424]" : "text-slate-400"}`} />
              <span className="flex-1 text-left truncate">{statusLabel}</span>
              <ChevronDown className={`w-4 h-4 flex-shrink-0 text-slate-400 transition-transform ${statusAberto ? "rotate-180" : ""}`} />
            </button>
            {statusAberto && (
              <div className="absolute left-0 top-full mt-2 w-52 bg-white border border-slate-200 rounded-2xl shadow-xl shadow-slate-200/60 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                <div className="p-1.5">
                  {STATUS_OPTS.map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => { setFiltroStatus(opt.value); setStatusAberto(false); }}
                      className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors text-left ${
                        filtroStatus === opt.value ? "bg-[#ed7424]/10 text-[#ed7424] font-semibold" : "text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {filtroStatus === opt.value && <span className="w-1.5 h-1.5 rounded-full bg-[#ed7424] flex-shrink-0" />}
                      <span className={filtroStatus === opt.value ? "" : "pl-3.5"}>{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Filtro Categoria */}
          <div ref={categoriaRef} className="relative flex-shrink-0">
            <button
              onClick={() => { setCategoriaAberta((v) => !v); setStatusAberto(false); }}
              className={`flex items-center gap-2 pl-3 pr-3 py-3 bg-white border rounded-xl text-sm font-medium transition-all min-w-[190px] ${
                categoriaAberta ? "border-[#ed7424] ring-1 ring-[#ed7424] text-[#ed7424]"
                : filtroCategoria !== "TODAS" ? "border-[#ed7424]/50 text-slate-700"
                : "border-slate-200 text-slate-700 hover:border-slate-300"
              }`}
            >
              <Filter className={`w-4 h-4 flex-shrink-0 ${filtroCategoria !== "TODAS" ? "text-[#ed7424]" : "text-slate-400"}`} />
              <span className="flex-1 text-left truncate">{categoriaLabel}</span>
              <ChevronDown className={`w-4 h-4 flex-shrink-0 text-slate-400 transition-transform ${categoriaAberta ? "rotate-180" : ""}`} />
            </button>
            {categoriaAberta && (
              <div className="absolute left-0 top-full mt-2 w-56 bg-white border border-slate-200 rounded-2xl shadow-xl shadow-slate-200/60 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                <div className="p-1.5">
                  {[{ id: "TODAS", nome: "Todas as categorias" }, ...categoriasVisiveis].map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => { setFiltroCategoria(cat.id); setCategoriaAberta(false); }}
                      className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors text-left ${
                        filtroCategoria === cat.id ? "bg-[#ed7424]/10 text-[#ed7424] font-semibold" : "text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {filtroCategoria === cat.id && <span className="w-1.5 h-1.5 rounded-full bg-[#ed7424] flex-shrink-0" />}
                      <span className={`truncate ${filtroCategoria === cat.id ? "" : "pl-3.5"}`}>{cat.nome}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <button
            onClick={() => { setModalCriar(true); setErroCriar(null); }}
            className="flex items-center gap-2 px-4 py-3 bg-[#ed7424] text-white text-sm font-semibold rounded-xl hover:bg-[#de5a1a] transition-colors whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            Criar inscrição
          </button>
        </div>
      </div>

      {/* Tabela de Inscrições */}
      {inscricoesFiltradas.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-2xl">
          <Users className="w-12 h-12 text-slate-400 mx-auto mb-3" />
          <h3 className="text-lg font-medium text-slate-900 mb-1">Nenhuma inscrição encontrada</h3>
          <p className="text-slate-500">
            {busca || filtroStatus !== "TODOS" || filtroCategoria !== "TODAS"
              ? "Tente ajustar os filtros"
              : "Este evento ainda não possui inscritos"}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-100">
          <div>
            <table className="w-full">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="text-left py-4 px-4 text-sm font-medium text-slate-500">#</th>
                  <th className="text-left py-4 px-4 text-sm font-medium text-slate-500">Atleta</th>
                  <th className="text-left py-4 px-4 text-sm font-medium text-slate-500">Categoria</th>
                  <th className="text-left py-4 px-4 text-sm font-medium text-slate-500">Status</th>
                  <th className="text-left py-4 px-4 text-sm font-medium text-slate-500">Valor</th>
                  <th className="text-left py-4 px-4 text-sm font-medium text-slate-500">Data</th>
                  <th className="text-right py-4 px-4 text-sm font-medium text-slate-500">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {inscricoesFiltradas.map((inscricao) => {
                  const config = getStatusConfig(inscricao);
                  const StatusIcon = config.icon;

                  return (
                    <tr
                      key={inscricao.id}
                      onClick={() => setModalDetalhes(inscricao)}
                      className="hover:bg-slate-50/50 transition-colors cursor-pointer"
                    >
                      <td className="py-4 px-4">
                        <span className="text-slate-500 font-mono text-sm">{inscricao.numero || "-"}</span>
                      </td>
                      <td className="py-4 px-4">
                        <div>
                          <p className="font-medium text-slate-900">{inscricao.nomeAtleta}</p>
                          <p className="text-sm text-slate-500">{inscricao.email}</p>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <div>
                          <p className="text-slate-900">{inscricao.categoria.nome}</p>
                          <p className="text-sm text-slate-500">{inscricao.categoria.distancia}</p>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-full ${config.bgColor} ${config.color}`}>
                          <StatusIcon className="w-3.5 h-3.5" />
                          {config.label}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        <span className="text-slate-900 font-medium">{formatCurrency(inscricao.valorFinal)}</span>
                        {inscricao.valorDesconto > 0 && (
                          <p className="text-xs text-emerald-600">-{formatCurrency(inscricao.valorDesconto)}</p>
                        )}
                      </td>
                      <td className="py-4 px-4">
                        <span className="text-slate-600 text-sm">{formatDate(inscricao.criadoEm)}</span>
                      </td>
                      <td className="py-4 px-4" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1 relative">
                          <button
                            onClick={() => setModalDetalhes(inscricao)}
                            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                            title="Ver detalhes"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setMenuAberto(menuAberto === inscricao.id ? null : inscricao.id)}
                            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>

                          {/* Menu dropdown */}
                          {menuAberto === inscricao.id && (
                            <div className="absolute right-0 top-full mt-1 w-48 bg-white border border-slate-200 rounded-xl shadow-lg z-50">
                              {/* Mudar Status com submenu hover */}
                              <div
                                className="relative"
                                onMouseEnter={() => setSubmenuStatus(inscricao.id)}
                                onMouseLeave={() => setSubmenuStatus(null)}
                              >
                                <button className="w-full flex items-center justify-between gap-2 px-4 py-2.5 text-slate-700 hover:bg-slate-50 transition-colors rounded-t-xl">
                                  <div className="flex items-center gap-2">
                                    <RefreshCw className="w-4 h-4" />
                                    Mudar Status
                                  </div>
                                  <ChevronRight className="w-4 h-4" />
                                </button>

                                {submenuStatus === inscricao.id && (
                                  <div className="absolute right-full top-0 mr-1 w-52 bg-white border border-slate-200 rounded-xl shadow-lg z-50">
                                    <div className="py-1">
                                      {inscricao.status !== "CONFIRMADA" && inscricao.status !== "CANCELADA" && (
                                        <button
                                          onClick={() => handleConfirmar(inscricao.id)}
                                          disabled={actionLoading === inscricao.id}
                                          className="w-full flex items-center gap-2 px-4 py-2.5 text-emerald-600 hover:bg-slate-50 transition-colors disabled:opacity-50"
                                        >
                                          {actionLoading === inscricao.id ? (
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                          ) : (
                                            <UserCheck className="w-4 h-4" />
                                          )}
                                          Confirmar Manual
                                        </button>
                                      )}
                                      {inscricao.status !== "CANCELADA" && (
                                        <button
                                          onClick={() => handleCancelar(inscricao.id)}
                                          disabled={actionLoading === inscricao.id}
                                          className="w-full flex items-center gap-2 px-4 py-2.5 text-red-600 hover:bg-slate-50 transition-colors disabled:opacity-50"
                                        >
                                          {actionLoading === inscricao.id ? (
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                          ) : (
                                            <UserX className="w-4 h-4" />
                                          )}
                                          Cancelar Inscrição
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                )}
                              </div>

                              {/* Contato */}
                              <a
                                href={`mailto:${inscricao.email}`}
                                className="w-full flex items-center gap-2 px-4 py-2.5 text-slate-600 hover:bg-slate-50 transition-colors border-t border-slate-100"
                              >
                                <Mail className="w-4 h-4" />
                                Enviar Email
                              </a>
                              <a
                                href={`tel:${inscricao.telefone}`}
                                className="w-full flex items-center gap-2 px-4 py-2.5 text-slate-600 hover:bg-slate-50 transition-colors border-b border-slate-100"
                              >
                                <Phone className="w-4 h-4" />
                                Ligar
                              </a>
                              {inscricao.status === "CONFIRMADA" && (
                                <button
                                  onClick={() => {
                                    setMenuAberto(null);
                                    setErroReembolso(null);
                                    setMotivoReembolso("");
                                    setModalReembolso(inscricao);
                                  }}
                                  className="w-full flex items-center gap-2 px-4 py-2.5 text-purple-600 hover:bg-purple-50 transition-colors border-t border-slate-100"
                                >
                                  <ReceiptText className="w-4 h-4" />
                                  Reembolsar
                                </button>
                              )}
                              <button
                                onClick={() => handleBanirCpf(inscricao)}
                                disabled={banindoCpf === inscricao.cpf}
                                className="w-full flex items-center gap-2 px-4 py-2.5 text-red-600 hover:bg-red-50 transition-colors rounded-b-xl disabled:opacity-50"
                              >
                                {banindoCpf === inscricao.cpf ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  <ShieldBan className="w-4 h-4" />
                                )}
                                Banir CPF
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Footer com contagem */}
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200">
            <p className="text-sm text-slate-500">
              Mostrando <span className="font-medium text-slate-900">{inscricoesFiltradas.length}</span> de{" "}
              <span className="font-medium text-slate-900">{inscricoes.length}</span> inscrições
            </p>
          </div>
        </div>
      )}

      {/* Modal de Detalhes */}
      {modalDetalhes && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-100 w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
              <h2 className="text-xl font-bold text-slate-900">Detalhes da Inscrição</h2>
              <button
                onClick={() => setModalDetalhes(null)}
                className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Status */}
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Status</span>
                <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-full ${getStatusConfig(modalDetalhes).bgColor} ${getStatusConfig(modalDetalhes).color}`}>
                  {getStatusConfig(modalDetalhes).label}
                </span>
              </div>

              {/* Dados do Atleta */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-slate-900 border-b border-slate-200 pb-2">Dados do Atleta</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-slate-500 block mb-1">Nome</span>
                    <span className="text-slate-900 font-medium">{modalDetalhes.nomeAtleta}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block mb-1">CPF</span>
                    <span className="text-slate-900 font-medium">{formatCPF(modalDetalhes.cpf)}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block mb-1">Email</span>
                    <span className="text-slate-900 font-medium">{modalDetalhes.email}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block mb-1">Whatsapp</span>
                    <span className="text-slate-900 font-medium">{formatPhone(modalDetalhes.telefone)}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block mb-1">Sexo</span>
                    <span className="text-slate-900 font-medium">{modalDetalhes.sexo === "M" ? "Masculino" : "Feminino"}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block mb-1">Data de Nascimento</span>
                    <span className="text-slate-900 font-medium">
                      {new Date(modalDetalhes.dataNascimento).toLocaleDateString("pt-BR")}
                    </span>
                  </div>
                  {calcularIdade(modalDetalhes.dataNascimento) >= 60 && (
                    <div>
                      <span className="text-slate-500 block mb-1">Idoso</span>
                      <span className="text-blue-600 font-medium">Sim</span>
                    </div>
                  )}
                  <div>
                    <span className="text-slate-500 block mb-1">Cidade/Estado</span>
                    <span className="text-slate-900 font-medium">{modalDetalhes.cidade}/{modalDetalhes.estado}</span>
                  </div>
                  {modalDetalhes.equipe && (
                    <div>
                      <span className="text-slate-500 block mb-1">Equipe</span>
                      <span className="text-slate-900 font-medium">{modalDetalhes.equipe}</span>
                    </div>
                  )}
                  {modalDetalhes.pcd && (
                    <div>
                      <span className="text-slate-500 block mb-1">PCD</span>
                      <span className="text-emerald-600 font-medium">Sim</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Dados da Inscrição */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-slate-900 border-b border-slate-200 pb-2">Dados da Inscrição</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-slate-500 block mb-1">Número</span>
                    <span className="text-slate-900 font-medium">#{modalDetalhes.numero || "-"}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block mb-1">Categoria</span>
                    <span className="text-slate-900 font-medium">{modalDetalhes.categoria.nome} - {modalDetalhes.categoria.distancia}</span>
                  </div>
                  {modalDetalhes.lote && (
                  <div>
                    <span className="text-slate-500 block mb-1">Lote</span>
                    <span className="text-slate-900 font-medium">{modalDetalhes.lote.nome}</span>
                  </div>
                  )}
                  {modalDetalhes.pagamentos?.[0] && (
                    <div>
                      <span className="text-slate-500 block mb-1">Forma de Pagamento</span>
                      <span className="text-slate-900 font-medium">
                        {formatMetodoPagamento(modalDetalhes.pagamentos[0].metodoPagamento)}
                      </span>
                    </div>
                  )}
                  {modalDetalhes.tamanhoKit && (
                    <div>
                      <span className="text-slate-500 block mb-1">Tamanho Kit</span>
                      <span className="text-slate-900 font-medium">{modalDetalhes.tamanhoKit}</span>
                    </div>
                  )}
                  <div>
                    <span className="text-slate-500 block mb-1">Data da Inscrição</span>
                    <span className="text-slate-900 font-medium">{formatDateTime(modalDetalhes.criadoEm)}</span>
                  </div>
                  {modalDetalhes.confirmadaEm && (
                    <div>
                      <span className="text-slate-500 block mb-1">Confirmada em</span>
                      <span className="text-slate-900 font-medium">{formatDateTime(modalDetalhes.confirmadaEm)}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Valores */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-slate-900 border-b border-slate-200 pb-2">Valores</h3>
                <div className="bg-slate-50 rounded-xl p-4 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-slate-500">Valor original</span>
                    <span className="text-slate-900">{formatCurrency(modalDetalhes.valorInscricao)}</span>
                  </div>
                  {modalDetalhes.valorDesconto > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">Desconto</span>
                      <span className="text-emerald-600">-{formatCurrency(modalDetalhes.valorDesconto)}</span>
                    </div>
                  )}
                  {modalDetalhes.valorTaxaServico > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-slate-500">Taxa de serviço (10%)</span>
                      <span className="text-slate-700">{formatCurrency(modalDetalhes.valorTaxaServico)}</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-2 border-t border-slate-200">
                    <span className="text-slate-900 font-medium">Total</span>
                    <span className="text-xl font-bold text-[#ed7424]">{formatCurrency(modalDetalhes.valorFinal)}</span>
                  </div>
                </div>
              </div>

              {/* Ações */}
              <div className="flex gap-3 pt-4 border-t border-slate-200">
                {modalDetalhes.status !== "CONFIRMADA" && modalDetalhes.status !== "CANCELADA" && (
                  <button
                    onClick={() => {
                      handleConfirmar(modalDetalhes.id);
                      setModalDetalhes(null);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 bg-emerald-50 text-emerald-600 font-semibold rounded-xl hover:bg-emerald-100 transition-colors"
                  >
                    <UserCheck className="w-5 h-5" />
                    Confirmar Manual
                  </button>
                )}
                {modalDetalhes.status !== "CANCELADA" && (
                  <button
                    onClick={() => {
                      handleCancelar(modalDetalhes.id);
                      setModalDetalhes(null);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 bg-red-50 text-red-600 font-semibold rounded-xl hover:bg-red-100 transition-colors"
                  >
                    <UserX className="w-5 h-5" />
                    Cancelar
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Criar Inscrição Manual */}
      {modalCriar && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => { setModalCriar(false); setKitSelecionadoId(""); setKitSelecoes({}); setExtrasSelecao({}); }}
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
                onClick={() => { setModalCriar(false); setKitSelecionadoId(""); setKitSelecoes({}); setExtrasSelecao({}); }}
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

              {/* Categoria */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Categoria</label>
                <div ref={categoriaCriarRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setCategoriaCriarAberta((v) => !v)}
                    className={`w-full flex items-center gap-2 px-4 py-2.5 bg-white border rounded-xl text-sm font-medium transition-all ${
                      categoriaCriarAberta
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
                              className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors text-left ${
                                formCriar.categoriaId === cat.id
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
                      className={`w-full flex items-center gap-2 px-4 py-2.5 bg-white border rounded-xl text-sm font-medium transition-all ${
                        kitAberto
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
                            className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors text-left ${
                              !kitSelecionadoId ? "bg-[#ed7424]/10 text-[#ed7424] font-semibold" : "text-slate-700 hover:bg-slate-50"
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
                                onClick={() => { setKitSelecionadoId(kit.id); setKitSelecoes({}); setExtrasSelecao({}); setKitAberto(false); }}
                                className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors text-left ${
                                  kitSelecionadoId === kit.id ? "bg-[#ed7424]/10 text-[#ed7424] font-semibold" : "text-slate-700 hover:bg-slate-50"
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
                    const isChecked = (item: typeof kit.itens[0]) =>
                      extrasSelecao[item.id] !== undefined ? extrasSelecao[item.id] : item.preco === null;
                    return (
                      <div className="mt-2 rounded-xl border border-slate-200 overflow-hidden">
                        {kit.itens.map((item, idx) => {
                          const checked = isChecked(item);
                          return (
                            <div
                              key={item.id}
                              className={`px-4 py-3 transition-colors ${
                                checked ? "bg-white" : "bg-slate-50"
                              } ${idx > 0 ? "border-t border-slate-100" : ""}`}
                            >
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => setExtrasSelecao((s) => ({ ...s, [item.id]: !checked }))}
                                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                                      checked ? "bg-[#ed7424]" : "bg-slate-300"
                                    }`}
                                  >
                                    <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                                      checked ? "translate-x-4" : "translate-x-0.5"
                                    }`} />
                                  </button>
                                  <span className={`text-sm font-medium truncate transition-colors ${
                                    checked ? "text-slate-800" : "text-slate-400"
                                  }`}>{item.nome}</span>
                                </div>
                                {item.preco === null
                                  ? <span className="text-xs px-2 py-0.5 bg-slate-100 text-slate-400 rounded-full shrink-0">incluído</span>
                                  : <span className="text-xs px-2 py-0.5 bg-emerald-50 text-emerald-600 rounded-full font-medium shrink-0">Gratuito</span>
                                }
                              </div>
                              {checked && item.temTamanhos && (
                                <div className="flex flex-wrap gap-1.5 mt-2.5 ml-11">
                                  {item.tamanhos.map((t) => (
                                    <button
                                      key={t.id}
                                      type="button"
                                      onClick={() => setKitSelecoes((s) => ({ ...s, [item.id]: t.nome }))}
                                      className={`h-8 min-w-[2rem] px-2 rounded-lg text-xs font-semibold border transition-all ${
                                        kitSelecoes[item.id] === t.nome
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
                    }}
                    placeholder="000.000.000-00"
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                  />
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
                  onClick={() => { setModalCriar(false); setKitSelecionadoId(""); setKitSelecoes({}); setExtrasSelecao({}); }}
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

      {/* Modal Reembolso */}
      {modalReembolso && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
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
    </div>
  );
}
