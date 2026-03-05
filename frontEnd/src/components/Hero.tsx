"use client";

import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, Search, Calendar, X, Trophy, Users, MapPin, Target } from "lucide-react";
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

// ─── Search bar "Airbnb Style" ───────────────────────────────────────────────
function SearchBar({ onSubmit, searchTerm, setSearchTerm, dataInicio, setDataInicio, dataFim, setDataFim, onClear, hideExplore }: {
  onSubmit: (e: React.FormEvent) => void;
  searchTerm: string; setSearchTerm: (v: string) => void;
  dataInicio: string; setDataInicio: (v: string) => void;
  dataFim: string; setDataFim: (v: string) => void;
  onClear: () => void;
  hideExplore?: boolean;
}) {
  return (
    <div className="w-full flex justify-center -mt-8 relative z-30 px-4">
      <div className="w-full max-w-5xl">
        <form onSubmit={onSubmit} className="flex flex-col md:flex-row bg-white rounded-2xl md:rounded-[32px] shadow-[0_8px_30px_rgb(0,0,0,0.08)] border border-slate-200 p-2 md:p-3 overflow-hidden gap-2 md:gap-0">

          {/* Busca por Nome */}
          <div className="relative flex flex-col justify-center flex-1 px-4 md:px-6 py-2 hover:bg-slate-50 rounded-xl md:rounded-l-3xl transition-colors cursor-text group">
            <label className="text-[10px] font-bold text-slate-800 uppercase tracking-wider mb-0.5">Qual evento?</label>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Ex: Meia Maratona, Trail..."
              className="w-full bg-transparent text-sm text-slate-600 placeholder:text-slate-400 focus:outline-none placeholder:font-normal font-medium"
            />
          </div>

          <div className="hidden md:block w-px bg-slate-200 self-stretch my-2" />

          {/* Data Início */}
          <div className="relative flex flex-col justify-center w-full md:w-44 px-4 md:px-6 py-2 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer group">
            <label className="text-[10px] font-bold text-slate-800 uppercase tracking-wider mb-0.5">A partir de</label>
            <input
              type="date"
              value={dataInicio}
              onChange={(e) => setDataInicio(e.target.value)}
              className="w-full bg-transparent text-sm text-slate-600 focus:outline-none cursor-pointer [color-scheme:light] font-medium"
            />
          </div>

          <div className="hidden md:block w-px bg-slate-200 self-stretch my-2" />

          {/* Data Fim */}
          <div className="relative flex flex-col justify-center w-full md:w-44 px-4 md:px-6 py-2 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer group">
            <label className="text-[10px] font-bold text-slate-800 uppercase tracking-wider mb-0.5">Até</label>
            <input
              type="date"
              value={dataFim}
              onChange={(e) => setDataFim(e.target.value)}
              className="w-full bg-transparent text-sm text-slate-600 focus:outline-none cursor-pointer [color-scheme:light] font-medium"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 mt-2 md:mt-0 md:ml-2">
            {(searchTerm || dataInicio || dataFim) && (
              <button
                type="button"
                onClick={onClear}
                className="flex items-center justify-center p-3 md:p-4 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors"
                title="Limpar filtros"
              >
                <X className="w-5 h-5" />
              </button>
            )}

            <button
              type="submit"
              className="flex-1 md:flex-none flex items-center justify-center gap-2 h-12 md:h-14 md:w-14 rounded-xl md:rounded-2xl bg-[#ed7424] text-white hover:bg-[#de5a1a] transition-colors shadow-md shadow-orange-500/20"
            >
              <Search className="w-5 h-5" strokeWidth={2.5} />
              <span className="md:hidden font-bold">Buscar</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Mini Cards (Resumo) ─────────────────────────────────────────────────────
function MiniStats() {
  const stats = [
    { icon: Trophy, label: "Corridas de Rua", value: "50+ Eventos", color: "text-[#ed7424]", bg: "bg-orange-50" },
    { icon: Users, label: "Atletas Ativos", value: "+10.000", color: "text-blue-600", bg: "bg-blue-50" },
    { icon: MapPin, label: "Estados", value: "Presente em 4 UF", color: "text-emerald-600", bg: "bg-emerald-50" },
    { icon: Target, label: "Inscrição Rápida", value: "100% Seguro", color: "text-purple-600", bg: "bg-purple-50" },
  ];

  return (
    <div className="w-full max-w-5xl mx-auto px-4 mt-8 hidden sm:grid grid-cols-2 md:grid-cols-4 gap-4">
      {stats.map((stat, i) => {
        const Icon = stat.icon;
        return (
          <div key={i} className="flex items-center gap-3 p-3 rounded-2xl bg-white border border-slate-100 shadow-sm hover:shadow-md transition-shadow">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${stat.bg} ${stat.color}`}>
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">{stat.label}</p>
              <p className="text-sm font-bold text-slate-800">{stat.value}</p>
            </div>
          </div>
        );
      })}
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
    return <div className="h-[400px] bg-slate-50" />;
  }

  // ── NO featured events → original fallback ─────────────────────────────────
  if (eventosDestaque.length === 0) {
    return (
      <section className="relative flex flex-col bg-slate-50 pt-28 pb-12">
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 w-full">
          <div className="flex flex-col items-center justify-center text-center max-w-4xl mx-auto py-20">
            <span className="text-sm font-bold text-[#ed7424] tracking-wider uppercase mb-4 bg-orange-100/50 px-4 py-1.5 rounded-full">
              ContaPassos
            </span>
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-black text-slate-900 leading-tight tracking-tight mb-6">
              Sua Próxima <span className="text-[#ed7424]">Linha de Chegada</span>
            </h1>
            <p className="text-lg md:text-xl text-slate-500 leading-relaxed max-w-2xl mx-auto mb-10">
              A plataforma definitiva para atletas em Brasília. Encontre, inscreva-se e supere seus limites nos melhores eventos de corrida de rua.
            </p>
          </div>
        </div>

        <SearchBar {...searchBarProps} />
        <MiniStats />
      </section>
    );
  }

  // ── HAS featured events → premium banner hero ──────────────────────────────
  return (
    <section className="flex flex-col bg-slate-50 pt-[104px] pb-12">
      {/* Container do Banner Emoldurado */}
      <div className="w-full max-w-[1400px] mx-auto px-4 md:px-6">
        <div className="relative bg-white rounded-3xl shadow-sm border border-slate-200 overflow-hidden group">

          <div className="relative h-[300px] md:h-[500px]">
            {eventosDestaque.map((evento, i) => (
              <div key={evento.id} className={`absolute inset-0 transition-opacity duration-1000 ${i === currentIndex ? "opacity-100 z-10" : "opacity-0 z-0"}`}>

                {/* Imagem de Fundo (Blur) para preencher buracos se a imagem principal for menor */}
                <img
                  src={evento.bannerImagemUrl}
                  alt="Background"
                  className="absolute inset-0 w-full h-full object-cover blur-2xl opacity-40 scale-110"
                />

                {/* Mobile: card image (1080x1080, object-cover) */}
                <img
                  src={evento.cardImagemUrl || evento.bannerImagemUrl}
                  alt={evento.titulo}
                  className="block md:hidden relative w-full h-full object-cover"
                />

                {/* Desktop: banner image (object-contain or cover based on original design, keeping original intent) */}
                <img
                  src={evento.bannerImagemUrl}
                  alt={evento.titulo}
                  className="hidden md:block relative w-full h-full object-contain"
                />

                {/* Overlay sutil na base para dar peso e legibilidade se houver navegação */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />
              </div>
            ))}

            {/* Clickable Overlay */}
            <div
              className="absolute inset-0 z-20 cursor-pointer"
              onClick={() => eventoAtual && router.push(`/eventos/${eventoAtual.slug}`)}
            />

            {/* Setas de navegação (Apenas visíveis no hover em desktop) */}
            {eventosDestaque.length >= 2 && (
              <>
                <button
                  onClick={(e) => { e.stopPropagation(); setCurrentIndex((p) => (p - 1 + eventosDestaque.length) % eventosDestaque.length); }}
                  className="absolute left-4 top-1/2 -translate-y-1/2 z-30 w-12 h-12 rounded-full bg-white/90 backdrop-blur border border-slate-200 shadow-lg flex items-center justify-center text-slate-800 hover:bg-white hover:scale-110 transition-all opacity-0 md:group-hover:opacity-100"
                  aria-label="Banner anterior"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); setCurrentIndex((p) => (p + 1) % eventosDestaque.length); }}
                  className="absolute right-4 top-1/2 -translate-y-1/2 z-30 w-12 h-12 rounded-full bg-white/90 backdrop-blur border border-slate-200 shadow-lg flex items-center justify-center text-slate-800 hover:bg-white hover:scale-110 transition-all opacity-0 md:group-hover:opacity-100"
                  aria-label="Próximo banner"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              </>
            )}

            {/* Indicadores (Dots) flutuantes na base do banner */}
            {eventosDestaque.length >= 2 && (
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3 py-2 bg-black/30 backdrop-blur-md rounded-full">
                {eventosDestaque.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setCurrentIndex(i)}
                    className={`h-2 rounded-full transition-all duration-300 ${i === currentIndex ? "w-6 bg-white" : "w-2 bg-white/50 hover:bg-white/80"
                      }`}
                    aria-label={`Banner ${i + 1}`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Search bar ancorada (sobe ligeiramente sobre a base do hero graças ao -mt-8 interno) */}
      <SearchBar {...searchBarProps} hideExplore />

      {/* Stats Resumo */}
      <MiniStats />
    </section>
  );
}
