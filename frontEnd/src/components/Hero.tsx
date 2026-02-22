"use client";

import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, Search, Calendar, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { API_BASE } from "@/lib/api";

interface EventoDestaque {
  id: string;
  titulo: string;
  slug: string;
  bannerImagemUrl: string;
  cardImagemUrl?: string | null;
  dataEvento: string;
  cidade: string;
  estado: string;
}

// ─── Search bar shared between both hero modes ───────────────────────────────
function SearchBar({ onSubmit, searchTerm, setSearchTerm, dataInicio, setDataInicio, dataFim, setDataFim, dark, onClear, hideExplore }: {
  onSubmit: (e: React.FormEvent) => void;
  searchTerm: string; setSearchTerm: (v: string) => void;
  dataInicio: string; setDataInicio: (v: string) => void;
  dataFim: string; setDataFim: (v: string) => void;
  dark?: boolean;
  onClear: () => void;
  hideExplore?: boolean;
}) {
  return (
    <div className={`w-full flex justify-center px-4 py-5 ${dark ? "" : "bg-gray-50"}`}>
      <div className="w-full max-w-5xl">
        <form onSubmit={onSubmit} className="flex flex-col md:flex-row md:h-[80px] rounded-2xl border border-slate-200 shadow-sm bg-white focus-within:outline-none focus-within:ring-0 p-2 gap-1 md:gap-0">
          <div className="relative flex h-14 w-full items-center md:h-full md:flex-1 rounded-xl hover:bg-slate-50 transition-colors">
            <div className="absolute left-4 pointer-events-none">
              <Search className="h-5 w-5 text-orange-500" />
            </div>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar evento..."
              className="h-full w-full bg-transparent pl-12 pr-4 text-gray-900 placeholder:text-gray-400 focus:outline-none text-sm"
            />
          </div>
          <div className="hidden md:block w-px bg-slate-200 self-stretch my-3" />
          <div className="relative flex h-14 w-full items-center border border-slate-100 md:border-0 rounded-xl hover:bg-slate-50 transition-colors md:h-full md:w-48 md:rounded-xl">
            <div className="absolute left-4 pointer-events-none">
              <Calendar className="h-4 w-4 text-orange-500" />
            </div>
            <input
              type="date"
              value={dataInicio}
              onChange={(e) => setDataInicio(e.target.value)}
              className="h-full w-full bg-transparent pl-10 pr-3 text-gray-900 text-sm focus:outline-none cursor-pointer [color-scheme:light]"
              title="Data início"
            />
          </div>
          <div className="hidden md:block w-px bg-slate-200 self-stretch my-3" />
          <div className="relative flex h-14 w-full items-center border border-slate-100 md:border-0 rounded-xl hover:bg-slate-50 transition-colors md:h-full md:w-48 md:rounded-xl">
            <div className="absolute left-4 pointer-events-none">
              <Calendar className="h-4 w-4 text-orange-500" />
            </div>
            <input
              type="date"
              value={dataFim}
              onChange={(e) => setDataFim(e.target.value)}
              className="h-full w-full bg-transparent pl-10 pr-3 text-gray-900 text-sm focus:outline-none cursor-pointer [color-scheme:light]"
              title="Data fim"
            />
          </div>
          <div className="flex items-stretch gap-2 md:pl-1">
            <button
              type="button"
              onClick={onClear}
              className="flex items-center justify-center gap-2 h-12 md:h-auto rounded-xl border border-slate-200 bg-white px-5 font-bold text-slate-700 text-sm transition-all hover:border-orange-400 hover:text-orange-500 active:scale-95"
            >
              <span>Limpar</span>
              <X className="h-4 w-4" />
            </button>
            <button
              type="submit"
              className="flex-1 md:flex-none flex items-center justify-center gap-2 h-12 md:h-auto rounded-xl bg-orange-500 px-6 font-bold text-white text-sm transition-all hover:bg-orange-600 active:scale-95"
            >
              <span>Buscar</span>
              <Search className="h-4 w-4" />
            </button>
            {!hideExplore && (
              <Link
                href="#events"
                className="flex-1 md:flex-none flex items-center justify-center gap-2 h-12 md:h-auto rounded-xl bg-orange-500 px-6 font-bold text-white text-sm transition-all hover:bg-orange-600 active:scale-95"
              >
                <span>Explorar</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Main component ──────────────────────────────────────────────────────────
export default function Hero() {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState("");
  const [dataInicio, setDataInicio] = useState("");
  const [dataFim, setDataFim] = useState("");
  const [eventosDestaque, setEventosDestaque] = useState<EventoDestaque[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [fetchDone, setFetchDone] = useState(false);

  useEffect(() => {
    fetch(`${API_BASE}/eventos`)
      .then((r) => r.json())
      .then((data) => {
        const destaques = (data.eventos ?? []).filter(
          (e: any) => e.destaque && e.bannerImagemUrl
        );
        setEventosDestaque(destaques);
      })
      .catch(() => { })
      .finally(() => setFetchDone(true));
  }, []);

  useEffect(() => {
    if (eventosDestaque.length < 2) return;
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % eventosDestaque.length);
    }, 8000);
    return () => clearInterval(interval);
  }, [eventosDestaque.length]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchTerm.trim()) params.set("busca", searchTerm.trim());
    if (dataInicio) params.set("dataInicio", dataInicio);
    if (dataFim) params.set("dataFim", dataFim);
    const query = params.toString();
    router.push(`/${query ? `?${query}` : ""}#events`);
  }

  function handleClear() {
    setSearchTerm("");
    setDataInicio("");
    setDataFim("");
  }

  const searchBarProps = { onSubmit: handleSubmit, onClear: handleClear, searchTerm, setSearchTerm, dataInicio, setDataInicio, dataFim, setDataFim, hideExplore: true };
  const eventoAtual = eventosDestaque[currentIndex] ?? null;

  // ── While fetch is pending, render nothing to avoid layout flash ──
  if (!fetchDone) {
    return <div className="pt-20" />;
  }

  // ── NO featured events → original full-screen video hero ─────────────────
  if (eventosDestaque.length === 0) {
    return (
      <section className="relative h-screen min-h-[700px] flex flex-col overflow-hidden">
        {/* Background Video */}
        <div className="absolute inset-0 z-0">
          <video
            autoPlay loop muted playsInline
            className="w-full h-full object-cover"
            poster="https://images.unsplash.com/photo-1571008887538-b36bb32f4571?q=80&w=2070&auto=format&fit=crop"
          >
            <source src="https://videos.pexels.com/video-files/7579422/7579422-hd_1920_1080_25fps.mp4" type="video/mp4" />
          </video>
          <div className="absolute inset-0 bg-navy-dark/70" />
        </div>

        {/* Header spacer */}
        <div className="h-20 flex-shrink-0" />

        {/* Centered content */}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 w-full">
          <div className="flex flex-col items-center justify-center text-center max-w-4xl mx-auto">
            {/* Badge */}
            <Link
              href="#events"
              className="group inline-flex items-center gap-2 mb-6 px-4 py-2 rounded-full border border-orange-500/60 animate-enter"
              style={{ "--delay": "100ms" } as React.CSSProperties}
            >
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-orange-500" />
              </span>
              <span className="text-sm font-medium text-orange-400">
                Novos eventos de corrida em Brasília
              </span>
              <ChevronRight className="w-4 h-4 text-orange-400" />
            </Link>

            {/* Headline */}
            <h1
              className="text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-black leading-tight tracking-tighter mb-6 animate-enter"
              style={{ "--delay": "200ms" } as React.CSSProperties}
            >
              <span className="block text-white">Sua Próxima</span>
              <span className="text-gradient">Linha de Chegada</span>
            </h1>

            {/* Subtitle */}
            <p
              className="text-lg md:text-xl text-white/80 leading-relaxed max-w-2xl mx-auto mb-10 animate-enter"
              style={{ "--delay": "300ms" } as React.CSSProperties}
            >
              A plataforma definitiva para atletas em Brasília. Encontre, inscreva-se e supere seus limites nos melhores eventos de corrida de rua.
            </p>

            {/* CTA */}
            <div
              className="animate-enter"
              style={{ "--delay": "400ms" } as React.CSSProperties}
            >
              <Link
                href="#events"
                className="group inline-flex items-center gap-2.5 px-8 h-14 rounded-lg bg-orange-500 text-white font-semibold text-base shadow-lg shadow-orange-500/30 hover:bg-orange-600 hover:-translate-y-0.5 hover:shadow-xl transition-all duration-200"
              >
                <span>Explorar Eventos</span>
                <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* Search bar at bottom */}
        <div
          className="relative z-20 flex-shrink-0 animate-enter"
          style={{ "--delay": "500ms" } as React.CSSProperties}
        >
          <SearchBar {...searchBarProps} dark />
        </div>

        {/* Bottom fade */}
        <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-b from-transparent to-gray-50 z-10 pointer-events-none" />
      </section>
    );
  }

  // ── HAS featured events → banner carousel hero ────────────────────────────
  return (
    <section className="flex flex-col bg-gray-50">

      {/* Spacer to push content below fixed header */}
      <div className="h-20 flex-shrink-0" />

      {/* Banner area */}
      <div className="relative bg-gray-50 h-[365px] md:h-[590px] overflow-hidden rounded-b-2xl">
        {eventosDestaque.map((evento, i) => (
          <div key={evento.id} className={`absolute inset-0 transition-opacity duration-1000 ${i === currentIndex ? "opacity-100" : "opacity-0"}`}>
            {/* Mobile: card image (1080x1080, object-cover) */}
            <img
              src={evento.cardImagemUrl || evento.bannerImagemUrl}
              alt={evento.titulo}
              className="block md:hidden w-full h-full object-cover"
            />
            {/* Desktop: banner image (object-contain) */}
            <img
              src={evento.bannerImagemUrl}
              alt={evento.titulo}
              className="hidden md:block w-full h-full object-contain"
            />
          </div>
        ))}

        {/* Clickable overlay */}
        <div
          className="absolute inset-0 z-10 cursor-pointer"
          onClick={() => eventoAtual && router.push(`/eventos/${eventoAtual.slug}`)}
        />

        {/* Bottom fade to white */}
        <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-b from-transparent to-gray-50 z-10 pointer-events-none" />

        {/* Arrows */}
        {eventosDestaque.length >= 2 && (
          <>
            <button
              onClick={(e) => { e.stopPropagation(); setCurrentIndex((p) => (p - 1 + eventosDestaque.length) % eventosDestaque.length); }}
              className="absolute left-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/40 backdrop-blur-sm border border-white/20 flex items-center justify-center hover:bg-black/60 transition-all"
              aria-label="Banner anterior"
            >
              <ChevronLeft className="w-5 h-5 text-white" />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); setCurrentIndex((p) => (p + 1) % eventosDestaque.length); }}
              className="absolute right-3 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-black/40 backdrop-blur-sm border border-white/20 flex items-center justify-center hover:bg-black/60 transition-all"
              aria-label="Próximo banner"
            >
              <ChevronRight className="w-5 h-5 text-white" />
            </button>
          </>
        )}
      </div>

      {/* Dots */}
      {eventosDestaque.length >= 2 && (
        <div className="flex justify-center gap-2 py-3 bg-gray-50">
          {eventosDestaque.map((_, i) => (
            <button
              key={i}
              onClick={() => setCurrentIndex(i)}
              className={`h-2 rounded-full transition-all duration-300 ${i === currentIndex ? "w-6 bg-orange-500" : "w-2 bg-slate-300 hover:bg-slate-400"
                }`}
              aria-label={`Banner ${i + 1}`}
            />
          ))}
        </div>
      )}

      {/* Search bar */}
      <SearchBar {...searchBarProps} hideExplore />
    </section>
  );
}
