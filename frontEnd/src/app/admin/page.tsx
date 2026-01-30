"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

interface DashboardStats {
  totalInscricoes: number;
  inscricoesConfirmadas: number;
  receitaTotal: number;
  eventosAtivos: number;
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<DashboardStats>({
    totalInscricoes: 0,
    inscricoesConfirmadas: 0,
    receitaTotal: 0,
    eventosAtivos: 1,
  });

  useEffect(() => {
    // Simular dados - conectar com API depois
    setStats({
      totalInscricoes: 42,
      inscricoesConfirmadas: 38,
      receitaTotal: 320000,
      eventosAtivos: 1,
    });
  }, []);

  const formatCurrency = (value: number) => {
    return (value / 100).toLocaleString("pt-BR", {
      style: "currency",
      currency: "BRL",
    });
  };

  const statsCards = [
    {
      label: "Total de Inscrições",
      value: stats.totalInscricoes,
      change: "+12% este mês",
      changeType: "positive",
      icon: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z",
      color: "orange",
    },
    {
      label: "Inscrições Confirmadas",
      value: stats.inscricoesConfirmadas,
      change: `${Math.round((stats.inscricoesConfirmadas / stats.totalInscricoes) * 100) || 0}% do total`,
      changeType: "neutral",
      icon: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z",
      color: "emerald",
    },
    {
      label: "Receita Total",
      value: formatCurrency(stats.receitaTotal),
      change: "+8% este mês",
      changeType: "positive",
      icon: "M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
      color: "blue",
      isMonetary: true,
    },
    {
      label: "Eventos Ativos",
      value: stats.eventosAtivos,
      change: "Com inscrições abertas",
      changeType: "neutral",
      icon: "M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z",
      color: "purple",
    },
  ];

  const quickActions = [
    {
      href: "/admin/eventos/novo",
      title: "Novo Evento",
      icon: "M12 6v6m0 0v6m0-6h6m-6 0H6",
      color: "orange",
      bgColor: "bg-gradient-to-br from-[#ed7424] to-[#de5a1a]",
    },
    {
      href: "/admin/inscricoes",
      title: "Exportar Inscritos",
      icon: "M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4",
      color: "blue",
      bgColor: "bg-gradient-to-br from-blue-500 to-blue-600",
    },
    {
      href: "#",
      title: "Check-in de Kit",
      icon: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4",
      color: "emerald",
      bgColor: "bg-gradient-to-br from-emerald-500 to-emerald-600",
    },
    {
      href: "/admin/financeiro",
      title: "Relatórios",
      icon: "M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
      color: "purple",
      bgColor: "bg-gradient-to-br from-purple-500 to-purple-600",
    },
  ];

  const getColorClasses = (color: string) => {
    const colors: Record<string, { bg: string; text: string; light: string }> = {
      orange: { bg: "bg-orange-500", text: "text-orange-600", light: "bg-orange-50" },
      emerald: { bg: "bg-emerald-500", text: "text-emerald-600", light: "bg-emerald-50" },
      blue: { bg: "bg-blue-500", text: "text-blue-600", light: "bg-blue-50" },
      purple: { bg: "bg-purple-500", text: "text-purple-600", light: "bg-purple-50" },
    };
    return colors[color] || colors.orange;
  };

  return (
    <div className="space-y-8 min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="min-w-0">
          <h1
            className="text-2xl lg:text-3xl font-extrabold text-slate-900 truncate"
            style={{ fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', sans-serif" }}
          >
            Visão Geral
          </h1>
          <p className="text-slate-500 mt-1">Acompanhe as métricas da plataforma em tempo real</p>
        </div>
        <div className="flex items-center gap-3">
          <select className="px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#ed7424]/20 focus:border-[#ed7424]">
            <option>Últimos 7 dias</option>
            <option>Últimos 30 dias</option>
            <option>Este mês</option>
            <option>Este ano</option>
          </select>
          <button className="px-4 py-2 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold text-sm rounded-xl shadow-lg shadow-orange-500/25 hover:shadow-orange-500/40 transition-all duration-300">
            Atualizar
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statsCards.map((stat, index) => {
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
                  text-xs font-medium px-2.5 py-1 rounded-full flex items-center gap-1
                  ${stat.changeType === "positive" ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-500"}
                `}>
                  {stat.changeType === "positive" && (
                    <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M5.293 9.707a1 1 0 010-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 01-1.414 1.414L11 7.414V15a1 1 0 11-2 0V7.414L6.707 9.707a1 1 0 01-1.414 0z" clipRule="evenodd" />
                    </svg>
                  )}
                  {stat.change}
                </span>
              </div>
              <p className="text-sm font-medium text-slate-500 mb-1">{stat.label}</p>
              <p
                className={`font-extrabold text-slate-900 ${stat.isMonetary ? "text-2xl" : "text-3xl"}`}
                style={{ fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', sans-serif" }}
              >
                {stat.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Recent Inscriptions - takes 2 columns */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-100 overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
            <div>
              <h2
                className="text-lg font-bold text-slate-900"
                style={{ fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', sans-serif" }}
              >
                Inscrições Recentes
              </h2>
              <p className="text-sm text-slate-500 mt-0.5">Últimas inscrições realizadas</p>
            </div>
            <Link
              href="/admin/inscricoes"
              className="text-sm font-semibold text-[#ed7424] hover:text-[#de5a1a] transition-colors flex items-center gap-1"
            >
              Ver todas
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </Link>
          </div>
          <div className="p-6">
            <div className="space-y-3">
              {[1, 2, 3, 4, 5].map((i) => (
                <div
                  key={i}
                  className="group flex items-center justify-between p-4 bg-slate-50 hover:bg-slate-100 rounded-xl transition-all duration-200"
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 bg-gradient-to-br from-[#ed7424] to-[#de5a1a] rounded-xl flex items-center justify-center shadow-lg shadow-orange-500/20">
                      <span className="text-white font-bold text-sm">A{i}</span>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900 group-hover:text-[#ed7424] transition-colors">
                        Atleta Exemplo {i}
                      </p>
                      <p className="text-sm text-slate-500">Corrida Teste 2026 • 5km</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium text-slate-500">R$ 80,00</span>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 text-emerald-700 text-xs font-bold rounded-full">
                      <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full"></span>
                      Confirmada
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Revenue Breakdown */}
        <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-100">
            <h2
              className="text-lg font-bold text-slate-900"
              style={{ fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', sans-serif" }}
            >
              Receita por Método
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">Distribuição de pagamentos</p>
          </div>
          <div className="p-6 space-y-6">
            {[
              { method: "PIX", value: 240000, percentage: 75, color: "emerald" },
              { method: "Cartão de Crédito", value: 72000, percentage: 22.5, color: "blue" },
              { method: "Boleto", value: 8000, percentage: 2.5, color: "orange" },
            ].map((item, index) => {
              const colorClasses = getColorClasses(item.color);
              return (
                <div key={index}>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className={`w-2.5 h-2.5 rounded-full ${colorClasses.bg}`}></div>
                      <span className="text-sm font-medium text-slate-700">{item.method}</span>
                    </div>
                    <span className="text-sm font-bold text-slate-900">{formatCurrency(item.value)}</span>
                  </div>
                  <div className="w-full bg-slate-100 rounded-full h-2">
                    <div
                      className={`${colorClasses.bg} h-2 rounded-full transition-all duration-500`}
                      style={{ width: `${item.percentage}%` }}
                    ></div>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">{item.percentage}% do total</p>
                </div>
              );
            })}

            <div className="pt-6 border-t border-slate-100">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-slate-500">Total</span>
                <span
                  className="text-xl font-extrabold text-slate-900"
                  style={{ fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', sans-serif" }}
                >
                  {formatCurrency(stats.receitaTotal)}
                </span>
              </div>
            </div>
          </div>
        </div>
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
          <p className="text-sm text-slate-500 mt-0.5">Acesse as principais funcionalidades</p>
        </div>
        <div className="p-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {quickActions.map((action, index) => (
              <Link
                key={index}
                href={action.href}
                className="group flex flex-col items-center justify-center p-6 bg-slate-50 hover:bg-slate-100 rounded-2xl transition-all duration-300"
              >
                <div className={`
                  w-14 h-14 ${action.bgColor} rounded-2xl flex items-center justify-center text-white mb-4
                  group-hover:scale-110 group-hover:shadow-lg transition-all duration-300
                  ${action.color === "orange" && "shadow-orange-500/20"}
                  ${action.color === "blue" && "shadow-blue-500/20"}
                  ${action.color === "emerald" && "shadow-emerald-500/20"}
                  ${action.color === "purple" && "shadow-purple-500/20"}
                `}>
                  <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={action.icon} />
                  </svg>
                </div>
                <span
                  className="text-sm font-bold text-slate-900"
                  style={{ fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', sans-serif" }}
                >
                  {action.title}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>

      {/* Activity Timeline */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 rounded-2xl p-8 relative overflow-hidden">
        {/* Background decorations */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-[#ed7424]/10 rounded-full blur-[100px]" />
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-[#ed7424]/5 rounded-full blur-[80px]" />

        <div className="relative z-10">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2
                className="text-xl font-bold text-white"
                style={{ fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', sans-serif" }}
              >
                Atividade Recente
              </h2>
              <p className="text-slate-400 text-sm mt-1">Últimas ações realizadas na plataforma</p>
            </div>
            <button className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white font-medium text-sm rounded-xl transition-colors">
              Ver histórico completo
            </button>
          </div>

          <div className="space-y-4">
            {[
              { action: "Nova inscrição", user: "João Silva", time: "há 5 minutos", icon: "M12 6v6m0 0v6m0-6h6m-6 0H6" },
              { action: "Pagamento confirmado", user: "Maria Santos", time: "há 12 minutos", icon: "M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" },
              { action: "Check-in realizado", user: "Pedro Oliveira", time: "há 1 hora", icon: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" },
            ].map((item, index) => (
              <div key={index} className="flex items-center gap-4 p-4 bg-white/5 rounded-xl">
                <div className="w-10 h-10 bg-white/10 rounded-xl flex items-center justify-center">
                  <svg className="w-5 h-5 text-[#ed7424]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} />
                  </svg>
                </div>
                <div className="flex-1">
                  <p className="text-white font-medium">{item.action}</p>
                  <p className="text-slate-400 text-sm">{item.user}</p>
                </div>
                <span className="text-slate-500 text-sm">{item.time}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
