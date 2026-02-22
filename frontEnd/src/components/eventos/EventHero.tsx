import { Calendar, MapPin, Clock, ArrowLeft, Share2, Heart } from "lucide-react";
import Link from "next/link";

interface EventHeroProps {
    titulo: string;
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
    bannerImagemUrl,
    dataEvento,
    horarioLargada,
    cidade,
    estado,
    localNome,
}: EventHeroProps) {
    return (
        <div className="w-full">
            {/* ── Dark section: banner only ───────────────────────── */}
            <div className="relative w-full bg-slate-900 pt-4 pb-8">
                {/* Background Decor */}
                <div className="absolute inset-0 overflow-hidden pointer-events-none">
                    <div className="absolute -top-24 -right-24 w-96 h-96 bg-orange-500/20 rounded-full blur-3xl opacity-50" />
                    <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-blue-600/20 rounded-full blur-3xl opacity-50" />
                </div>

                {/* Navigation */}
                <div className="container-custom relative z-10">
                    <div className="flex items-center mb-4">
                        <Link
                            href="/"
                            className="group flex items-center gap-1.5 text-slate-500 hover:text-white transition-colors text-xs font-medium"
                        >
                            <div className="w-6 h-6 rounded-full bg-white/5 flex items-center justify-center group-hover:bg-white/10 transition-colors">
                                <ArrowLeft className="w-3 h-3" />
                            </div>
                            Voltar para eventos
                        </Link>
                    </div>
                </div>

                {/* Banner — alinhado com container-custom (1280px) */}
                <div className="w-full max-w-[1280px] mx-auto px-0 sm:px-6 relative z-10">
                    <div className="overflow-hidden shadow-2xl ring-1 ring-white/10 sm:rounded-2xl">
                        {bannerImagemUrl ? (
                            <img
                                src={bannerImagemUrl}
                                alt="Banner do evento"
                                className="w-full h-auto object-contain"
                            />
                        ) : (
                            <div className="aspect-[16/9] bg-gradient-to-br from-slate-800 to-slate-900 flex items-center justify-center">
                                <span className="text-slate-600 font-bold text-xl uppercase tracking-widest">Sem imagem de capa</span>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* ── Light section: title + event info + action buttons ── */}
            <div className="bg-gray-50 w-full border-b border-slate-200">
                <div className="container-custom py-8">
                    {/* Title */}
                    <h1 className="text-2xl md:text-3xl lg:text-4xl font-extrabold text-slate-900 mb-5 leading-tight tracking-tight">
                        {titulo}
                    </h1>

                    {/* Info row + action buttons aligned with sidebar */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">

                        {/* Left: event info — mirrors the 8-col content area */}
                        <div className="lg:col-span-8 flex flex-wrap items-center gap-6 text-sm md:text-base text-slate-700">
                            {/* Data */}
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-orange-50 flex items-center justify-center text-orange-500">
                                    <Calendar className="w-4 h-4" />
                                </div>
                                <span className="font-medium">
                                    <span className="block text-xs text-slate-400">Data</span>
                                    {dataEvento.diaSemana}, {dataEvento.dia} de {dataEvento.mesLongo}
                                </span>
                            </div>

                            {horarioLargada && <div className="hidden md:block w-px h-8 bg-slate-200" />}

                            {/* Horário */}
                            {horarioLargada && (
                                <div className="flex items-center gap-2.5">
                                    <div className="w-8 h-8 rounded-lg bg-orange-50 flex items-center justify-center text-orange-500">
                                        <Clock className="w-4 h-4" />
                                    </div>
                                    <span className="font-medium">
                                        <span className="block text-xs text-slate-400">Horário</span>
                                        {horarioLargada}
                                    </span>
                                </div>
                            )}

                            <div className="hidden md:block w-px h-8 bg-slate-200" />

                            {/* Local */}
                            <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-orange-50 flex items-center justify-center text-orange-500">
                                    <MapPin className="w-4 h-4" />
                                </div>
                                <span className="font-medium">
                                    <span className="block text-xs text-slate-400">Local</span>
                                    {localNome} • {cidade}/{estado}
                                </span>
                            </div>
                        </div>

                        {/* Right: Share + Favorite — mirrors the 4-col sidebar area */}
                        <div className="lg:col-span-4 flex items-center justify-center gap-3">
                            <button className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-[#ed7424] hover:border-[#ed7424] transition-all text-sm font-medium shadow-sm">
                                <Share2 className="w-4 h-4" />
                                Compartilhar
                            </button>
                            <button className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-rose-500 hover:border-rose-300 transition-all text-sm font-medium shadow-sm">
                                <Heart className="w-4 h-4" />
                                Favoritar
                            </button>
                        </div>

                    </div>
                </div>
            </div>
        </div>
    );
}
