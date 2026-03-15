"use client";

import { useState, useRef, useEffect } from "react";
import Image from "next/image";
import { Info, AlertCircle, MapPin, Users, Trophy, ScrollText, X, Play, Pause, Volume2, VolumeX, Maximize, Minimize } from "lucide-react";

interface TamanhoItem {
    id: string;
    nome: string;
    ordem: number;
}

interface ItemKit {
    id: string;
    nome: string;
    descricao: string | null;
    temTamanhos: boolean;
    tamanhos: TamanhoItem[];
}

interface KitGrupo {
    id: string;
    nome: string;
    itens: ItemKit[];
}

interface Categoria {
    id: string;
    nome: string;
    descricao: string | null;
    distancia: string;
    genero: string;
    vagasTotal: number | null;
    vagasOcupadas: number;
    idadeMinima: number | null;
    idadeMaxima: number | null;
}

interface EventContentProps {
    descricao: string;
    regulamento: string;
    localNome: string;
    endereco: string;
    cidade: string;
    estado: string;
    percursoVideoUrl?: string | null;
    kitImagemUrl: string | null;
    descricaoKit: string | null;
    tamanhosDisponiveis: string[];
    kits: KitGrupo[];
    categorias: Categoria[];
    coordenadas: string | null;
    observacoes: string | null;
    contatoEvento: string | null;
    localRetirada?: string | null;
    dataRetiradaInicio?: string | null;
    dataRetiradaFim?: string | null;
    horarioRetirada?: string | null;
    informacoesEntregaKit?: string | null;
}

function formatTime(s: number) {
    if (!s || isNaN(s)) return "0:00";
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, "0")}`;
}

function VideoPlayer({ src }: { src: string }) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const progressRef = useRef<HTMLDivElement>(null);
    const hideTimeout = useRef<NodeJS.Timeout | null>(null);

    const [isPlaying, setIsPlaying] = useState(false);
    const [isMuted, setIsMuted] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [showControls, setShowControls] = useState(true);
    const [isFullscreen, setIsFullscreen] = useState(false);

    const progress = duration ? (currentTime / duration) * 100 : 0;

    useEffect(() => {
        const onFsChange = () => setIsFullscreen(!!document.fullscreenElement);
        document.addEventListener("fullscreenchange", onFsChange);
        return () => document.removeEventListener("fullscreenchange", onFsChange);
    }, []);

    function scheduleHide() {
        if (hideTimeout.current) clearTimeout(hideTimeout.current);
        hideTimeout.current = setTimeout(() => setShowControls(false), 2500);
    }

    function handleMouseMove() {
        setShowControls(true);
        if (isPlaying) scheduleHide();
    }

    function togglePlay() {
        const v = videoRef.current;
        if (!v) return;
        if (v.paused) { v.play(); }
        else { v.pause(); }
    }

    function toggleMute() {
        const v = videoRef.current;
        if (!v) return;
        v.muted = !v.muted;
        setIsMuted(v.muted);
    }

    function handleSeek(e: React.MouseEvent<HTMLDivElement>) {
        const v = videoRef.current;
        const bar = progressRef.current;
        if (!v || !bar || !duration) return;
        const rect = bar.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        v.currentTime = ratio * duration;
    }

    function toggleFullscreen() {
        const c = containerRef.current;
        if (!c) return;
        if (!document.fullscreenElement) {
            c.requestFullscreen();
        } else {
            document.exitFullscreen();
        }
    }

    return (
        <div
            ref={containerRef}
            className="relative w-full rounded-2xl overflow-hidden bg-slate-900 flex-shrink-0 cursor-pointer select-none"
            style={{ aspectRatio: "16/9" }}
            onMouseMove={handleMouseMove}
            onMouseLeave={() => isPlaying && setShowControls(false)}
            onClick={togglePlay}
        >
            <video
                ref={videoRef}
                src={src}
                className="w-full h-full object-cover"
                disablePictureInPicture
                disableRemotePlayback
                onTimeUpdate={() => setCurrentTime(videoRef.current?.currentTime ?? 0)}
                onLoadedMetadata={() => setDuration(videoRef.current?.duration ?? 0)}
                onPlay={() => { setIsPlaying(true); scheduleHide(); }}
                onPause={() => { setIsPlaying(false); setShowControls(true); if (hideTimeout.current) clearTimeout(hideTimeout.current); }}
                onEnded={() => { setIsPlaying(false); setShowControls(true); }}
            />

            {/* Centro: botão play grande quando pausado */}
            <div
                className={`absolute inset-0 flex items-center justify-center transition-opacity duration-200 ${!isPlaying ? "opacity-100" : "opacity-0 pointer-events-none"}`}
                onClick={(e) => { e.stopPropagation(); togglePlay(); }}
            >
                <div className="w-16 h-16 rounded-full bg-black/40 backdrop-blur-sm flex items-center justify-center border border-white/20 shadow-xl">
                    <Play className="w-7 h-7 text-white fill-white ml-1" />
                </div>
            </div>

            {/* Controls overlay */}
            <div
                className={`absolute inset-x-0 bottom-0 transition-opacity duration-300 ${showControls ? "opacity-100" : "opacity-0"}`}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Gradiente */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-transparent pointer-events-none rounded-b-2xl" />

                <div className="relative px-4 pb-4 pt-10">
                    {/* Barra de progresso */}
                    <div
                        ref={progressRef}
                        className="w-full h-1 bg-white/25 rounded-full mb-3 cursor-pointer group/bar hover:h-1.5 transition-all"
                        onClick={handleSeek}
                    >
                        <div
                            className="h-full bg-[#ed7424] rounded-full relative transition-all"
                            style={{ width: `${progress}%` }}
                        >
                            <div className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-1/2 w-3 h-3 bg-white rounded-full shadow-md opacity-0 group-hover/bar:opacity-100 transition-opacity" />
                        </div>
                    </div>

                    {/* Linha de controles */}
                    <div className="flex items-center gap-3">
                        {/* Play/Pause */}
                        <button
                            onClick={togglePlay}
                            className="text-white hover:text-[#ed7424] transition-colors p-1 rounded-lg hover:bg-white/10"
                        >
                            {isPlaying
                                ? <Pause className="w-5 h-5 fill-current" />
                                : <Play className="w-5 h-5 fill-current ml-0.5" />
                            }
                        </button>

                        {/* Tempo */}
                        <span className="text-white/75 text-xs font-mono tabular-nums">
                            {formatTime(currentTime)} / {formatTime(duration)}
                        </span>

                        <div className="flex-1" />

                        {/* Volume */}
                        <button
                            onClick={toggleMute}
                            className="text-white hover:text-[#ed7424] transition-colors p-1 rounded-lg hover:bg-white/10"
                        >
                            {isMuted
                                ? <VolumeX className="w-4 h-4" />
                                : <Volume2 className="w-4 h-4" />
                            }
                        </button>

                        {/* Fullscreen */}
                        <button
                            onClick={toggleFullscreen}
                            className="text-white hover:text-[#ed7424] transition-colors p-1 rounded-lg hover:bg-white/10"
                        >
                            {isFullscreen
                                ? <Minimize className="w-4 h-4" />
                                : <Maximize className="w-4 h-4" />
                            }
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}

export function EventContent({
    descricao,
    regulamento,
    localNome,
    endereco,
    cidade,
    estado,
    percursoVideoUrl,
    kitImagemUrl,
    descricaoKit,
    tamanhosDisponiveis,
    kits,
    categorias,
    coordenadas,
    observacoes,
    contatoEvento,
    localRetirada,
    dataRetiradaInicio,
    dataRetiradaFim,
    horarioRetirada,
    informacoesEntregaKit,
}: EventContentProps) {
    const [activeTab, setActiveTab] = useState<"info" | "categorias">("info");
    const [showRegulamento, setShowRegulamento] = useState(false);

    return (
        <div className="space-y-8">
            {/* Modal de Regulamento */}
            {showRegulamento && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
                    onClick={() => setShowRegulamento(false)}
                >
                    <div
                        className="relative bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[80vh] flex flex-col"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between p-6 border-b border-slate-100">
                            <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                                <ScrollText className="w-5 h-5 text-[#ed7424]" />
                                Regulamento Oficial
                            </h3>
                            <button
                                onClick={() => setShowRegulamento(false)}
                                className="p-2 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="overflow-y-auto p-6 md:p-8">
                            <div className="prose prose-slate max-w-none text-slate-600">
                                <p className="whitespace-pre-line">{regulamento}</p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Modern Segmented Control Tabs */}
            <div className="bg-slate-100/80 p-1.5 rounded-2xl flex w-full">
                {[
                    { id: "info", label: "Informações", icon: Info },
                    { id: "categorias", label: "Categorias", icon: Trophy },
                ].map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id as typeof activeTab)}
                            className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-2.5 sm:px-4 sm:py-3 md:px-6 rounded-xl text-xs sm:text-sm font-bold transition-all duration-300 whitespace-nowrap ${isActive
                                ? "bg-white text-slate-900 shadow-md shadow-slate-200"
                                : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"
                                }`}
                        >
                            <Icon className={`hidden sm:block w-4 h-4 ${isActive ? 'text-[#ed7424]' : 'text-slate-400'}`} />
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            <div className="min-h-[400px]">

                {/* === INFO TAB === */}
                {activeTab === "info" && (
                    <div className="space-y-8 animate-enter">
                        {/* Description Card */}
                        <section className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-100">
                            <h3 className="text-xl font-bold text-slate-900 mb-4 flex items-center gap-2">
                                Sobre o Evento
                                <span className="w-full h-px bg-slate-100 flex-1 ml-4" />
                            </h3>
                            <div className="prose prose-slate prose-lg max-w-none text-slate-600 leading-relaxed">
                                <p className="whitespace-pre-line">{descricao}</p>
                            </div>
                            {regulamento && (
                                <button
                                    onClick={() => setShowRegulamento(true)}
                                    className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white text-sm font-semibold rounded-xl shadow-sm hover:shadow-md hover:brightness-105 transition-all"
                                >
                                    <ScrollText className="w-4 h-4" />
                                    Ler Regulamento
                                </button>
                            )}
                        </section>

                        {/* Location Card */}
                        <section className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-100">
                            <h3 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-2">
                                Percurso e Localização
                                <span className="w-full h-px bg-slate-100 flex-1 ml-4" />
                            </h3>

                            <div className="flex flex-col md:flex-row gap-6">
                                {/* Vídeo do percurso ou placeholder */}
                                {percursoVideoUrl ? (
                                    <div className="w-full md:w-2/5 flex-shrink-0">
                                        <VideoPlayer src={percursoVideoUrl} />
                                    </div>
                                ) : (
                                    <div className="w-full md:w-2/5 flex-shrink-0 aspect-video bg-slate-100 rounded-2xl flex items-center justify-center border border-slate-200 overflow-hidden relative group">
                                        <MapPin className="w-10 h-10 text-slate-300 group-hover:scale-110 transition-transform duration-500" />
                                        <div className="absolute inset-0 bg-slate-900/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                                    </div>
                                )}

                                <div className="flex-1 flex flex-col justify-center">
                                    <h4 className="text-xl font-bold text-slate-900 mb-2">{localNome}</h4>
                                    <p className="text-slate-600 text-lg mb-1">{endereco}</p>
                                    <p className="text-slate-500 font-medium">{cidade} - {estado}</p>

                                    {coordenadas && (
                                        <a
                                            href={coordenadas.startsWith("http") ? coordenadas : `https://${coordenadas}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="mt-6 inline-flex self-start items-center gap-2 text-[#ed7424] font-semibold hover:underline decoration-2 underline-offset-4"
                                        >
                                            Ver no mapa <span className="text-lg">↗</span>
                                        </a>
                                    )}
                                </div>
                            </div>
                        </section>

                        {/* Kit Section */}
                        {(kitImagemUrl || descricaoKit || kits.length > 0) && (
                            <section className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-100">
                                <h3 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-2">
                                    Kit do Atleta
                                    <span className="w-full h-px bg-slate-100 flex-1 ml-4" />
                                </h3>

                                {kitImagemUrl && (
                                    <div className="rounded-2xl overflow-hidden bg-slate-50 border border-slate-100 mb-6 group">
                                        <Image
                                            src={kitImagemUrl}
                                            alt="Kit do evento"
                                            width={1200}
                                            height={800}
                                            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 75vw, 800px"
                                            className="w-full object-contain transition-transform duration-700 group-hover:scale-105"
                                        />
                                    </div>
                                )}

                                {descricaoKit && (
                                    <p className="text-slate-600 whitespace-pre-line mb-6">{descricaoKit}</p>
                                )}

                                {(localRetirada || dataRetiradaInicio || horarioRetirada || informacoesEntregaKit) && (
                                    <div className="mt-2 rounded-2xl bg-orange-50 border border-orange-100 p-5 space-y-3">
                                        <p className="text-sm font-bold text-orange-800 uppercase tracking-wide">Retirada do Kit</p>
                                        {localRetirada && (
                                            <div className="flex items-start gap-2 text-sm text-slate-700">
                                                <MapPin className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
                                                <span>{localRetirada}</span>
                                            </div>
                                        )}
                                        {(dataRetiradaInicio || dataRetiradaFim) && (
                                            <div className="flex items-start gap-2 text-sm text-slate-700">
                                                <Info className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
                                                <span>
                                                    {dataRetiradaInicio && new Date(dataRetiradaInicio).toLocaleDateString("pt-BR", { timeZone: "UTC", day: "2-digit", month: "long", year: "numeric" })}
                                                    {dataRetiradaInicio && dataRetiradaFim && " até "}
                                                    {dataRetiradaFim && new Date(dataRetiradaFim).toLocaleDateString("pt-BR", { timeZone: "UTC", day: "2-digit", month: "long", year: "numeric" })}
                                                </span>
                                            </div>
                                        )}
                                        {horarioRetirada && (
                                            <div className="flex items-start gap-2 text-sm text-slate-700">
                                                <Info className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
                                                <span>{horarioRetirada}</span>
                                            </div>
                                        )}
                                        {informacoesEntregaKit && (
                                            <div className="flex items-start gap-2 text-sm text-slate-700">
                                                <Info className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
                                                <span className="whitespace-pre-line">{informacoesEntregaKit}</span>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </section>
                        )}

                        {/* Observações */}
                        {observacoes && (
                            <div className="bg-amber-50 rounded-2xl p-6 border border-amber-100 flex gap-4">
                                <div className="shrink-0">
                                    <AlertCircle className="w-6 h-6 text-amber-500" />
                                </div>
                                <div>
                                    <h4 className="font-bold text-amber-800 mb-2">Observações Importantes</h4>
                                    <p className="text-amber-700/80 text-sm whitespace-pre-line">{observacoes}</p>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* === CATEGORIAS TAB === */}
                {activeTab === "categorias" && (
                    <div className="space-y-4 animate-enter">
                        {categorias.length === 0 ? (
                            <div className="text-center py-12 bg-slate-50 rounded-3xl border border-slate-100 border-dashed">
                                <Trophy className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                                <h3 className="text-lg font-semibold text-slate-900">Nenhuma categoria encontrada</h3>
                                <p className="text-slate-500">As categorias deste evento ainda não foram cadastradas.</p>
                            </div>
                        ) : (
                            categorias.map((cat) => {
                                const vagasRestantes = cat.vagasTotal ? cat.vagasTotal - cat.vagasOcupadas : null;
                                const esgotada = cat.vagasTotal ? cat.vagasOcupadas >= cat.vagasTotal : false;

                                const formatText = (text: string | null) => {
                                    if (!text) return "";
                                    return text.replace(/KM/g, 'Km').replace(/PCD/g, 'Pcd').replace(/PDC/g, 'Pcd');
                                };

                                return (
                                    <div
                                        key={cat.id}
                                        className={`group relative bg-white rounded-3xl p-5 sm:p-7 border transition-all duration-300 hover:shadow-lg hover:shadow-slate-200/50 ${esgotada
                                            ? 'border-slate-200 bg-slate-50 opacity-80 cursor-not-allowed'
                                            : 'border-slate-100 hover:border-[#ed7424]/30 hover:-translate-y-1 cursor-pointer'
                                            }`}
                                    >
                                        <div className="flex flex-col md:flex-row md:items-center gap-4 justify-between">
                                            <div className="flex-1 min-w-0">
                                                <div className="flex flex-wrap items-center gap-3 mb-3">
                                                    <span className={`px-3 py-1.5 rounded-[12px] text-[11px] font-black tracking-widest shadow-sm border ${esgotada
                                                        ? 'bg-slate-200 text-slate-500 border-slate-300 shadow-none'
                                                        : 'bg-gradient-to-br from-[#ed7424]/10 to-[#ed7424]/5 text-[#ed7424] border-[#ed7424]/10 uppercase'
                                                        }`}>
                                                        {formatText(cat.distancia)}
                                                    </span>
                                                    <h3 className={`text-xl font-extrabold truncate ${esgotada
                                                        ? 'text-slate-500'
                                                        : 'text-slate-900 group-hover:text-[#ed7424] transition-colors duration-300'
                                                        }`}>
                                                        {formatText(cat.nome)}
                                                    </h3>
                                                </div>

                                                {cat.descricao && (
                                                    <p className="text-slate-500 text-sm mb-4 line-clamp-2 leading-relaxed max-w-2xl">
                                                        {formatText(cat.descricao)}
                                                    </p>
                                                )}

                                                <div className="flex flex-wrap items-center gap-2.5 mt-2 text-xs font-bold text-slate-500">
                                                    {cat.genero && cat.genero !== "MISTO" && (
                                                        <span className="flex items-center gap-1.5 bg-slate-100/80 px-3 py-2 rounded-xl border border-slate-200/50 tracking-wide text-slate-600">
                                                            <Users className="w-3.5 h-3.5 text-slate-400" />
                                                            {cat.genero}
                                                        </span>
                                                    )}
                                                    {(cat.idadeMinima || cat.idadeMaxima) && (
                                                        <span className="flex items-center gap-1.5 bg-slate-100/80 px-3 py-2 rounded-xl border border-slate-200/50 tracking-wide text-slate-600">
                                                            <Trophy className="w-3.5 h-3.5 text-slate-400" />
                                                            {cat.idadeMinima ? `Min: ${cat.idadeMinima}a` : ''}
                                                            {cat.idadeMinima && cat.idadeMaxima ? ' • ' : ''}
                                                            {cat.idadeMaxima ? `Máx: ${cat.idadeMaxima}a` : ''}
                                                        </span>
                                                    )}
                                                    {!esgotada && vagasRestantes !== null && vagasRestantes <= 10 && (
                                                        <span className="flex items-center gap-1.5 bg-orange-50 text-orange-600 px-3 py-2 rounded-xl border border-orange-100/50 tracking-wide">
                                                            Restam apenas {vagasRestantes} vagas!
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            {esgotada && (
                                                <div className="md:text-right pt-5 md:pt-0 border-t md:border-t-0 border-slate-100 mt-5 md:mt-0 flex-shrink-0">
                                                    <span className="inline-flex items-center px-5 py-2.5 bg-slate-100 text-slate-500 font-bold rounded-xl text-sm border border-slate-200/50 uppercase tracking-wider">
                                                        Esgotado
                                                    </span>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                )}

            </div>
        </div>
    );
}
