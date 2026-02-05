"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Calendar, MapPin, Clock, ChevronRight, Ticket, Trophy, FileText, Plus, User, Loader2 } from "lucide-react";

interface UserData {
  nome: string;
  email?: string;
}

interface Inscricao {
  id: string;
  numero: number;
  status: string;
  valorFinal: number;
  criadoEm: string;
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

export default function AtletaDashboard() {
  const [user, setUser] = useState<UserData | null>(null);
  const [currentTime, setCurrentTime] = useState<string>("");
  const [inscricoes, setInscricoes] = useState<Inscricao[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    ativas: 0,
    concluidas: 0,
    certificados: 0,
  });

  useEffect(() => {
    const userData = localStorage.getItem("user");
    if (userData) {
      setUser(JSON.parse(userData));
    }

    const hour = new Date().getHours();
    if (hour < 12) setCurrentTime("Bom dia");
    else if (hour < 18) setCurrentTime("Boa tarde");
    else setCurrentTime("Boa noite");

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

        // Calcular estatísticas
        const ativas = data.inscricoes.filter(
          (i: Inscricao) => i.status === "CONFIRMADA" || i.status === "PENDENTE_PAGAMENTO" || i.status === "AGUARDANDO_CONFIRMACAO"
        ).length;
        const concluidas = data.inscricoes.filter(
          (i: Inscricao) => i.evento && new Date(i.evento.dataEvento) < new Date() && i.status === "CONFIRMADA"
        ).length;

        setStats({
          ativas,
          concluidas,
          certificados: 0,
        });
      }
    } catch (error) {
      console.error("Erro ao buscar inscrições:", error);
    } finally {
      setLoading(false);
    }
  }

  const proximosEventos = inscricoes
    .filter((i) => i.status === "CONFIRMADA" && new Date(i.evento.dataEvento) >= new Date())
    .sort((a, b) => new Date(a.evento.dataEvento).getTime() - new Date(b.evento.dataEvento).getTime())
    .slice(0, 3);

  function formatDate(dateString: string) {
    const date = new Date(dateString);
    return {
      dia: date.getDate().toString().padStart(2, "0"),
      mes: date.toLocaleDateString("pt-BR", { month: "short" }).toUpperCase().replace(".", ""),
      diaSemana: date.toLocaleDateString("pt-BR", { weekday: "long" }),
      hora: date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
    };
  }

  function getStatusColor(status: string) {
    switch (status) {
      case "CONFIRMADA":
        return "bg-emerald-50 text-emerald-700";
      case "PENDENTE_PAGAMENTO":
        return "bg-yellow-50 text-yellow-700";
      case "AGUARDANDO_CONFIRMACAO":
        return "bg-blue-50 text-blue-700";
      case "CANCELADA":
        return "bg-red-50 text-red-700";
      default:
        return "bg-gray-50 text-gray-700";
    }
  }

  function getStatusLabel(status: string) {
    switch (status) {
      case "CONFIRMADA":
        return "Confirmada";
      case "PENDENTE_PAGAMENTO":
        return "Aguardando Pagamento";
      case "AGUARDANDO_CONFIRMACAO":
        return "Aguardando Confirmação";
      case "CANCELADA":
        return "Cancelada";
      default:
        return status;
    }
  }

  const statsData = [
    {
      label: "Inscrições Ativas",
      value: stats.ativas.toString(),
      change: stats.ativas > 0 ? `${stats.ativas} evento(s)` : "Nenhuma",
      changeType: stats.ativas > 0 ? "positive" : "neutral",
      icon: Ticket,
      color: "orange",
    },
    {
      label: "Corridas Concluídas",
      value: stats.concluidas.toString(),
      change: stats.concluidas > 0 ? "Parabéns!" : "Nenhuma ainda",
      changeType: stats.concluidas > 0 ? "positive" : "neutral",
      icon: Trophy,
      color: "emerald",
    },
    {
      label: "Certificados",
      value: stats.certificados.toString(),
      change: "Em breve",
      changeType: "neutral",
      icon: FileText,
      color: "blue",
    },
  ];

  const quickActions = [
    {
      href: "/",
      title: "Nova Inscrição",
      description: "Encontre seu próximo evento",
      icon: Plus,
      color: "orange",
      bgColor: "bg-gradient-to-br from-[#ed7424] to-[#de5a1a]",
    },
    {
      href: "/atleta/inscricoes",
      title: "Minhas Inscrições",
      description: "Ver detalhes e status",
      icon: Ticket,
      color: "blue",
      bgColor: "bg-gradient-to-br from-blue-500 to-blue-600",
    },
    {
      href: "/atleta/perfil",
      title: "Meu Perfil",
      description: "Editar dados pessoais",
      icon: User,
      color: "purple",
      bgColor: "bg-gradient-to-br from-purple-500 to-purple-600",
    },
    {
      href: "#",
      title: "Certificados",
      description: "Em breve",
      icon: FileText,
      color: "slate",
      bgColor: "bg-slate-400",
      disabled: true,
    },
  ];

  const getColorClasses = (color: string) => {
    const colors: Record<string, { bg: string; text: string; light: string }> = {
      orange: { bg: "bg-orange-500", text: "text-orange-600", light: "bg-orange-50" },
      emerald: { bg: "bg-emerald-500", text: "text-emerald-600", light: "bg-emerald-50" },
      blue: { bg: "bg-blue-500", text: "text-blue-600", light: "bg-blue-50" },
      purple: { bg: "bg-purple-500", text: "text-purple-600", light: "bg-purple-50" },
      slate: { bg: "bg-slate-400", text: "text-slate-500", light: "bg-slate-100" },
    };
    return colors[color] || colors.slate;
  };

  return (
    <div className="space-y-8 min-w-0">
      {/* Welcome Banner */}
      <div className="relative overflow-hidden bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 rounded-3xl p-8 lg:p-10">
        <div className="absolute top-0 right-0 w-96 h-96 bg-[#ed7424]/20 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-[#ed7424]/10 rounded-full blur-[80px] translate-y-1/2 -translate-x-1/2" />

        <div className="absolute inset-0 opacity-5">
          <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="white" strokeWidth="1"/>
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#grid)" />
          </svg>
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1.5 bg-white/10 backdrop-blur-sm rounded-full mb-4">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="text-xs font-medium text-slate-300">Conta ativa</span>
            </div>
            <h1 className="text-3xl lg:text-4xl font-extrabold text-white mb-2">
              {currentTime}, {user?.nome?.split(" ")[0] || "Atleta"}!
            </h1>
            <p className="text-slate-400 text-lg">
              Pronto para o seu próximo desafio?
            </p>
          </div>

          <Link
            href="/"
            className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold rounded-xl shadow-lg shadow-orange-500/25 hover:shadow-orange-500/40 transition-all duration-300 hover:-translate-y-0.5 self-start lg:self-center"
          >
            <span>Explorar Eventos</span>
            <ChevronRight className="w-5 h-5" />
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {statsData.map((stat, index) => {
          const colorClasses = getColorClasses(stat.color);
          const Icon = stat.icon;
          return (
            <div
              key={index}
              className="group bg-white rounded-2xl p-6 border border-slate-100 hover:border-slate-200 hover:shadow-lg hover:shadow-slate-200/50 transition-all duration-300"
            >
              <div className="flex items-start justify-between mb-4">
                <div className={`w-12 h-12 ${colorClasses.light} rounded-xl flex items-center justify-center`}>
                  <Icon className={`w-6 h-6 ${colorClasses.text}`} />
                </div>
                <span className={`
                  text-xs font-medium px-2.5 py-1 rounded-full
                  ${stat.changeType === "positive" ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-500"}
                `}>
                  {stat.change}
                </span>
              </div>
              <p className="text-sm font-medium text-slate-500 mb-1">{stat.label}</p>
              <p className="text-3xl font-extrabold text-slate-900">
                {loading ? <Loader2 className="w-8 h-8 animate-spin text-slate-300" /> : stat.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Quick Actions */}
      <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100">
          <h2 className="text-lg font-bold text-slate-900">Ações Rápidas</h2>
          <p className="text-sm text-slate-500 mt-1">Acesse as principais funcionalidades</p>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {quickActions.map((action, index) => {
              const Icon = action.icon;
              return (
                <Link
                  key={index}
                  href={action.disabled ? "#" : action.href}
                  className={`
                    group relative flex flex-col p-5 rounded-2xl transition-all duration-300
                    ${action.disabled
                      ? "bg-slate-50 cursor-not-allowed opacity-60"
                      : "bg-slate-50 hover:bg-slate-100"
                    }
                  `}
                >
                  <div className={`
                    w-12 h-12 ${action.bgColor} rounded-xl flex items-center justify-center text-white mb-4
                    ${!action.disabled && "group-hover:scale-110 group-hover:shadow-lg transition-all duration-300"}
                  `}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <p className={`font-bold mb-1 ${action.disabled ? "text-slate-500" : "text-slate-900"}`}>
                    {action.title}
                  </p>
                  <p className={`text-sm ${action.disabled ? "text-slate-400" : "text-slate-500"}`}>
                    {action.description}
                  </p>
                  {!action.disabled && (
                    <ChevronRight className="absolute top-5 right-5 w-5 h-5 text-slate-300 group-hover:text-slate-400 group-hover:translate-x-1 transition-all duration-300" />
                  )}
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      {/* Upcoming Events */}
      <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Próximos Eventos</h2>
            <p className="text-sm text-slate-500 mt-1">Suas inscrições confirmadas</p>
          </div>
          <Link
            href="/atleta/inscricoes"
            className="text-sm font-semibold text-[#ed7424] hover:text-[#de5a1a] transition-colors flex items-center gap-1"
          >
            Ver todas
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
        <div className="p-6">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-8 h-8 animate-spin text-[#ed7424]" />
            </div>
          ) : proximosEventos.length === 0 ? (
            <div className="text-center py-8">
              <Ticket className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500 mb-2">Nenhuma inscrição confirmada</p>
              <Link href="/" className="text-[#ed7424] hover:text-[#de5a1a] font-semibold text-sm">
                Explorar eventos disponíveis
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {proximosEventos.map((inscricao) => {
                const dateInfo = formatDate(inscricao.evento.dataEvento);
                return (
                  <Link
                    key={inscricao.id}
                    href={`/atleta/inscricoes/${inscricao.id}`}
                    className="group flex items-center gap-4 p-4 bg-slate-50 hover:bg-slate-100 rounded-2xl transition-all duration-300"
                  >
                    <div className="flex-shrink-0 w-16 h-16 bg-gradient-to-br from-[#ed7424] to-[#de5a1a] rounded-xl flex flex-col items-center justify-center text-white shadow-lg shadow-orange-500/20">
                      <span className="text-xl font-extrabold leading-none">{dateInfo.dia}</span>
                      <span className="text-[10px] font-bold uppercase tracking-wider opacity-90">{dateInfo.mes}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="font-bold text-slate-900 group-hover:text-[#ed7424] transition-colors">
                            {inscricao.evento.titulo}
                          </p>
                          <div className="flex items-center gap-2 mt-1 text-sm text-slate-500">
                            <MapPin className="w-4 h-4" />
                            <span>{inscricao.evento.localNome}, {inscricao.evento.cidade} - {inscricao.evento.estado}</span>
                          </div>
                          <div className="flex items-center gap-2 mt-1 text-sm text-slate-500">
                            <Clock className="w-4 h-4" />
                            <span className="capitalize">{dateInfo.diaSemana}, {dateInfo.hora}</span>
                          </div>
                        </div>
                        <div className="flex flex-col items-end gap-2">
                          <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-full ${getStatusColor(inscricao.status)}`}>
                            <span className="w-1.5 h-1.5 bg-current rounded-full opacity-70"></span>
                            {getStatusLabel(inscricao.status)}
                          </span>
                          <span className="text-xs text-slate-400">{inscricao.categoria.distancia}</span>
                        </div>
                      </div>
                    </div>
                  </Link>
                );
              })}

              <div className="text-center py-4">
                <p className="text-sm text-slate-400">
                  Quer participar de mais eventos?{" "}
                  <Link href="/" className="text-[#ed7424] hover:text-[#de5a1a] font-semibold">
                    Explore nossa agenda
                  </Link>
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Tips Section */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-2xl p-6 border border-blue-100">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 bg-blue-500 rounded-xl flex items-center justify-center flex-shrink-0">
            <FileText className="w-5 h-5 text-white" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900 mb-1">Dica do dia</h3>
            <p className="text-sm text-slate-600">
              Mantenha seus dados de perfil atualizados para garantir que receba todas as informações importantes sobre seus eventos. Isso inclui seu número de celular para receber lembretes via SMS.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
