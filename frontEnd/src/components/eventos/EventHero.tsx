"use client";

import { useState, useEffect } from "react";
import { Calendar, MapPin, Clock, ArrowLeft, Share2, Heart, Check } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { apiFetch } from "@/lib/api";

interface EventHeroProps {
    titulo: string;
    slug: string;
    eventoId: string;
    bannerImagemUrl: string | null;
    dataEvento: {
        dia: string;
        mes: string;
        mesLongo: string;
        ano: number;
        diaSemana: string;
        completa: string;
    };
    horarioLargada: string | null;
    cidade: string;
    estado: string;
    localNome: string;
}

export function EventHero({
    titulo,
    slug,
    eventoId,
    bannerImagemUrl,
    dataEvento,
    horarioLargada,
    cidade,
    estado,
    localNome,
}: EventHeroProps) {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { user } = useAuth();

    const [copiado, setCopiado] = useState(false);
    const [favoritado, setFavoritado] = useState(false);
    const [loadingFav, setLoadingFav] = useState(false);
    const [toast, setToast] = useState<string | null>(null);

    function showToast(msg: string) {
        setToast(msg);
        setTimeout(() => setToast(null), 3000);
    }

    // Carrega status inicial do favorito
    useEffect(() => {
        if (!user || !eventoId) return;
        // Cache sessionStorage por 5 minutos — evita re-fetch no mesmo evento
        try {
            const key = `cp_fav_${eventoId}`;
            const cached = sessionStorage.getItem(key);
            if (cached) {
                const { val, expiresAt } = JSON.parse(cached);
                if (Date.now() < expiresAt) {
                    setFavoritado(!!val);
                    return;
                }
            }
        } catch { }
        apiFetch(`/favoritos/${eventoId}/check`)
            .then((r: any) => r.json())
            .then((d: any) => {
                setFavoritado(!!d.favoritado);
                try {
                    sessionStorage.setItem(`cp_fav_${eventoId}`, JSON.stringify({
                        val: !!d.favoritado,
                        expiresAt: Date.now() + 5 * 60 * 1000,
                    }));
                } catch { }
            })
            .catch(() => {});
    }, [user, eventoId]);

    // Auto-favorita se vier de redirect pós-login com ?favoritar=1
    useEffect(() => {
        if (!user || !eventoId) return;
        if (searchParams.get("favoritar") !== "1") return;

        // Remove o param da URL sem recarregar
        const url = new URL(window.location.href);
        url.searchParams.delete("favoritar");
        window.history.replaceState({}, "", url.toString());

        // PUT sempre adiciona — nunca remove, mesmo que outra conta já tenha favoritado antes
        setLoadingFav(true);
        apiFetch(`/favoritos/${eventoId}`, { method: "PUT" })
            .then((r: any) => r.json())
            .then(() => {
                setFavoritado(true);
                showToast("Evento salvo nos seus favoritos!");
            })
            .catch(() => {})
            .finally(() => setLoadingFav(false));
    }, [user, eventoId, searchParams]);

    async function handleFavoritar() {
        if (!user) {
            // Não logado: redireciona para login com params de retorno
            const redirectUrl = `/eventos/${slug}?favoritar=1`;
            router.push(`/login?redirect=${encodeURIComponent(redirectUrl)}`);
            return;
        }

        setLoadingFav(true);
        try {
            const res = await apiFetch(`/favoritos/${eventoId}`, { method: "POST" });
            const data = await res.json();
            setFavoritado(data.favoritado);
            showToast(data.favoritado ? "Evento salvo nos seus favoritos!" : "Evento removido dos favoritos.");
        } catch {
            showToast("Erro ao salvar. Tente novamente.");
        } finally {
            setLoadingFav(false);
        }
    }

    async function handleCompartilhar() {
        const url = window.location.href;
        const texto = `Olá, veja só esse evento de corrida que vou participar.`;

        if (navigator.share) {
            try {
                await navigator.share({ title: titulo, text: texto, url });
            } catch {
                // usuário cancelou
            }
            return;
        }

        try {
            await navigator.clipboard.writeText(texto);
            setCopiado(true);
            setTimeout(() => setCopiado(false), 2500);
        } catch {}
    }

    return (
        <div className="w-full">
            {/* Toast */}
            {toast && (
                <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 bg-slate-900 text-white text-sm font-medium rounded-xl shadow-xl animate-in fade-in slide-in-from-bottom-4">
                    {toast}
                </div>
            )}

            {/* ── Mobile Fixed Header ───────────────────────── */}
            <div className="md:hidden fixed top-0 left-0 right-0 z-50 h-[64px] bg-gradient-to-r from-[#0C307A] via-[#041235] to-[#0C307A] shadow-md flex items-center px-4">
                <Link
                    href="/"
                    className="flex items-center gap-2 text-white/80 hover:text-white transition-colors"
                    aria-label="Voltar para eventos"
                >
                    <ArrowLeft className="w-5 h-5" />
                </Link>
                <div className="absolute left-1/2 -translate-x-1/2">
                    <Image
                        src="/CP_Logo_Texto.png"
                        alt="Conta Passos"
                        width={130}
                        height={30}
                        className="w-[130px] h-auto object-contain"
                        priority
                    />
                </div>
            </div>

            {/* ── Responsive Banner Section ───────────────────────── */}
            <div className="relative w-full bg-gray-50 md:bg-slate-900 pt-[64px] md:pt-6 md:pb-10 border-b border-slate-200 md:border-none">
                {/* Background glows (Desktop only) */}
                <div className="hidden md:block absolute inset-0 overflow-hidden pointer-events-none">
                    <div className="absolute -top-24 -right-24 w-96 h-96 bg-[#274BB5]/20 rounded-full blur-3xl opacity-50" />
                    <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-[#041235]/20 rounded-full blur-3xl opacity-50" />
                </div>

                {/* Back Button (Desktop Only) */}
                <div className="hidden md:block container-custom relative z-20 mb-6">
                    <Link
                        href="/"
                        className="group inline-flex items-center gap-2 text-slate-400 hover:text-white transition-colors font-medium border-none shadow-none"
                    >
                        <div className="w-6 h-6 rounded-full bg-white/5 flex items-center justify-center group-hover:bg-white/10 transition-colors shrink-0">
                            <ArrowLeft className="w-3 h-3" />
                        </div>
                        <span>Voltar para eventos</span>
                    </Link>
                </div>

                <div className="w-full max-w-[1280px] mx-auto px-0 md:px-6 relative z-10">
                    <div className="w-full overflow-hidden shadow-sm md:shadow-2xl md:ring-1 md:ring-white/10 md:rounded-[2rem] bg-slate-100 md:bg-slate-800">
                        {bannerImagemUrl ? (
                            <Image
                                src={bannerImagemUrl}
                                alt="Banner do evento"
                                width={1280}
                                height={720}
                                priority
                                className="w-full h-auto object-cover"
                                sizes="100vw"
                            />
                        ) : (
                            <div className="aspect-[16/9] md:aspect-[21/9] bg-gradient-to-br from-slate-200 to-slate-300 md:from-slate-800 md:to-slate-900 flex items-center justify-center">
                                <span className="text-slate-500 md:text-slate-600 font-bold text-sm md:text-xl uppercase tracking-widest">Sem imagem de capa</span>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* ── Light section: title + event info + action buttons ── */}
            <div className="bg-gray-50 w-full border-b border-slate-200">
                <div className="container-custom py-8">
                    <h1 className="text-2xl md:text-3xl lg:text-4xl font-extrabold text-slate-900 mb-5 leading-tight tracking-tight">
                        {titulo}
                    </h1>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">

                        <div className="lg:col-span-8 flex flex-wrap items-center gap-6 text-sm md:text-base text-slate-700">
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-[#274BB5]">
                                    <Calendar className="w-4 h-4" />
                                </div>
                                <span className="font-medium">
                                    <span className="block text-xs text-slate-400">Data</span>
                                    {dataEvento.diaSemana}, {dataEvento.dia} de {dataEvento.mesLongo}
                                </span>
                            </div>

                            {horarioLargada && <div className="hidden md:block w-px h-8 bg-slate-200" />}

                            {horarioLargada && (
                                <div className="flex items-center gap-2.5">
                                    <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-[#274BB5]">
                                        <Clock className="w-4 h-4" />
                                    </div>
                                    <span className="font-medium">
                                        <span className="block text-xs text-slate-400">Horário</span>
                                        {horarioLargada}
                                    </span>
                                </div>
                            )}

                            <div className="hidden md:block w-px h-8 bg-slate-200" />

                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-blue-50 flex items-center justify-center text-[#274BB5]">
                                    <MapPin className="w-4 h-4" />
                                </div>
                                <span className="font-medium">
                                    <span className="block text-xs text-slate-400">Local</span>
                                    {localNome} • {cidade}/{estado}
                                </span>
                            </div>
                        </div>

                        {/* Botões */}
                        <div className="lg:col-span-4 flex items-center justify-center gap-3">
                            <button
                                onClick={handleCompartilhar}
                                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border transition-all text-sm font-medium shadow-sm ${
                                    copiado
                                        ? "border-emerald-400 bg-emerald-50 text-emerald-600"
                                        : "border-slate-200 bg-white text-slate-600 hover:text-[#274BB5] hover:border-[#274BB5]"
                                }`}
                            >
                                {copiado ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
                                {copiado ? "Link copiado!" : "Compartilhar"}
                            </button>

                            <button
                                onClick={handleFavoritar}
                                disabled={loadingFav}
                                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl border transition-all text-sm font-medium shadow-sm disabled:opacity-60 ${
                                    favoritado
                                        ? "border-rose-300 bg-rose-50 text-rose-500"
                                        : "border-slate-200 bg-white text-slate-600 hover:text-rose-500 hover:border-rose-300"
                                }`}
                            >
                                <Heart className={`w-4 h-4 transition-all ${favoritado ? "fill-rose-500" : ""}`} />
                                {favoritado ? "Salvo" : "Favoritar"}
                            </button>
                        </div>

                    </div>
                </div>
            </div>
        </div>
    );
}
