"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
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
  AlertCircle,
  Calendar,
  Filter,
  Loader2
} from "lucide-react";

interface Inscricao {
  id: string;
  numero: number | null;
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
    cardImagemUrl: string | null;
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

// ----------------------------------------------------------------------
// DESIGN SYSTEM: Status Badges mapeados
// ----------------------------------------------------------------------
function getStatusConfig(status: string) {
  switch (status) {
    case "CONFIRMADA":
      return {
        label: "Confirmada",
        twClass: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/20",
        icon: CheckCircle,
        iconTw: "text-emerald-500",
      };
    case "PENDENTE_PAGAMENTO":
      return {
        label: "Pendente Pagamento",
        twClass: "bg-yellow-50 text-yellow-700 ring-1 ring-yellow-600/20",
        icon: CreditCard,
        iconTw: "text-yellow-600",
      };
    case "AGUARDANDO_CONFIRMACAO":
      return {
        label: "Aguardando",
        twClass: "bg-blue-50 text-blue-700 ring-1 ring-blue-600/20",
        icon: AlertCircle,
        iconTw: "text-blue-500",
      };
    case "CANCELADA":
      return {
        label: "Cancelada",
        twClass: "bg-red-50 text-red-700 ring-1 ring-red-600/20",
        icon: XCircle,
        iconTw: "text-red-500",
      };
    case "REEMBOLSADA":
      return {
        label: "Reembolsada",
        twClass: "bg-slate-100 text-slate-600 ring-1 ring-slate-500/10",
        icon: XCircle,
        iconTw: "text-slate-400",
      };
    default:
      return {
        label: status,
        twClass: "bg-slate-100 text-slate-600 ring-1 ring-slate-500/10",
        icon: AlertCircle,
        iconTw: "text-slate-400",
      };
  }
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

  const inscricoesFiltradas = useMemo(() => {
    const buscaLower = busca.toLowerCase();
    return inscricoes.filter((inscricao) => {
      const matchStatus = filtroStatus === "TODAS" || inscricao.status === filtroStatus;
      const matchBusca = inscricao.evento.titulo.toLowerCase().includes(buscaLower);
      return matchStatus && matchBusca;
    });
  }, [inscricoes, filtroStatus, busca]);

  function formatDate(dateString: string) {
    const date = new Date(dateString);
    return {
      dia: date.getDate().toString().padStart(2, "0"),
      mes: date.toLocaleDateString("pt-BR", { month: "short" }).toUpperCase().replace(".", ""),
      completa: date.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric", timeZone: "UTC" }),
      diaSemana: date.toLocaleDateString("pt-BR", { weekday: "long", timeZone: "UTC" }),
      hora: date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" }),
    };
  }

  function formatCurrency(value: number) {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value / 100);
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
        <div className="flex flex-col sm:flex-row gap-3 sm:gap-5 items-start sm:items-center">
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
    <div className="max-w-5xl mx-auto space-y-8 pb-12 p-6 md:p-10">

      {/* 1. Header & Actions */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">Minhas Inscrições</h1>
          <p className="text-slate-500 mt-1 text-base">Acompanhe o histórico, recibos e status de cada evento</p>
        </div>
        <Link
          href="/"
          className="inline-flex items-center justify-center gap-2 px-5 py-3 bg-slate-900 text-white font-semibold rounded-xl shadow-sm hover:bg-slate-800 transition-colors focus:ring-2 focus:ring-slate-900 focus:ring-offset-2 self-start sm:self-auto"
        >
          <Ticket className="w-5 h-5 text-slate-300" />
          Nova Inscrição
        </Link>
      </header>

      {/* 2. Resumo Operacional (Stats) */}
      {!loading && inscricoes.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Total em Histórico", value: inscricoes.length, textCls: "text-slate-900", bgCls: "bg-white border-slate-200" },
            { label: "Ativas / Pagas", value: totalConfirmadas, textCls: "text-emerald-700", bgCls: "bg-emerald-50 border-emerald-100" },
            { label: "Aguardando Pgto", value: totalPendentes, textCls: "text-amber-700", bgCls: "bg-amber-50 border-amber-100" },
            { label: "Canceladas", value: totalCanceladas, textCls: "text-red-700", bgCls: "bg-red-50 border-red-100" },
          ].map((stat) => (
            <div key={stat.label} className={`${stat.bgCls} border rounded-2xl p-5 shadow-sm flex flex-col justify-between transition-shadow hover:shadow-md`}>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-2 opacity-80">{stat.label}</p>
              <h3 className={`text-4xl font-black tabular-nums tracking-tight ${stat.textCls}`}>{stat.value}</h3>
            </div>
          ))}
        </div>
      )}

      {/* 3. Toolbar (Pesquisa e Filtros alinhados) */}
      <div className="flex flex-col sm:flex-row items-center gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text"
            placeholder="Procurar evento por nome..."
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            className="w-full pl-12 pr-4 py-2.5 bg-slate-50/50 border-none rounded-xl text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 text-sm font-medium transition-shadow"
          />
        </div>

        <div className="w-px h-8 bg-slate-200 hidden sm:block"></div>

        <div className="relative w-full sm:w-auto">
          <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none">
            <Filter className="w-4 h-4 text-slate-400" />
          </div>
          <select
            value={filtroStatus}
            onChange={(e) => setFiltroStatus(e.target.value)}
            className="w-full sm:w-auto appearance-none pl-11 pr-10 py-2.5 bg-white border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-slate-100 transition-colors"
            style={{ backgroundImage: `url("data:image/svg+xml,%3csvg xmlns='http://www.w3.org/2000/svg' fill='none' viewBox='0 0 20 20'%3e%3cpath stroke='%2394a3b8' stroke-linecap='round' stroke-linejoin='round' stroke-width='1.5' d='M6 8l4 4 4-4'/%3e%3c/svg%3e")`, backgroundPosition: `right 0.5rem center`, backgroundRepeat: `no-repeat`, backgroundSize: `1.5em 1.5em` }}
          >
            {statusOptions.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* 4. Lista de Inscrições / Empty State */}
      {loading ? (
        <div className="space-y-4">
          <InscricaoSkeleton />
          <InscricaoSkeleton />
          <InscricaoSkeleton />
        </div>
      ) : inscricoesFiltradas.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-16 text-center bg-white rounded-2xl border border-slate-200 border-dashed shadow-sm">
          <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mb-5">
            <Ticket className="w-8 h-8 text-slate-400" />
          </div>
          <h3 className="text-xl font-bold text-slate-900 mb-2">
            {busca || filtroStatus !== "TODAS" ? "Nenhuma inscrição encontrada" : "Seu histórico está vazio"}
          </h3>
          <p className="text-slate-500 max-w-sm mb-8">
            {busca || filtroStatus !== "TODAS"
              ? "Tente limpar os filtros para ver mais resultados."
              : "Você ainda não participou de nenhum evento. Que tal encontrar o seu próximo desafio?"}
          </p>
          {!busca && filtroStatus === "TODAS" && (
            <Link
              href="/"
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#ed7424] text-white font-bold rounded-xl hover:bg-[#de5a1a] transition-colors shadow-md shadow-[#ed7424]/20"
            >
              <Search className="w-5 h-5 text-white/80" />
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
                className={`group flex flex-col sm:flex-row items-start sm:items-center gap-6 p-6 bg-white border border-slate-200 rounded-2xl shadow-sm hover:border-slate-300 hover:shadow-md transition-[border-color,box-shadow] duration-200 ${isPast ? "opacity-75" : ""}`}
              >
                {/* Thumbnail do evento */}
                <div className="flex-shrink-0 w-24 h-24 sm:w-32 sm:h-32 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 shadow-sm">
                  {inscricao.evento.cardImagemUrl ? (
                    <img src={inscricao.evento.cardImagemUrl} alt={inscricao.evento.titulo} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100">
                      <span className={`text-xs sm:text-sm font-black uppercase tracking-widest ${isPast ? 'text-slate-400' : 'text-red-500'}`}>{dateInfo.mes}</span>
                      <span className={`text-3xl sm:text-4xl font-black tabular-nums ${isPast ? 'text-slate-500' : 'text-slate-900'}`}>{dateInfo.dia}</span>
                    </div>
                  )}
                </div>

                {/* Conteúdo Central */}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-2">
                    <h3 className="font-bold text-slate-900 text-lg group-hover:text-[#ed7424] transition-colors truncate">
                      {inscricao.evento.titulo}
                    </h3>
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider rounded-md ${statusConfig.twClass} flex-shrink-0`}>
                      <StatusIcon className={`w-3.5 h-3.5 ${statusConfig.iconTw}`} />
                      {statusConfig.label}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-500 font-medium">
                    <div className="flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-slate-400" />
                      <span>{dateInfo.completa}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-slate-400" />
                      <span className="truncate max-w-[150px] sm:max-w-[200px] md:max-w-none">{inscricao.evento.cidade} - {inscricao.evento.estado}</span>
                    </div>
                    <div className="flex items-center gap-1.5 bg-slate-50 px-2 py-0.5 rounded-md border border-slate-100">
                      <Ticket className="w-3.5 h-3.5 text-slate-400" />
                      <span className="text-slate-600 text-xs font-bold">{inscricao.categoria.nome} - {inscricao.categoria.distancia}</span>
                    </div>
                  </div>

                  {/* Metadados linha inferior */}
                  <div className="flex flex-wrap items-center gap-3 mt-4 text-xs font-semibold text-slate-400">
                    {inscricao.numero != null && (
                      <span className="text-slate-500">#{inscricao.numero.toString().padStart(5, '0')}</span>
                    )}
                    <span className="w-1 h-1 bg-slate-200 rounded-full" />
                    <span>Cadastrado em {new Date(inscricao.criadoEm).toLocaleDateString("pt-BR")}</span>
                    {inscricao.tamanhoKit && (
                      <>
                        <span className="w-1 h-1 bg-slate-200 rounded-full" />
                        <span className="bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded">Tamanho Kit: {inscricao.tamanhoKit}</span>
                      </>
                    )}
                  </div>
                </div>

                {/* Lado Direito: Valor + CTA */}
                <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-3 w-full sm:w-auto pt-4 sm:pt-0 border-t sm:border-0 border-slate-100 mt-4 sm:mt-0">
                  <div className="text-right flex items-center gap-4 sm:block">
                    <div className="text-left sm:text-right">
                      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Valor pago</p>
                      <p className="text-xl font-black text-slate-900 tabular-nums leading-none">{formatCurrency(inscricao.valorFinal)}</p>
                    </div>
                    {inscricao.valorDesconto > 0 && (
                      <p className="text-[10px] max-w-[80px] sm:max-w-none font-bold text-emerald-600 leading-tight mt-1 bg-emerald-50 px-1.5 py-0.5 rounded text-center sm:text-right">
                        -{formatCurrency(inscricao.valorDesconto)} Off
                      </p>
                    )}
                  </div>
                  <div className="flex items-center justify-center w-10 h-10 sm:w-auto sm:h-auto sm:gap-1.5 text-slate-400 group-hover:text-[#ed7424] transition-colors mt-0 sm:mt-2 bg-slate-50 sm:bg-transparent group-hover:bg-[#ed7424]/10 rounded-full sm:rounded-none">
                    <span className="text-sm font-bold hidden sm:inline">Gerenciar</span>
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
