"use client";

import React, { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { DashboardStatsDTO, InscricaoAtletaDTO } from "@/types/atleta";
import { StatCard } from "./cards/StatCard";
import { QuickActionCard } from "./cards/QuickActionCard";
import { NextRaceCard, NextRaceSkeleton } from "./cards/NextRaceCard";
import { EmptyState } from "./EmptyState";
import { Ticket, Trophy, User, Search, HelpCircle } from "lucide-react";
import Link from "next/link";

export function Dashboard() {
    // ✅ Dados do usuário vêm do AuthContext — sem chamada extra a /usuarios/me
    const { user, loading: authLoading } = useAuth();

    const [inscricoes, setInscricoes] = useState<InscricaoAtletaDTO[]>([]);
    const [loadingInscricoes, setLoadingInscricoes] = useState(true);
    const [stats, setStats] = useState<DashboardStatsDTO>({ ativas: 0, concluidas: 0 });
    const [saudacao, setSaudacao] = useState("Olá");

    // Saudação computada uma vez no mount, sem dependências que causem re-exeucção
    useEffect(() => {
        const hora = new Date().getHours();
        if (hora < 12) setSaudacao("Bom dia");
        else if (hora < 18) setSaudacao("Boa tarde");
        else setSaudacao("Boa noite");
    }, []);

    // ✅ Busca inscrições APENAS quando a autenticação resolveu E o usuário existe
    // Dependência correta: [authLoading, user?.id]
    // - Não roda enquanto authLoading=true (evita chamada antes de saber se há sessão)
    // - Re-roda se o user.id mudar (ex.: re-login com conta diferente)
    useEffect(() => {
        if (authLoading) return;         // Auth ainda em progresso → aguarda
        if (!user) {                     // Não autenticado → layout vai redirecionar
            setLoadingInscricoes(false);
            return;
        }

        let cancelled = false; // Previne setState em componente já desmontado

        async function fetchInscricoes() {
            setLoadingInscricoes(true);
            try {
                const inscRes = await apiFetch("/inscricoes/usuario/minhas");
                if (cancelled) return;

                if (inscRes.ok) {
                    const { inscricoes: data } = await inscRes.json();
                    setInscricoes(data);

                    const ativas = data.filter((i: InscricaoAtletaDTO) =>
                        ["CONFIRMADA", "PENDENTE_PAGAMENTO", "AGUARDANDO_CONFIRMACAO"].includes(i.status)
                    ).length;
                    const concluidas = data.filter((i: InscricaoAtletaDTO) => i.concluidaPeloAtleta).length;
                    setStats({ ativas, concluidas });
                }
            } catch (error) {
                if (!cancelled) console.error("Erro ao buscar inscrições:", error);
            } finally {
                if (!cancelled) setLoadingInscricoes(false);
            }
        }

        fetchInscricoes();

        return () => { cancelled = true; }; // Cleanup: cancela se desmontar antes do fetch
    }, [authLoading, user?.id]); // ← dependências corretas, sem risco de loop

    // Próxima corrida: primeira confirmada no futuro, ordenada por data
    const proximaCorrida = inscricoes
        .filter((i) => i.status === "CONFIRMADA" && new Date(i.evento.dataEvento) >= new Date())
        .sort((a, b) => new Date(a.evento.dataEvento).getTime() - new Date(b.evento.dataEvento).getTime())[0];

    const primeiroNome = user?.nome?.split(" ")[0] || "Atleta";
    const loadingDados = authLoading || loadingInscricoes;

    // Estado (b): Auth resolveu sem usuário — layout redireciona, mas prevenimos render quebrado
    if (!authLoading && !user) {
        return (
            <div className="max-w-5xl mx-auto py-20 flex items-center justify-center">
                <p className="text-slate-500 text-sm">Redirecionando...</p>
            </div>
        );
    }

    return (
        <div className="max-w-5xl mx-auto space-y-6 sm:space-y-10 pb-12">
            {/* 1. Header & Greeting */}
            <header className="flex flex-col md:flex-row md:items-end justify-between gap-2 sm:gap-4">
                <div>
                    {authLoading ? (
                        // Estado (a): skeleton enquanto auth carrega — sem "Olá, undefined"
                        <div className="space-y-2">
                            <div className="h-9 w-64 bg-slate-200 rounded-lg animate-pulse" />
                            <div className="h-5 w-48 bg-slate-100 rounded animate-pulse" />
                        </div>
                    ) : (
                        <>
                            <h1 className="text-3xl font-extrabold text-slate-900 tracking-tight">
                                {saudacao}, {primeiroNome}.
                            </h1>
                            <p className="text-slate-500 mt-1">Acompanhe suas inscrições e próximos desafios.</p>
                        </>
                    )}
                </div>

                {/* CTA — desktop */}
                <div className="hidden md:block">
                    <Link
                        href="/"
                        className="inline-flex items-center gap-2 px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-xl shadow-md shadow-slate-900/10 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ed7424] focus-visible:ring-offset-2"
                    >
                        <Search className="w-5 h-5" />
                        <span>Encontrar Corridas</span>
                    </Link>
                </div>
            </header>

            {/* CTA — mobile */}
            <div className="block md:hidden">
                <Link
                    href="/"
                    className="flex items-center justify-center gap-2 w-full px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-xl shadow-md shadow-slate-900/10 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ed7424] focus-visible:ring-offset-2"
                >
                    <Search className="w-5 h-5" />
                    <span>Encontrar Corridas</span>
                </Link>
            </div>

            {/* 2. Próxima Corrida */}
            <section>
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4">Sua próxima corrida</h2>
                {loadingDados ? (
                    <NextRaceSkeleton />
                ) : proximaCorrida ? (
                    <NextRaceCard inscricao={proximaCorrida} />
                ) : (
                    <EmptyState
                        icon={Ticket}
                        title="Nenhum evento próximo"
                        description="Você não tem inscrições ativas para os próximos meses. Que tal procurar um novo desafio?"
                        actionLabel="Explorar Eventos"
                        actionHref="/"
                    />
                )}
            </section>

            {/* 3. Visão Geral */}
            <section>
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4">Visão Geral</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <StatCard
                        label="Inscrições Ativas"
                        value={stats.ativas}
                        icon={Ticket}
                        description={stats.ativas > 0 ? "Eventos aguardando sua participação" : "Nenhuma inscrição no momento"}
                        isLoading={loadingDados}
                    />
                    <StatCard
                        label="Corridas Concluídas"
                        value={stats.concluidas}
                        icon={Trophy}
                        description={stats.concluidas > 0 ? "Continue batendo suas metas!" : "Participe de um evento para ganhar medalhas"}
                        isLoading={loadingDados}
                    />
                </div>
            </section>

            {/* 4. Atalhos */}
            <section>
                <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-4">Atalhos</h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <QuickActionCard
                        href="/atleta/inscricoes"
                        title="Minhas Inscrições"
                        description="Acesse histórico e comprovantes"
                        icon={Ticket}
                    />
                    <QuickActionCard
                        href="/atleta/perfil"
                        title="Meu Perfil"
                        description="Gerencie seus dados pessoais"
                        icon={User}
                    />
                    <QuickActionCard
                        href="https://wa.me/556182007257?text=Ol%C3%A1%2C%20tenho%20d%C3%BAvidas%20em%20rela%C3%A7%C3%A3o%20aos%20eventos%2C%20poderia%20me%20ajudar%3F"
                        title="Ajuda e Suporte"
                        description="Fale com a organização"
                        icon={HelpCircle}
                    />
                </div>
            </section>
        </div>
    );
}
