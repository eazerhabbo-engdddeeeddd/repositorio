"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import {
  MapPin,
  Clock,
  ChevronRight,
  Ticket,
  Search,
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
      const response = await apiFetch("/inscricoes/usuario/minhas");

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

  const totalConfirmadas = inscricoes.filter((i) => i.status === "CONFIRMADA").length;
  const totalPendentes = inscricoes.filter((i) => i.status === "PENDENTE_PAGAMENTO").length;
  const totalCanceladas = inscricoes.filter((i) => i.status === "CANCELADA").length;

  function InscricaoSkeleton() {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 animate-pulse shadow-sm">
        <div className="flex flex-col sm:flex-row gap-5 items-start sm:items-center">
          <div className="w-16 h-16 bg-slate-100 rounded-xl flex-shrink-0" />
          <div className="flex-1 space-y-3 w-full">
            <div className="h-5 w-3/4 sm:w-1/2 bg-slate-200 rounded" />
            <div className="flex gap-2">
              <div className="h-4 w-24 bg-slate-100 rounded" />
              <div className="h-4 w-24 bg-slate-100 rounded" />
            </div>
            <div className="h-4 w-1/3 bg-slate-100 rounded" />
          </div>
          <div className="w-full sm:w-24 h-10 mt-4 sm:mt-0 bg-slate-100 rounded-lg" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12 p-6 md:p-10">

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-100 pb-6 mb-2">
        <div>
          <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight">Minhas Inscrições</h1>
          <p className="text-slate-500 mt-2 text-base">Acompanhe o histórico e status de cada evento.</p>
        </div>
        <Link
          href="/"
          className="inline-flex items-center gap-2.5 px-8 py-3.5 bg-slate-900 hover:bg-slate-800 text-white text-base font-semibold rounded-xl shadow-md shadow-slate-900/10 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ed7424] focus-visible:ring-offset-2 self-start sm:self-center"
        >
          <Ticket className="w-5 h-5" />
          Nova Inscrição
        </Link>
      </div>

      {/* Filtros */}
      <div className="flex flex-col sm:flex-row gap-4 mb-4">
        <div className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text"
            placeholder="Buscar por evento..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="w-full pl-11 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-base text-slate-900 placeholder-slate-400 shadow-sm focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424]"
          />
        </div>
        <select
          value={filtroStatus}
          onChange={(e) => setFiltroStatus(e.target.value)}
          className="px-5 py-3 bg-white border border-slate-200 rounded-xl text-base font-medium text-slate-700 shadow-sm focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424]"
        >
          {statusOptions.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      </div>

      {/* Estatísticas — sempre visível quando há dados */}
      {!loading && inscricoes.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Total", value: inscricoes.length, cls: "text-slate-900", bg: "bg-white border-slate-200" },
            { label: "Confirmadas", value: totalConfirmadas, cls: "text-emerald-700", bg: "bg-emerald-50/50 border-emerald-100" },
            { label: "Pendentes", value: totalPendentes, cls: "text-amber-700", bg: "bg-amber-50/50 border-amber-100" },
            { label: "Canceladas", value: totalCanceladas, cls: "text-red-700", bg: "bg-rose-50/50 border-rose-100" },
          ].map((stat) => (
            <div key={stat.label} className={`${stat.bg} border rounded-2xl p-6 shadow-sm flex flex-col items-center justify-center transition-all hover:shadow-md`}>
              <p className={`text-4xl font-black tracking-tight ${stat.cls}`}>{stat.value}</p>
              <p className="text-sm font-bold text-slate-600 uppercase tracking-widest mt-1.5">{stat.label}</p>
            </div>
          ))}
        </div>
      )}

      {/* Lista de Inscrições */}
      {loading ? (
        <div className="space-y-3">
          <InscricaoSkeleton />
          <InscricaoSkeleton />
          <InscricaoSkeleton />
        </div>
      ) : inscricoesFiltradas.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 text-center bg-slate-50 rounded-2xl border border-slate-200 border-dashed">
          <div className="w-16 h-16 bg-white border border-slate-200 rounded-full flex items-center justify-center mb-5 shadow-sm">
            <Ticket className="w-8 h-8 text-slate-400" />
          </div>
          <h3 className="text-xl font-bold text-slate-800 mb-2">
            {busca || filtroStatus !== "TODAS" ? "Nenhuma inscrição encontrada" : "Você ainda não tem inscrições"}
          </h3>
          <p className="text-base text-slate-500 max-w-sm mb-8">
            {busca || filtroStatus !== "TODAS"
              ? "Tente ajustar os filtros de busca acima."
              : "Explore nossos eventos e faça sua primeira inscrição!"}
          </p>
          {!busca && filtroStatus === "TODAS" && (
            <Link
              href="/"
              className="inline-flex items-center justify-center px-8 py-3.5 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-700 text-base font-bold rounded-xl shadow-sm transition-all"
            >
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
                className={`group flex flex-col sm:flex-row items-start sm:items-center gap-6 p-6 sm:p-7 bg-white border border-slate-200 rounded-2xl shadow-sm hover:border-[#ed7424]/30 hover:shadow-md transition-all duration-300 ${isPast ? "opacity-60 bg-slate-50/50" : ""
                  }`}
              >
                {/* Badge de Data */}
                <div className={`w-[72px] h-[72px] sm:w-[84px] sm:h-[84px] flex-shrink-0 border rounded-2xl flex flex-col items-center justify-center text-center transition-colors ${isPast ? "bg-slate-100 border-slate-200" : "bg-[#ed7424]/10 border-[#ed7424]/20 group-hover:bg-[#ed7424]/20"}`}>
                  <span className={`text-3xl sm:text-4xl font-black leading-none ${isPast ? "text-slate-500" : "text-[#ed7424]"}`}>{dateInfo.dia}</span>
                  <span className={`text-xs font-bold uppercase tracking-wider mt-1 ${isPast ? "text-slate-400" : "text-[#de5a1a]"}`}>{dateInfo.mes}</span>
                </div>

                {/* Conteúdo Central */}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-3 mb-2.5">
                    <h3 className="font-black text-slate-900 text-xl group-hover:text-[#ed7424] transition-colors truncate">
                      {inscricao.evento.titulo}
                    </h3>
                    <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-bold rounded-lg border ${statusConfig.color} flex-shrink-0`}>
                      <StatusIcon className={`w-4 h-4 ${statusConfig.iconColor}`} />
                      {statusConfig.label}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 text-base text-slate-600 font-medium">
                    <div className="flex items-center gap-2">
                      <MapPin className="w-5 h-5 text-slate-400" />
                      <span className="truncate max-w-[200px] sm:max-w-none">{inscricao.evento.cidade} - {inscricao.evento.estado}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Clock className="w-5 h-5 text-slate-400" />
                      <span className="capitalize">{dateInfo.diaSemana}, {dateInfo.hora}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Ticket className="w-5 h-5 text-slate-400" />
                      <span>{inscricao.categoria.nome} - {inscricao.categoria.distancia}</span>
                    </div>
                  </div>
                  {/* Metadados linha inferior */}
                  <div className="flex items-center gap-3 mt-4 text-xs font-semibold text-slate-400">
                    <span className="bg-slate-50 px-2.5 py-1.5 rounded-md border border-slate-100 text-slate-500 tracking-wide">Inscrição #{inscricao.numero}</span>
                    <span>Inscrito em {new Date(inscricao.criadoEm).toLocaleDateString("pt-BR")}</span>
                    {inscricao.tamanhoKit && (
                      <>
                        <span className="w-1.5 h-1.5 bg-slate-300 rounded-full" />
                        <span>Kit: {inscricao.tamanhoKit}</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Lado Direito: Valor + CTA */}
                <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-3 w-full sm:w-auto pt-5 sm:pt-0 border-t sm:border-0 border-slate-100 mt-4 sm:mt-0">
                  <div className="text-right">
                    <p className="text-xs font-bold text-slate-400 uppercase tracking-widest leading-none mb-1.5">Valor pago</p>
                    <p className="text-2xl font-black text-slate-900 leading-none">{formatCurrency(inscricao.valorFinal)}</p>
                    {inscricao.valorDesconto > 0 && (
                      <p className="text-xs font-bold text-emerald-600 mt-1.5">-{formatCurrency(inscricao.valorDesconto)} desconto</p>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-slate-500 group-hover:text-[#ed7424] transition-colors mt-2 sm:mt-3 bg-slate-50 group-hover:bg-[#ed7424]/10 px-4 py-2 rounded-xl border border-transparent group-hover:border-[#ed7424]/20">
                    <span className="text-sm font-bold">Ver detalhes</span>
                    <ChevronRight className="w-5 h-5 group-hover:translate-x-0.5 transition-transform" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
