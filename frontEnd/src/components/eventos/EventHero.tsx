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
        <div className="relative w-full bg-slate-900 pb-12 pt-8 lg:pt-12">
            {/* Background Decor */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div className="absolute -top-24 -right-24 w-96 h-96 bg-orange-500/20 rounded-full blur-3xl opacity-50" />
                <div className="absolute -bottom-24 -left-24 w-96 h-96 bg-blue-600/20 rounded-full blur-3xl opacity-50" />
            </div>

            <div className="container-custom relative z-10">
                {/* Navigation & Actions */}
                <div className="flex items-center justify-between mb-8">
                    <Link
                        href="/"
                        className="group flex items-center gap-2 text-slate-400 hover:text-white transition-colors text-sm font-medium"
                    >
                        <div className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center group-hover:bg-white/10 transition-colors">
                            <ArrowLeft className="w-4 h-4" />
                        </div>
                        Voltar para eventos
                    </Link>

                    <div className="flex items-center gap-3">
                        <button className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-full transition-all">
                            <Share2 className="w-5 h-5" />
                        </button>
                        <button className="p-2 text-slate-400 hover:text-white hover:bg-white/10 rounded-full transition-all">
                            <Heart className="w-5 h-5" />
                        </button>
                    </div>
                </div>

                {/* Hero Content */}
                <div className="grid grid-cols-1 lg:grid-cols-1 gap-8">
                    {/* Banner Container */}
                    <div className="relative w-full aspect-[21/9] lg:aspect-[21/7] rounded-3xl overflow-hidden shadow-2xl ring-1 ring-white/10 group">
                        {bannerImagemUrl ? (
                            <div
                                className="absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-105"
                                style={{ backgroundImage: `url(${bannerImagemUrl})` }}
                            />
                        ) : (
                            <div className="absolute inset-0 bg-gradient-to-br from-slate-800 to-slate-900 flex items-center justify-center">
                                <span className="text-slate-600 font-bold text-xl uppercase tracking-widest">Sem imagem de capa</span>
                            </div>
                        )}

                        {/* Gradient Overlay for Text Readability */}
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/40 to-transparent opacity-90" />

                        {/* Content positioned at bottom left */}
                        <div className="absolute bottom-0 left-0 w-full p-6 lg:p-10">
                            <div className="max-w-4xl">
                                <div className="flex items-center gap-3 mb-4">
                                    <span className="px-3 py-1 bg-orange-500 text-white text-xs font-bold rounded-full uppercase tracking-wider shadow-lg shadow-orange-500/20">
                                        Confirmado
                                    </span>
                                    <span className="px-3 py-1 bg-white/10 backdrop-blur-md text-white text-xs font-medium rounded-full border border-white/10">
                                        {dataEvento.ano}
                                    </span>
                                </div>

                                <h1 className="text-3xl md:text-4xl lg:text-5xl font-extrabold text-white mb-6 leading-tight tracking-tight">
                                    {titulo}
                                </h1>

                                {/* Key Info Row */}
                                <div className="flex flex-wrap items-center gap-6 text-sm md:text-base text-slate-200">
                                    <div className="flex items-center gap-2.5">
                                        <div className="w-8 h-8 rounded-lg bg-white/10 backdrop-blur-sm flex items-center justify-center text-orange-400">
                                            <Calendar className="w-4 h-4" />
                                        </div>
                                        <span className="font-medium">
                                            <span className="block text-xs text-slate-400">Data</span>
                                            {dataEvento.diaSemana}, {dataEvento.dia} de {dataEvento.mesLongo}
                                        </span>
                                    </div>

                                    {horarioLargada && (
                                        <div className="hidden md:block w-px h-8 bg-white/10" />
                                    )}

                                    {horarioLargada && (
                                        <div className="flex items-center gap-2.5">
                                            <div className="w-8 h-8 rounded-lg bg-white/10 backdrop-blur-sm flex items-center justify-center text-orange-400">
                                                <Clock className="w-4 h-4" />
                                            </div>
                                            <span className="font-medium">
                                                <span className="block text-xs text-slate-400">Horário</span>
                                                {horarioLargada}
                                            </span>
                                        </div>
                                    )}

                                    <div className="hidden md:block w-px h-8 bg-white/10" />

                                    <div className="flex items-center gap-2.5">
                                        <div className="w-8 h-8 rounded-lg bg-white/10 backdrop-blur-sm flex items-center justify-center text-orange-400">
                                            <MapPin className="w-4 h-4" />
                                        </div>
                                        <span className="font-medium">
                                            <span className="block text-xs text-slate-400">Local</span>
                                            {localNome} • {cidade}/{estado}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
