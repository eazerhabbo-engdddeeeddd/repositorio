"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

interface UserData {
  nome: string;
  email?: string;
}

export default function AtletaDashboard() {
  const [user, setUser] = useState<UserData | null>(null);
  const [currentTime, setCurrentTime] = useState<string>("");

  useEffect(() => {
    const userData = localStorage.getItem("user");
    if (userData) {
      setUser(JSON.parse(userData));
    }

    // Set greeting based on time
    const hour = new Date().getHours();
    if (hour < 12) setCurrentTime("Bom dia");
    else if (hour < 18) setCurrentTime("Boa tarde");
    else setCurrentTime("Boa noite");
  }, []);

  const stats = [
    {
      label: "Inscrições Ativas",
      value: "1",
      change: "+1 este mês",
      changeType: "positive",
      icon: "M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z",
      color: "orange",
    },
    {
      label: "Corridas Concluídas",
      value: "0",
      change: "Nenhuma ainda",
      changeType: "neutral",
      icon: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z",
      color: "emerald",
    },
    {
      label: "Certificados",
      value: "0",
      change: "Em breve",
      changeType: "neutral",
      icon: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
      color: "blue",
    },
  ];

  const quickActions = [
    {
      href: "/",
      title: "Nova Inscrição",
      description: "Encontre seu próximo evento",
      icon: "M12 6v6m0 0v6m0-6h6m-6 0H6",
      color: "orange",
      bgColor: "bg-gradient-to-br from-[#ed7424] to-[#de5a1a]",
    },
    {
      href: "/atleta/inscricoes",
      title: "Minhas Inscrições",
      description: "Ver detalhes e status",
      icon: "M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z",
      color: "blue",
      bgColor: "bg-gradient-to-br from-blue-500 to-blue-600",
    },
    {
      href: "/atleta/perfil",
      title: "Meu Perfil",
      description: "Editar dados pessoais",
      icon: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z",
      color: "purple",
      bgColor: "bg-gradient-to-br from-purple-500 to-purple-600",
    },
    {
      href: "#",
      title: "Certificados",
      description: "Em breve",
      icon: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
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
        {/* Background decorations */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-[#ed7424]/20 rounded-full blur-[100px] -translate-y-1/2 translate-x-1/2" />
        <div className="absolute bottom-0 left-0 w-64 h-64 bg-[#ed7424]/10 rounded-full blur-[80px] translate-y-1/2 -translate-x-1/2" />

        {/* Pattern overlay */}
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
            <h1
              className="text-3xl lg:text-4xl font-extrabold text-white mb-2"
              style={{ fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', sans-serif" }}
            >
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
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
            </svg>
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {stats.map((stat, index) => {
          const colorClasses = getColorClasses(stat.color);
          return (
            <div
              key={index}
              className="group bg-white rounded-2xl p-6 border border-slate-100 hover:border-slate-200 hover:shadow-lg hover:shadow-slate-200/50 transition-all duration-300"
            >
              <div className="flex items-start justify-between mb-4">
                <div className={`w-12 h-12 ${colorClasses.light} rounded-xl flex items-center justify-center`}>
                  <svg className={`w-6 h-6 ${colorClasses.text}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={stat.icon} />
                  </svg>
                </div>
                <span className={`
                  text-xs font-medium px-2.5 py-1 rounded-full
                  ${stat.changeType === "positive" ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-500"}
                `}>
                  {stat.change}
                </span>
              </div>
              <p className="text-sm font-medium text-slate-500 mb-1">{stat.label}</p>
              <p
                className="text-3xl font-extrabold text-slate-900"
                style={{ fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', sans-serif" }}
              >
                {stat.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Quick Actions */}
      <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100">
          <h2
            className="text-lg font-bold text-slate-900"
            style={{ fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', sans-serif" }}
          >
            Ações Rápidas
          </h2>
          <p className="text-sm text-slate-500 mt-1">Acesse as principais funcionalidades</p>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {quickActions.map((action, index) => (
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
                  ${action.color === "orange" && !action.disabled && "shadow-orange-500/20"}
                  ${action.color === "blue" && !action.disabled && "shadow-blue-500/20"}
                  ${action.color === "purple" && !action.disabled && "shadow-purple-500/20"}
                `}>
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={action.icon} />
                  </svg>
                </div>
                <p
                  className={`font-bold mb-1 ${action.disabled ? "text-slate-500" : "text-slate-900"}`}
                  style={{ fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', sans-serif" }}
                >
                  {action.title}
                </p>
                <p className={`text-sm ${action.disabled ? "text-slate-400" : "text-slate-500"}`}>
                  {action.description}
                </p>
                {!action.disabled && (
                  <svg
                    className="absolute top-5 right-5 w-5 h-5 text-slate-300 group-hover:text-slate-400 group-hover:translate-x-1 transition-all duration-300"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                )}
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Upcoming Events */}
      <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h2
              className="text-lg font-bold text-slate-900"
              style={{ fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', sans-serif" }}
            >
              Próximos Eventos
            </h2>
            <p className="text-sm text-slate-500 mt-1">Suas inscrições confirmadas</p>
          </div>
          <Link
            href="/atleta/inscricoes"
            className="text-sm font-semibold text-[#ed7424] hover:text-[#de5a1a] transition-colors flex items-center gap-1"
          >
            Ver todas
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </Link>
        </div>
        <div className="p-6">
          <div className="space-y-4">
            {/* Event Card */}
            <div className="group flex items-center gap-4 p-4 bg-slate-50 hover:bg-slate-100 rounded-2xl transition-all duration-300">
              <div className="flex-shrink-0 w-16 h-16 bg-gradient-to-br from-[#ed7424] to-[#de5a1a] rounded-xl flex flex-col items-center justify-center text-white shadow-lg shadow-orange-500/20">
                <span className="text-xl font-extrabold leading-none" style={{ fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', sans-serif" }}>15</span>
                <span className="text-[10px] font-bold uppercase tracking-wider opacity-90">JUN</span>
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p
                      className="font-bold text-slate-900 group-hover:text-[#ed7424] transition-colors"
                      style={{ fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', sans-serif" }}
                    >
                      Corrida Conta Passos 2026
                    </p>
                    <div className="flex items-center gap-2 mt-1 text-sm text-slate-500">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      <span>Parque da Cidade, Brasília - DF</span>
                    </div>
                    <div className="flex items-center gap-2 mt-1 text-sm text-slate-500">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <span>Domingo, 06:30</span>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-700 text-xs font-bold rounded-full">
                      <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full"></span>
                      Inscrito
                    </span>
                    <span className="text-xs text-slate-400">5km</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Empty state hint */}
            <div className="text-center py-4">
              <p className="text-sm text-slate-400">
                Quer participar de mais eventos?{" "}
                <Link href="/" className="text-[#ed7424] hover:text-[#de5a1a] font-semibold">
                  Explore nossa agenda
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Tips Section */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-2xl p-6 border border-blue-100">
        <div className="flex items-start gap-4">
          <div className="w-10 h-10 bg-blue-500 rounded-xl flex items-center justify-center flex-shrink-0">
            <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <h3
              className="font-bold text-slate-900 mb-1"
              style={{ fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', sans-serif" }}
            >
              Dica do dia
            </h3>
            <p className="text-sm text-slate-600">
              Mantenha seus dados de perfil atualizados para garantir que receba todas as informações importantes sobre seus eventos. Isso inclui seu número de celular para receber lembretes via SMS.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
