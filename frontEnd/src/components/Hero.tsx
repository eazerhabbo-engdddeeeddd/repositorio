"use client";

import Image from "next/image";
import { memo, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";

export interface EventoDestaque {
  id: string;
  titulo: string;
  slug: string;
  bannerImagemUrl: string;
  cardImagemUrl?: string | null;
  dataEvento: string;
  cidade: string;
  estado: string;
}

// SearchBar owns its own state — parent never re-renders on keystrokes
const SearchBar = memo(function SearchBar({
  onSearch,
  className = "mt-6",
}: {
  onSearch: (busca: string, dataInicio: string, dataFim: string) => void;
  className?: string;
}) {
  const [searchTerm, setSearchTerm] = useState("");
  const [dataInicio, setDataInicio] = useState("");
  const [dataFim, setDataFim] = useState("");

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    onSearch(searchTerm.trim(), dataInicio, dataFim);
  }

  function handleClear() {
    setSearchTerm("");
    setDataInicio("");
    setDataFim("");
  }

  const hasFilters = searchTerm || dataInicio || dataFim;

  return (
    <div className={`w-full flex justify-center relative z-30 px-4 ${className}`}>
      <div className="w-full max-w-5xl">
        <form
          onSubmit={handleSubmit}
          className="flex flex-col md:flex-row bg-white rounded-2xl md:rounded-[32px] shadow-[0_8px_30px_rgb(0,0,0,0.08)] border border-slate-200 p-1.5 md:p-3 overflow-hidden gap-1 md:gap-0"
        >
          {/* Busca por Nome */}
          <div className="relative flex flex-col justify-center flex-1 px-3 md:px-6 py-1.5 md:py-2 hover:bg-slate-50 rounded-xl md:rounded-l-3xl transition-colors cursor-text">
            <label className="text-[10px] font-bold text-[#041235] uppercase tracking-wider mb-0.5">Qual evento?</label>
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
          <div className="relative flex flex-col justify-center w-full md:w-36 px-3 md:px-5 py-1.5 md:py-2 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer">
            <label className="text-[10px] font-bold text-[#041235] uppercase tracking-wider mb-0.5">A partir de</label>
            <div className="relative">
              {!dataInicio && (
                <span className="absolute inset-0 text-sm text-slate-400 font-medium pointer-events-none flex items-center">
                  dd/mm/aaaa
                </span>
              )}
              <input
                type="date"
                value={dataInicio}
                onChange={(e) => setDataInicio(e.target.value)}
                className={`w-full bg-transparent text-sm focus:outline-none cursor-pointer [color-scheme:light] font-medium ${dataInicio ? "text-slate-600" : "text-transparent"}`}
              />
            </div>
          </div>

          <div className="hidden md:block w-px bg-slate-200 self-stretch my-2" />

          {/* Data Fim */}
          <div className="relative flex flex-col justify-center w-full md:w-36 px-3 md:px-5 py-1.5 md:py-2 hover:bg-slate-50 rounded-xl transition-colors cursor-pointer">
            <label className="text-[10px] font-bold text-[#041235] uppercase tracking-wider mb-0.5">Até</label>
            <div className="relative">
              {!dataFim && (
                <span className="absolute inset-0 text-sm text-slate-400 font-medium pointer-events-none flex items-center">
                  dd/mm/aaaa
                </span>
              )}
              <input
                type="date"
                value={dataFim}
                onChange={(e) => setDataFim(e.target.value)}
                className={`w-full bg-transparent text-sm focus:outline-none cursor-pointer [color-scheme:light] font-medium ${dataFim ? "text-slate-600" : "text-transparent"}`}
              />
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 mt-2 md:mt-0 md:ml-2">
            {hasFilters && (
              <button
                type="button"
                onClick={handleClear}
                className="flex items-center justify-center p-3 md:p-4 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors"
                title="Limpar filtros"
              >
                <X className="w-5 h-5" />
              </button>
            )}

            <button
              type="submit"
              className="flex-1 md:flex-none flex items-center justify-center gap-2 h-11 md:h-14 md:w-16 rounded-xl md:rounded-[20px] bg-[#0A1F4D] text-white hover:bg-[#15347A] transition-colors shadow-md shadow-[#0A1F4D]/20"
            >
              <Search className="w-5 h-5" strokeWidth={2.5} />
              <span className="md:hidden font-bold">Buscar</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
});

// ─── Main component ──────────────────────────────────────────────────────────
export default function Hero({ destaques }: { destaques: EventoDestaque[] }) {
  const router = useRouter();
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (destaques.length < 2) return;
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % destaques.length);
    }, 8000);
    return () => clearInterval(interval);
  }, [destaques.length]);

  const handleSearch = useCallback(
    (busca: string, dataInicio: string, dataFim: string) => {
      const params = new URLSearchParams();
      if (busca) params.set("busca", busca);
      if (dataInicio) params.set("dataInicio", dataInicio);
      if (dataFim) params.set("dataFim", dataFim);
      const query = params.toString();
      router.push(`/${query ? `?${query}` : ""}#events`);
    },
    [router]
  );

  const eventoAtual = destaques[currentIndex] ?? null;

  // ── NO featured events → fallback ─────────────────────────────────────────
  if (destaques.length === 0) {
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
        <SearchBar onSearch={handleSearch} />
      </section>
    );
  }

  // Only render active slide + adjacent neighbours — avoids decoding all images at once
  const prevIndex = (currentIndex - 1 + destaques.length) % destaques.length;
  const nextIndex = (currentIndex + 1) % destaques.length;
  const visibleIndices = new Set([prevIndex, currentIndex, nextIndex]);

  // ── HAS featured events → premium banner hero ──────────────────────────────
  return (
    <section className="relative z-10 flex flex-col pt-[76px] md:pt-[88px] pb-4 md:pb-12">
      <div className="w-full">
        <div className="relative bg-[#041235] overflow-hidden group">

          {/* ── Mobile: full banner, natural aspect ratio, no crop ── */}
          <div className="relative w-full block md:hidden">
            {destaques.map((evento, i) => {
              if (!visibleIndices.has(i)) return null;
              return (
                <div
                  key={evento.id}
                  className={`absolute inset-0 transition-opacity duration-1000 ${
                    i === currentIndex ? "opacity-100 z-10" : "opacity-0 z-0"
                  }`}
                >
                  <Image
                    src={evento.bannerImagemUrl}
                    alt={evento.titulo}
                    fill
                    sizes="100vw"
                    className="object-contain"
                    priority={i === 0}
                  />
                </div>
              );
            })}
            {/* Spacer to give the container natural banner proportions (roughly 1200×420 = ~2.86:1) */}
            <div className="w-full aspect-[1200/420]" />

            {/* Clickable overlay */}
            <div
              className="absolute inset-0 z-20 cursor-pointer"
              onClick={() => eventoAtual && router.push(`/eventos/${eventoAtual.slug}`)}
            />

            {/* Dots indicator mobile */}
            {destaques.length >= 2 && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3 py-1.5 bg-black/30 backdrop-blur-md rounded-full">
                {destaques.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setCurrentIndex(i)}
                    className={`h-1.5 rounded-full transition-all duration-300 ${
                      i === currentIndex ? "w-5 bg-white" : "w-1.5 bg-white/50 hover:bg-white/80"
                    }`}
                    aria-label={`Banner ${i + 1}`}
                  />
                ))}
              </div>
            )}
          </div>

          {/* ── Desktop: fixed tall container ── */}
          <div className="relative w-full h-[550px] lg:h-[650px] hidden md:block">
            {destaques.map((evento, i) => {
              if (!visibleIndices.has(i)) return null;
              return (
                <div
                  key={evento.id}
                  className={`absolute inset-0 transition-opacity duration-1000 ${
                    i === currentIndex ? "opacity-100 z-10" : "opacity-0 z-0"
                  }`}
                >
                  <Image
                    src={evento.bannerImagemUrl}
                    alt={evento.titulo}
                    fill
                    sizes="100vw"
                    className="object-cover"
                    priority={i === 0}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500 pointer-events-none" />
                </div>
              );
            })}

            {/* Clickable overlay */}
            <div
              className="absolute inset-0 z-20 cursor-pointer"
              onClick={() => eventoAtual && router.push(`/eventos/${eventoAtual.slug}`)}
            />

            {/* Navigation arrows */}
            {destaques.length >= 2 && (
              <>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setCurrentIndex((p) => (p - 1 + destaques.length) % destaques.length);
                  }}
                  className="absolute left-4 top-1/2 -translate-y-1/2 z-30 w-12 h-12 rounded-full bg-white/90 backdrop-blur border border-slate-200 shadow-lg flex items-center justify-center text-slate-800 hover:bg-white hover:scale-110 transition-all opacity-0 group-hover:opacity-100"
                  aria-label="Banner anterior"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setCurrentIndex((p) => (p + 1) % destaques.length);
                  }}
                  className="absolute right-4 top-1/2 -translate-y-1/2 z-30 w-12 h-12 rounded-full bg-white/90 backdrop-blur border border-slate-200 shadow-lg flex items-center justify-center text-slate-800 hover:bg-white hover:scale-110 transition-all opacity-0 group-hover:opacity-100"
                  aria-label="Próximo banner"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              </>
            )}

            {/* Dots indicator desktop */}
            {destaques.length >= 2 && (
              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3 py-2 bg-black/30 backdrop-blur-md rounded-full">
                {destaques.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setCurrentIndex(i)}
                    className={`h-2 rounded-full transition-all duration-300 ${
                      i === currentIndex ? "w-6 bg-white" : "w-2 bg-white/50 hover:bg-white/80"
                    }`}
                    aria-label={`Banner ${i + 1}`}
                  />
                ))}
              </div>
            )}
          </div>

        </div>
      </div>

      <SearchBar onSearch={handleSearch} className="mt-8 md:mt-12" />
    </section>
  );
}
