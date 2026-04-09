"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import Loading from "@/app/loading";
import {
  ArrowLeft,
  Users,
  CheckCircle,
  XCircle,
  DollarSign,
  Edit,
  ExternalLink,
  Calendar,
  MapPin,
  ChevronRight,
  Package,
  BarChart2,
  Receipt,
  Shirt,
  HeadphonesIcon,
  Lock,
  Wallet,
  FileText,
} from "lucide-react";
import { KPIGrid, KPIItem } from "@/components/admin/KPIGrid";
import { SaldoSubconta } from "@/components/admin/SaldoSubconta";

interface EventoStats {
  evento: {
    id: string;
    titulo: string;
    slug: string;
    dataEvento: string;
    horarioLargada: string | null;
    status: string;
    cidade: string;
    estado: string;
  };
  inscricoes: {
    total: number;
    confirmadas: number;
    canceladas: number;
  };
  faturamento: {
    totalConfirmado: number;
    quantidadeTransacoes: number;
  };
  suporte: {
    abertas: number;
  };
  despesas: {
    total: number;
    quantidade: number;
    pagas: number;
  };
}

const statusLabels: Record<string, { label: string; bg: string; text: string; ring: string }> = {
  INSCRICOES_ABERTAS: { label: "Inscrições Abertas", bg: "bg-emerald-50", text: "text-emerald-700", ring: "ring-emerald-600/20" },
  PRE_VENDA: { label: "Pré-Venda", bg: "bg-purple-50", text: "text-purple-700", ring: "ring-purple-600/20" },
  ULTIMAS_UNIDADES: { label: "Últimas Vagas", bg: "bg-orange-50", text: "text-orange-700", ring: "ring-orange-600/20" },
  RASCUNHO: { label: "Rascunho", bg: "bg-slate-50", text: "text-slate-600", ring: "ring-slate-500/20" },
};

function formatCurrency(centavos: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(centavos / 100);
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR", {
    day: "2-digit", month: "long", year: "numeric", timeZone: "UTC",
  });
}

interface NavCard {
  label: string;
  description: string;
  icon: React.ElementType;
  href?: string;
  disabled?: boolean;
  color: string;
}

export default function EventoDashboardPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [stats, setStats] = useState<EventoStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await apiFetch(`/eventos/admin/${id}/stats`);
        if (!res.ok) throw new Error("stats_error");
        const data = await res.json();
        setStats(data);
      } catch {
        router.push("/admin/eventos");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id, router]);

  if (loading) return <Loading />;
  if (!stats) return null;

  const { evento, inscricoes, faturamento, suporte } = stats;
  const statusInfo = statusLabels[evento.status] ?? { label: evento.status, bg: "bg-slate-50", text: "text-slate-600", ring: "ring-slate-500/20" };

  const kpis: KPIItem[] = [
    {
      label: "Faturamento",
      value: formatCurrency(faturamento.totalConfirmado),
      subtext: `${faturamento.quantidadeTransacoes} transações aprovadas`,
      icon: <DollarSign className="w-5 h-5" />,
      color: "blue",
      colorValue: true,
    },
    {
      label: "Atletas",
      value: inscricoes.confirmadas.toLocaleString("pt-BR"),
      subtext: `de ${inscricoes.total.toLocaleString("pt-BR")} no total`,
      icon: <CheckCircle className="w-5 h-5" />,
      color: "emerald",
      colorValue: true,
    },
    {
      label: "Cancelamentos",
      value: inscricoes.canceladas.toLocaleString("pt-BR"),
      subtext: "canceladas, expiradas e reembolsadas",
      icon: <XCircle className="w-5 h-5" />,
      color: "red",
      colorValue: true,
    },
    {
      label: "Suporte",
      value: suporte.abertas.toLocaleString("pt-BR"),
      subtext: "solicitações abertas",
      icon: <HeadphonesIcon className="w-5 h-5" />,
      color: "orange",
      colorValue: true,
      highlight: suporte.abertas > 0,
    },
  ];

  const temSuporteAberto = suporte.abertas > 0;

  const navCards: NavCard[] = [
    {
      label: "Atletas",
      description: "Lista de atletas, confirmados e gestão",
      icon: Users,
      href: `/admin/eventos/${id}/inscritos`,
      color: "text-emerald-600",
    },
    {
      label: "Financeiro",
      description: "Extrato, transações e faturamento",
      icon: Receipt,
      href: `/admin/faturamento/${id}`,
      color: "text-blue-600",
    },
    {
      label: "Relatórios",
      description: "Breakdown por categoria, gênero, etc",
      icon: BarChart2,
      href: `/admin/financeiro?from=/admin/eventos/${id}&fromLabel=${encodeURIComponent(evento.titulo)}`,
      color: "text-purple-600",
    },
    {
      label: "Despesas",
      description: "Controle de gastos do evento",
      icon: Wallet,
      href: `/admin/eventos/${id}/despesas`,
      color: "text-amber-600",
    },
    {
      label: "Controle de Vagas",
      description: "Vagas disponíveis e atletas confirmados",
      icon: Users,
      href: `/admin/eventos/${id}/controle-de-vagas`,
      color: "text-blue-600",
    },
    {
      label: "Itens de Kit",
      description: "Estoque e distribuição por tamanho",
      icon: Shirt,
      href: `/admin/eventos/${id}/itens-de-kit`,
      color: "text-orange-500",
    },
    {
      label: "Suporte",
      description: "Solicitações dos atletas",
      icon: HeadphonesIcon,
      href: `/admin/eventos/${id}/suporte`,
      color: "text-orange-500",
    },
    {
      label: "Prestação de Contas",
      description: "Inscrições confirmadas, faturamento e itens de kit",
      icon: FileText,
      href: `/admin/eventos/${id}/prestacao-de-contas`,
      color: "text-indigo-600",
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50/50">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-4">

        {/* Header */}
        <div className="flex items-start justify-between mb-4 gap-4 flex-wrap">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/admin/eventos"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-slate-900 transition-colors shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              Voltar para Eventos
            </Link>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 shrink-0 flex-wrap justify-end">
            <Link
              href={`/admin/eventos/${id}/editar`}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-bold bg-[#ed7424] hover:bg-[#de5a1a] text-white rounded-xl transition-all shadow-sm"
            >
              <Edit className="w-4 h-4" />
              Editar Evento
            </Link>
            <Link
              href={`/admin/colaboradores-pdv?from=/admin/eventos/${id}&fromLabel=${encodeURIComponent(evento.titulo)}`}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl transition-all shadow-sm"
            >
              <Users className="w-4 h-4 text-slate-400" />
              Colaboradores
            </Link>
            <Link
              href={`/eventos/${evento.slug}`}
              target="_blank"
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl transition-all shadow-sm"
            >
              <ExternalLink className="w-4 h-4 text-slate-400" />
              Página do Evento
            </Link>
            <Link
              href={`/eventos/${evento.slug}/inscricao?step=2`}
              target="_blank"
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-semibold bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl transition-all shadow-sm"
            >
              <ExternalLink className="w-4 h-4 text-slate-400" />
              Página da Inscrição
            </Link>
          </div>
        </div>

        {/* Evento Info */}
        <div className="bg-white rounded-2xl border border-slate-200/60 shadow-sm p-5 lg:p-6 mb-4 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-slate-50 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none" />
          <div className="flex items-start justify-between gap-2 sm:gap-4 flex-wrap relative z-10">
            <div>
              <span className={`inline-flex items-center px-2.5 py-1 rounded-md text-[10px] font-extrabold uppercase tracking-widest mb-4 border shadow-sm ${statusInfo.bg} ${statusInfo.text} ${statusInfo.ring}`}>
                {statusInfo.label}
              </span>
              <h1 className="text-3xl font-extrabold text-slate-900 mb-4 tracking-tight">{evento.titulo}</h1>
              <div className="flex flex-wrap items-center gap-5 text-sm font-medium text-slate-500">
                <span className="flex items-center gap-2 bg-slate-50 border border-slate-100 px-3 py-1.5 rounded-lg">
                  <Calendar className="w-4 h-4 text-slate-400" />
                  {formatDate(evento.dataEvento)}
                  {evento.horarioLargada && <span className="text-slate-300 mx-0.5">|</span>}
                  {evento.horarioLargada && <span className="text-slate-600">{evento.horarioLargada}</span>}
                </span>
                <span className="flex items-center gap-2 bg-slate-50 border border-slate-100 px-3 py-1.5 rounded-lg">
                  <MapPin className="w-4 h-4 text-slate-400" />
                  <span className="text-slate-600">{evento.cidade} — {evento.estado}</span>
                </span>
              </div>
            </div>
            {/* Saldo ao vivo da subconta */}
            <SaldoSubconta eventoId={evento.id} className="w-full sm:w-64 shrink-0" />
          </div>
        </div>

        {/* KPIs */}
        <KPIGrid kpis={kpis} />

        {/* Navigation Cards */}
        <h2 className="text-sm font-bold text-slate-500 uppercase tracking-widest mb-4 mt-8 px-1">Módulos Administrativos</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {navCards.map((card) => {
            const Icon = card.icon;
            if (card.disabled) {
              return (
                <div
                  key={card.label}
                  className="bg-white rounded-2xl border border-slate-200/60 p-5 opacity-60 cursor-not-allowed select-none flex items-center gap-5"
                >
                  <div className="w-12 h-12 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5 text-slate-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <h3 className="font-bold text-slate-500 text-sm">{card.label}</h3>
                      <Lock className="w-3 h-3 text-slate-300" />
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed truncate">{card.description}</p>
                  </div>
                </div>
              );
            }
            const isSuporteAlert = card.label === "Suporte" && temSuporteAberto;
            return (
              <Link
                key={card.label}
                href={card.href!}
                className={`rounded-2xl border p-5 transition-all duration-300 group flex items-center gap-5 ${isSuporteAlert
                    ? "bg-orange-50 border-orange-300 shadow-md shadow-orange-200/60 hover:shadow-lg hover:shadow-orange-300/50"
                    : "bg-white border-slate-200/60 hover:border-orange-200 hover:shadow-lg hover:shadow-orange-500/5"
                  }`}
              >
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 transition-colors duration-300 ${isSuporteAlert
                    ? "bg-orange-100 border border-orange-200 animate-bounce"
                    : "bg-slate-50 border border-slate-100 group-hover:bg-orange-50 group-hover:border-orange-100"
                  }`}>
                  <Icon className={`w-5 h-5 transition-colors ${isSuporteAlert ? "text-orange-600" : `${card.color} group-hover:text-[#ed7424]`}`} />
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className={`font-bold text-sm mb-0.5 transition-colors flex items-center gap-1.5 ${isSuporteAlert ? "text-orange-700" : "text-slate-800 group-hover:text-[#ed7424]"}`}>
                    {card.label}
                    {isSuporteAlert && (
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-orange-500" />
                      </span>
                    )}
                  </h3>
                  <p className={`text-xs leading-relaxed truncate ${isSuporteAlert ? "text-orange-500" : "text-slate-500"}`}>
                    {isSuporteAlert ? `${suporte.abertas} solicitação${suporte.abertas > 1 ? "ões" : ""} aguardando` : card.description}
                  </p>
                </div>
                <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all duration-300 transform group-hover:translate-x-1 ${isSuporteAlert
                    ? "bg-orange-500 border-orange-500"
                    : "bg-slate-50 border border-slate-100 group-hover:bg-[#ed7424] group-hover:border-[#ed7424]"
                  }`}>
                  <ChevronRight className={`w-4 h-4 transition-colors ${isSuporteAlert ? "text-white" : "text-slate-300 group-hover:text-white"}`} />
                </div>
              </Link>
            );
          })}
        </div>

      </div>
    </div>
  );
}
