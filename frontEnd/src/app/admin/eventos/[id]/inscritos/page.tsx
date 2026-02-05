"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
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
  X,
  FileSpreadsheet,
  UserCheck,
  UserX,
  Eye,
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
  pagamento?: {
    id: string;
    status: string;
    metodoPagamento: string;
  } | null;
}

interface Evento {
  id: string;
  titulo: string;
  slug: string;
  dataEvento: string;
  cidade: string;
  estado: string;
}

interface Estatisticas {
  status: string;
  _count: number;
}

const statusConfig: Record<string, { label: string; color: string; bgColor: string; icon: any }> = {
  CONFIRMADA: {
    label: "Confirmada",
    color: "text-emerald-400",
    bgColor: "bg-emerald-500/20",
    icon: CheckCircle,
  },
  PENDENTE_PAGAMENTO: {
    label: "Pendente",
    color: "text-yellow-400",
    bgColor: "bg-yellow-500/20",
    icon: CreditCard,
  },
  AGUARDANDO_CONFIRMACAO: {
    label: "Aguardando",
    color: "text-blue-400",
    bgColor: "bg-blue-500/20",
    icon: Clock,
  },
  CANCELADA: {
    label: "Cancelada",
    color: "text-red-400",
    bgColor: "bg-red-500/20",
    icon: XCircle,
  },
  REEMBOLSADA: {
    label: "Reembolsada",
    color: "text-gray-400",
    bgColor: "bg-gray-500/20",
    icon: AlertCircle,
  },
};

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
  const [busca, setBusca] = useState("");
  const [menuAberto, setMenuAberto] = useState<string | null>(null);
  const [modalDetalhes, setModalDetalhes] = useState<Inscricao | null>(null);

  // Categorias únicas para o filtro
  const categorias = [...new Set(inscricoes.map((i) => JSON.stringify({ id: i.categoria.id, nome: i.categoria.nome })))].map((c) => JSON.parse(c));

  useEffect(() => {
    if (params.id) {
      fetchDados();
    }
  }, [params.id]);

  async function fetchDados() {
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        router.push("/login");
        return;
      }

      // Buscar evento
      const eventoRes = await fetch(`http://localhost:4000/api/eventos/admin/${params.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (eventoRes.ok) {
        const eventoData = await eventoRes.json();
        setEvento(eventoData.evento);
      }

      // Buscar inscrições
      const inscricoesRes = await fetch(`http://localhost:4000/api/inscricoes/evento/${params.id}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (inscricoesRes.ok) {
        const data = await inscricoesRes.json();
        setInscricoes(data.inscricoes);
        setEstatisticas(data.estatisticas);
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
      const token = localStorage.getItem("token");
      const response = await fetch(`http://localhost:4000/api/inscricoes/${inscricaoId}/confirmar`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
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
      const token = localStorage.getItem("token");
      const response = await fetch(`http://localhost:4000/api/inscricoes/${inscricaoId}/cancelar`, {
        method: "PUT",
        headers: { Authorization: `Bearer ${token}` },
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
  const totalPendentes = getEstatistica("PENDENTE_PAGAMENTO");
  const totalCanceladas = getEstatistica("CANCELADA");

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
            className="p-2 text-gray-400 hover:text-white hover:bg-[#2d2d44] rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="flex-1">
            <h1 className="text-2xl font-bold text-white">Inscritos</h1>
            {evento && (
              <p className="text-gray-400 mt-1">
                {evento.titulo} - {formatDate(evento.dataEvento)}
              </p>
            )}
          </div>
          <button
            onClick={exportarCSV}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-500/20 text-emerald-400 font-semibold rounded-xl hover:bg-emerald-500/30 transition-colors"
          >
            <FileSpreadsheet className="w-5 h-5" />
            Exportar CSV
          </button>
        </div>
      </div>

      {/* Estatísticas */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-[#1a1a2e] rounded-2xl p-5 border border-[#2d2d44]">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-blue-500/20 rounded-xl flex items-center justify-center">
              <Users className="w-5 h-5 text-blue-400" />
            </div>
            <span className="text-gray-400 text-sm">Total</span>
          </div>
          <p className="text-3xl font-bold text-white">{inscricoes.length}</p>
        </div>
        <div className="bg-[#1a1a2e] rounded-2xl p-5 border border-[#2d2d44]">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-emerald-500/20 rounded-xl flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-emerald-400" />
            </div>
            <span className="text-gray-400 text-sm">Confirmadas</span>
          </div>
          <p className="text-3xl font-bold text-emerald-400">{totalConfirmadas}</p>
        </div>
        <div className="bg-[#1a1a2e] rounded-2xl p-5 border border-[#2d2d44]">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-yellow-500/20 rounded-xl flex items-center justify-center">
              <CreditCard className="w-5 h-5 text-yellow-400" />
            </div>
            <span className="text-gray-400 text-sm">Pendentes</span>
          </div>
          <p className="text-3xl font-bold text-yellow-400">{totalPendentes}</p>
        </div>
        <div className="bg-[#1a1a2e] rounded-2xl p-5 border border-[#2d2d44]">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-red-500/20 rounded-xl flex items-center justify-center">
              <XCircle className="w-5 h-5 text-red-400" />
            </div>
            <span className="text-gray-400 text-sm">Canceladas</span>
          </div>
          <p className="text-3xl font-bold text-red-400">{totalCanceladas}</p>
        </div>
      </div>

      {/* Filtros */}
      <div className="flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="text"
            placeholder="Buscar por nome, CPF, email ou número..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="w-full pl-10 pr-4 py-3 bg-[#1a1a2e] border border-[#2d2d44] rounded-xl text-white placeholder-gray-400 focus:outline-none focus:border-[#ed7424]"
          />
        </div>
        <div className="flex gap-3">
          <select
            value={filtroStatus}
            onChange={(e) => setFiltroStatus(e.target.value)}
            className="px-4 py-3 bg-[#1a1a2e] border border-[#2d2d44] rounded-xl text-white focus:outline-none focus:border-[#ed7424]"
          >
            <option value="TODOS">Todos os status</option>
            <option value="CONFIRMADA">Confirmadas</option>
            <option value="PENDENTE_PAGAMENTO">Pendentes</option>
            <option value="AGUARDANDO_CONFIRMACAO">Aguardando</option>
            <option value="CANCELADA">Canceladas</option>
          </select>
          <select
            value={filtroCategoria}
            onChange={(e) => setFiltroCategoria(e.target.value)}
            className="px-4 py-3 bg-[#1a1a2e] border border-[#2d2d44] rounded-xl text-white focus:outline-none focus:border-[#ed7424]"
          >
            <option value="TODAS">Todas as categorias</option>
            {categorias.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.nome}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Tabela de Inscrições */}
      {inscricoesFiltradas.length === 0 ? (
        <div className="text-center py-12 bg-[#1a1a2e] rounded-2xl">
          <Users className="w-12 h-12 text-gray-500 mx-auto mb-3" />
          <h3 className="text-lg font-medium text-white mb-1">Nenhuma inscrição encontrada</h3>
          <p className="text-gray-400">
            {busca || filtroStatus !== "TODOS" || filtroCategoria !== "TODAS"
              ? "Tente ajustar os filtros"
              : "Este evento ainda não possui inscritos"}
          </p>
        </div>
      ) : (
        <div className="bg-[#1a1a2e] rounded-2xl overflow-hidden border border-[#2d2d44]">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[#0f0f1a] border-b border-[#2d2d44]">
                <tr>
                  <th className="text-left py-4 px-4 text-sm font-medium text-gray-400">#</th>
                  <th className="text-left py-4 px-4 text-sm font-medium text-gray-400">Atleta</th>
                  <th className="text-left py-4 px-4 text-sm font-medium text-gray-400">Categoria</th>
                  <th className="text-left py-4 px-4 text-sm font-medium text-gray-400">Status</th>
                  <th className="text-left py-4 px-4 text-sm font-medium text-gray-400">Valor</th>
                  <th className="text-left py-4 px-4 text-sm font-medium text-gray-400">Data</th>
                  <th className="text-right py-4 px-4 text-sm font-medium text-gray-400">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2d2d44]">
                {inscricoesFiltradas.map((inscricao) => {
                  const config = statusConfig[inscricao.status] || statusConfig.PENDENTE_PAGAMENTO;
                  const StatusIcon = config.icon;

                  return (
                    <tr key={inscricao.id} className="hover:bg-[#0f0f1a]/50 transition-colors">
                      <td className="py-4 px-4">
                        <span className="text-gray-400 font-mono text-sm">{inscricao.numero || "-"}</span>
                      </td>
                      <td className="py-4 px-4">
                        <div>
                          <p className="font-medium text-white">{inscricao.nomeAtleta}</p>
                          <p className="text-sm text-gray-400">{inscricao.email}</p>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <div>
                          <p className="text-white">{inscricao.categoria.nome}</p>
                          <p className="text-sm text-gray-400">{inscricao.categoria.distancia}</p>
                        </div>
                      </td>
                      <td className="py-4 px-4">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-full ${config.bgColor} ${config.color}`}>
                          <StatusIcon className="w-3.5 h-3.5" />
                          {config.label}
                        </span>
                      </td>
                      <td className="py-4 px-4">
                        <span className="text-white font-medium">{formatCurrency(inscricao.valorFinal)}</span>
                        {inscricao.valorDesconto > 0 && (
                          <p className="text-xs text-emerald-400">-{formatCurrency(inscricao.valorDesconto)}</p>
                        )}
                      </td>
                      <td className="py-4 px-4">
                        <span className="text-gray-300 text-sm">{formatDate(inscricao.criadoEm)}</span>
                      </td>
                      <td className="py-4 px-4">
                        <div className="flex items-center justify-end gap-1 relative">
                          <button
                            onClick={() => setModalDetalhes(inscricao)}
                            className="p-2 text-gray-400 hover:text-white hover:bg-[#2d2d44] rounded-lg transition-colors"
                            title="Ver detalhes"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setMenuAberto(menuAberto === inscricao.id ? null : inscricao.id)}
                            className="p-2 text-gray-400 hover:text-white hover:bg-[#2d2d44] rounded-lg transition-colors"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>

                          {/* Menu dropdown */}
                          {menuAberto === inscricao.id && (
                            <div className="absolute right-0 top-full mt-1 w-48 bg-[#0f0f1a] border border-[#2d2d44] rounded-xl shadow-lg z-20 overflow-hidden">
                              {inscricao.status !== "CONFIRMADA" && inscricao.status !== "CANCELADA" && (
                                <button
                                  onClick={() => handleConfirmar(inscricao.id)}
                                  disabled={actionLoading === inscricao.id}
                                  className="w-full flex items-center gap-2 px-4 py-2.5 text-emerald-400 hover:bg-[#2d2d44] transition-colors disabled:opacity-50"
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
                                  className="w-full flex items-center gap-2 px-4 py-2.5 text-red-400 hover:bg-[#2d2d44] transition-colors disabled:opacity-50"
                                >
                                  {actionLoading === inscricao.id ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                  ) : (
                                    <UserX className="w-4 h-4" />
                                  )}
                                  Cancelar Inscrição
                                </button>
                              )}
                              <a
                                href={`mailto:${inscricao.email}`}
                                className="w-full flex items-center gap-2 px-4 py-2.5 text-gray-300 hover:bg-[#2d2d44] transition-colors"
                              >
                                <Mail className="w-4 h-4" />
                                Enviar Email
                              </a>
                              <a
                                href={`tel:${inscricao.telefone}`}
                                className="w-full flex items-center gap-2 px-4 py-2.5 text-gray-300 hover:bg-[#2d2d44] transition-colors"
                              >
                                <Phone className="w-4 h-4" />
                                Ligar
                              </a>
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
          <div className="px-6 py-4 bg-[#0f0f1a] border-t border-[#2d2d44]">
            <p className="text-sm text-gray-400">
              Mostrando <span className="font-medium text-white">{inscricoesFiltradas.length}</span> de{" "}
              <span className="font-medium text-white">{inscricoes.length}</span> inscrições
            </p>
          </div>
        </div>
      )}

      {/* Modal de Detalhes */}
      {modalDetalhes && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#1a1a2e] rounded-2xl border border-[#2d2d44] w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-[#1a1a2e] border-b border-[#2d2d44] px-6 py-4 flex items-center justify-between">
              <h2 className="text-xl font-bold text-white">Detalhes da Inscrição</h2>
              <button
                onClick={() => setModalDetalhes(null)}
                className="p-2 text-gray-400 hover:text-white hover:bg-[#2d2d44] rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Status */}
              <div className="flex items-center justify-between">
                <span className="text-gray-400">Status</span>
                <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium rounded-full ${statusConfig[modalDetalhes.status]?.bgColor} ${statusConfig[modalDetalhes.status]?.color}`}>
                  {statusConfig[modalDetalhes.status]?.label || modalDetalhes.status}
                </span>
              </div>

              {/* Dados do Atleta */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-white border-b border-[#2d2d44] pb-2">Dados do Atleta</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-400 block mb-1">Nome</span>
                    <span className="text-white font-medium">{modalDetalhes.nomeAtleta}</span>
                  </div>
                  <div>
                    <span className="text-gray-400 block mb-1">CPF</span>
                    <span className="text-white font-medium">{formatCPF(modalDetalhes.cpf)}</span>
                  </div>
                  <div>
                    <span className="text-gray-400 block mb-1">Email</span>
                    <span className="text-white font-medium">{modalDetalhes.email}</span>
                  </div>
                  <div>
                    <span className="text-gray-400 block mb-1">Telefone</span>
                    <span className="text-white font-medium">{formatPhone(modalDetalhes.telefone)}</span>
                  </div>
                  <div>
                    <span className="text-gray-400 block mb-1">Sexo</span>
                    <span className="text-white font-medium">{modalDetalhes.sexo === "M" ? "Masculino" : "Feminino"}</span>
                  </div>
                  <div>
                    <span className="text-gray-400 block mb-1">Cidade/Estado</span>
                    <span className="text-white font-medium">{modalDetalhes.cidade}/{modalDetalhes.estado}</span>
                  </div>
                  {modalDetalhes.equipe && (
                    <div>
                      <span className="text-gray-400 block mb-1">Equipe</span>
                      <span className="text-white font-medium">{modalDetalhes.equipe}</span>
                    </div>
                  )}
                  {modalDetalhes.pcd && (
                    <div>
                      <span className="text-gray-400 block mb-1">PCD</span>
                      <span className="text-emerald-400 font-medium">Sim</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Dados da Inscrição */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-white border-b border-[#2d2d44] pb-2">Dados da Inscrição</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-gray-400 block mb-1">Número</span>
                    <span className="text-white font-medium">#{modalDetalhes.numero || "-"}</span>
                  </div>
                  <div>
                    <span className="text-gray-400 block mb-1">Categoria</span>
                    <span className="text-white font-medium">{modalDetalhes.categoria.nome} - {modalDetalhes.categoria.distancia}</span>
                  </div>
                  <div>
                    <span className="text-gray-400 block mb-1">Lote</span>
                    <span className="text-white font-medium">{modalDetalhes.lote.nome}</span>
                  </div>
                  {modalDetalhes.tamanhoKit && (
                    <div>
                      <span className="text-gray-400 block mb-1">Tamanho Kit</span>
                      <span className="text-white font-medium">{modalDetalhes.tamanhoKit}</span>
                    </div>
                  )}
                  <div>
                    <span className="text-gray-400 block mb-1">Data da Inscrição</span>
                    <span className="text-white font-medium">{formatDateTime(modalDetalhes.criadoEm)}</span>
                  </div>
                  {modalDetalhes.confirmadaEm && (
                    <div>
                      <span className="text-gray-400 block mb-1">Confirmada em</span>
                      <span className="text-white font-medium">{formatDateTime(modalDetalhes.confirmadaEm)}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Valores */}
              <div className="space-y-4">
                <h3 className="text-lg font-semibold text-white border-b border-[#2d2d44] pb-2">Valores</h3>
                <div className="bg-[#0f0f1a] rounded-xl p-4 space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-400">Valor original</span>
                    <span className="text-white">{formatCurrency(modalDetalhes.valorInscricao)}</span>
                  </div>
                  {modalDetalhes.valorDesconto > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-400">Desconto</span>
                      <span className="text-emerald-400">-{formatCurrency(modalDetalhes.valorDesconto)}</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-2 border-t border-[#2d2d44]">
                    <span className="text-white font-medium">Total</span>
                    <span className="text-xl font-bold text-[#ed7424]">{formatCurrency(modalDetalhes.valorFinal)}</span>
                  </div>
                </div>
              </div>

              {/* Ações */}
              <div className="flex gap-3 pt-4 border-t border-[#2d2d44]">
                {modalDetalhes.status !== "CONFIRMADA" && modalDetalhes.status !== "CANCELADA" && (
                  <button
                    onClick={() => {
                      handleConfirmar(modalDetalhes.id);
                      setModalDetalhes(null);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 bg-emerald-500/20 text-emerald-400 font-semibold rounded-xl hover:bg-emerald-500/30 transition-colors"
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
                    className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 bg-red-500/20 text-red-400 font-semibold rounded-xl hover:bg-red-500/30 transition-colors"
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

      {/* Click outside to close menu */}
      {menuAberto && (
        <div className="fixed inset-0 z-10" onClick={() => setMenuAberto(null)} />
      )}
    </div>
  );
}
