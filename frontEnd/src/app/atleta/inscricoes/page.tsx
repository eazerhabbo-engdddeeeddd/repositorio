"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Calendar,
  MapPin,
  Clock,
  ChevronRight,
  Ticket,
  ArrowLeft,
  Loader2,
  Search,
  Filter,
  CreditCard,
  CheckCircle,
  XCircle,
  AlertCircle
} from "lucide-react";

interface Inscricao {
  id: string;
  numero: number;
  status: string;
  valorInscricao: number;
  valorDesconto: number;
  valorFinal: number;
  criadoEm: string;
  tamanhoKit: string | null;
  evento: {
    id: string;
    titulo: string;
    slug: string;
    dataEvento: string;
    localNome: string;
    cidade: string;
    estado: string;
    imagemCapa: string | null;
  };
  categoria: {
    id: string;
    nome: string;
    distancia: string;
  };
  pagamento?: {
    id: string;
    status: string;
    metodoPagamento: string;
  } | null;
}

export default function MinhasInscricoesPage() {
  const [inscricoes, setInscricoes] = useState<Inscricao[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtroStatus, setFiltroStatus] = useState<string>("TODAS");
  const [busca, setBusca] = useState("");

  useEffect(() => {
    fetchInscricoes();
  }, []);

  async function fetchInscricoes() {
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        setLoading(false);
        return;
      }

      const response = await fetch("http://localhost:4000/api/inscricoes/usuario/minhas", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setInscricoes(data.inscricoes);
      }
    } catch (error) {
      console.error("Erro ao buscar inscrições:", error);
    } finally {
      setLoading(false);
    }
  }

  const inscricoesFiltradas = inscricoes.filter((inscricao) => {
    const matchStatus = filtroStatus === "TODAS" || inscricao.status === filtroStatus;
    const matchBusca = inscricao.evento.titulo.toLowerCase().includes(busca.toLowerCase());
    return matchStatus && matchBusca;
  });

  function formatDate(dateString: string) {
    const date = new Date(dateString);
    return {
      dia: date.getDate().toString().padStart(2, "0"),
      mes: date.toLocaleDateString("pt-BR", { month: "short" }).toUpperCase().replace(".", ""),
      completa: date.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" }),
      diaSemana: date.toLocaleDateString("pt-BR", { weekday: "long" }),
      hora: date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
    };
  }

  function formatCurrency(value: number) {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value / 100);
  }

  function getStatusConfig(status: string) {
    switch (status) {
      case "CONFIRMADA":
        return {
          label: "Confirmada",
          color: "bg-emerald-50 text-emerald-700 border-emerald-200",
          icon: CheckCircle,
          iconColor: "text-emerald-500",
        };
      case "PENDENTE_PAGAMENTO":
        return {
          label: "Aguardando Pagamento",
          color: "bg-yellow-50 text-yellow-700 border-yellow-200",
          icon: CreditCard,
          iconColor: "text-yellow-500",
        };
      case "AGUARDANDO_CONFIRMACAO":
        return {
          label: "Aguardando Confirmação",
          color: "bg-blue-50 text-blue-700 border-blue-200",
          icon: AlertCircle,
          iconColor: "text-blue-500",
        };
      case "CANCELADA":
        return {
          label: "Cancelada",
          color: "bg-red-50 text-red-700 border-red-200",
          icon: XCircle,
          iconColor: "text-red-500",
        };
      case "REEMBOLSADA":
        return {
          label: "Reembolsada",
          color: "bg-gray-50 text-gray-700 border-gray-200",
          icon: XCircle,
          iconColor: "text-gray-500",
        };
      default:
        return {
          label: status,
          color: "bg-gray-50 text-gray-700 border-gray-200",
          icon: AlertCircle,
          iconColor: "text-gray-500",
        };
    }
  }

  const statusOptions = [
    { value: "TODAS", label: "Todas" },
    { value: "CONFIRMADA", label: "Confirmadas" },
    { value: "PENDENTE_PAGAMENTO", label: "Pendentes" },
    { value: "CANCELADA", label: "Canceladas" },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link
            href="/atleta"
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Minhas Inscrições</h1>
            <p className="text-slate-500 mt-1">Gerencie suas inscrições em eventos</p>
          </div>
        </div>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold rounded-xl hover:opacity-90 transition-opacity"
        >
          <Ticket className="w-5 h-5" />
          Nova Inscrição
        </Link>
      </div>

      {/* Filtros */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por evento..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424]"
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter className="w-5 h-5 text-slate-400" />
          <select
            value={filtroStatus}
            onChange={(e) => setFiltroStatus(e.target.value)}
            className="px-4 py-3 bg-white border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424]"
          >
            {statusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Lista de Inscrições */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="w-8 h-8 animate-spin text-[#ed7424]" />
        </div>
      ) : inscricoesFiltradas.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-2xl border border-slate-100">
          <Ticket className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-lg font-medium text-slate-900 mb-1">
            {busca || filtroStatus !== "TODAS" ? "Nenhuma inscrição encontrada" : "Você ainda não tem inscrições"}
          </h3>
          <p className="text-slate-500 mb-4">
            {busca || filtroStatus !== "TODAS"
              ? "Tente ajustar os filtros"
              : "Explore nossos eventos e faça sua primeira inscrição"}
          </p>
          {!busca && filtroStatus === "TODAS" && (
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold rounded-xl hover:opacity-90 transition-opacity"
            >
              <Ticket className="w-5 h-5" />
              Explorar Eventos
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {inscricoesFiltradas.map((inscricao) => {
            const dateInfo = formatDate(inscricao.evento.dataEvento);
            const statusConfig = getStatusConfig(inscricao.status);
            const StatusIcon = statusConfig.icon;
            const isPast = new Date(inscricao.evento.dataEvento) < new Date();

            return (
              <Link
                key={inscricao.id}
                href={`/atleta/inscricoes/${inscricao.id}`}
                className={`group block bg-white rounded-2xl border border-slate-100 overflow-hidden hover:border-slate-200 hover:shadow-lg hover:shadow-slate-200/50 transition-all duration-300 ${isPast ? "opacity-75" : ""}`}
              >
                <div className="flex flex-col md:flex-row">
                  {/* Data destacada */}
                  <div className={`flex-shrink-0 w-full md:w-32 p-6 flex flex-row md:flex-col items-center justify-center gap-4 md:gap-1 ${isPast ? "bg-slate-100" : "bg-gradient-to-br from-[#ed7424] to-[#de5a1a]"}`}>
                    <span className={`text-3xl md:text-4xl font-extrabold ${isPast ? "text-slate-500" : "text-white"}`}>
                      {dateInfo.dia}
                    </span>
                    <span className={`text-sm font-bold uppercase tracking-wider ${isPast ? "text-slate-400" : "text-white/90"}`}>
                      {dateInfo.mes}
                    </span>
                    {isPast && (
                      <span className="text-xs text-slate-400 md:mt-2">Realizado</span>
                    )}
                  </div>

                  {/* Conteúdo */}
                  <div className="flex-1 p-6">
                    <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-start gap-3 mb-3">
                          <h3 className="text-lg font-bold text-slate-900 group-hover:text-[#ed7424] transition-colors">
                            {inscricao.evento.titulo}
                          </h3>
                          <span className={`inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-full border ${statusConfig.color}`}>
                            <StatusIcon className={`w-3.5 h-3.5 ${statusConfig.iconColor}`} />
                            {statusConfig.label}
                          </span>
                        </div>

                        <div className="space-y-2 text-sm text-slate-500">
                          <div className="flex items-center gap-2">
                            <MapPin className="w-4 h-4" />
                            <span>{inscricao.evento.localNome}, {inscricao.evento.cidade} - {inscricao.evento.estado}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Clock className="w-4 h-4" />
                            <span className="capitalize">{dateInfo.diaSemana}, {dateInfo.hora}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Ticket className="w-4 h-4" />
                            <span>{inscricao.categoria.nome} - {inscricao.categoria.distancia}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between lg:justify-start gap-4">
                        <div className="text-right">
                          <p className="text-xs text-slate-400 mb-1">Valor pago</p>
                          <p className="text-xl font-bold text-slate-900">
                            {formatCurrency(inscricao.valorFinal)}
                          </p>
                          {inscricao.valorDesconto > 0 && (
                            <p className="text-xs text-emerald-600">
                              -{formatCurrency(inscricao.valorDesconto)} desconto
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-slate-400 group-hover:text-[#ed7424] transition-colors">
                          <span className="text-sm font-medium">Ver detalhes</span>
                          <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                        </div>
                      </div>
                    </div>

                    {/* Info extra */}
                    <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center gap-4 text-xs text-slate-400">
                      <span>Inscrição #{inscricao.numero}</span>
                      {inscricao.tamanhoKit && (
                        <span>Kit: {inscricao.tamanhoKit}</span>
                      )}
                      <span>Inscrito em {new Date(inscricao.criadoEm).toLocaleDateString("pt-BR")}</span>
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* Estatísticas */}
      {!loading && inscricoes.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-8">
          <div className="bg-white rounded-xl p-4 border border-slate-100 text-center">
            <p className="text-2xl font-bold text-slate-900">{inscricoes.length}</p>
            <p className="text-sm text-slate-500">Total</p>
          </div>
          <div className="bg-emerald-50 rounded-xl p-4 border border-emerald-100 text-center">
            <p className="text-2xl font-bold text-emerald-700">
              {inscricoes.filter((i) => i.status === "CONFIRMADA").length}
            </p>
            <p className="text-sm text-emerald-600">Confirmadas</p>
          </div>
          <div className="bg-yellow-50 rounded-xl p-4 border border-yellow-100 text-center">
            <p className="text-2xl font-bold text-yellow-700">
              {inscricoes.filter((i) => i.status === "PENDENTE_PAGAMENTO").length}
            </p>
            <p className="text-sm text-yellow-600">Pendentes</p>
          </div>
          <div className="bg-red-50 rounded-xl p-4 border border-red-100 text-center">
            <p className="text-2xl font-bold text-red-700">
              {inscricoes.filter((i) => i.status === "CANCELADA").length}
            </p>
            <p className="text-sm text-red-600">Canceladas</p>
          </div>
        </div>
      )}
    </div>
  );
}
