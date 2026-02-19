"use client";

import Link from "next/link";
import { ArrowRight, ChevronRight, Search, Calendar } from "lucide-react";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function Hero() {
  const router = useRouter();
  const [searchTerm, setSearchTerm] = useState("");
  const [dataInicio, setDataInicio] = useState("");
  const [dataFim, setDataFim] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchTerm.trim()) params.set("busca", searchTerm.trim());
    if (dataInicio) params.set("dataInicio", dataInicio);
    if (dataFim) params.set("dataFim", dataFim);
    const query = params.toString();
    router.push(`/${query ? `?${query}` : ""}#events`);
  }

  return (
    <section className="relative h-screen min-h-[700px] flex flex-col overflow-hidden">
      {/* Background Video */}
      <div className="absolute inset-0 z-0">
        <video
          autoPlay
          loop
          muted
          playsInline
          className="w-full h-full object-cover"
          poster="https://images.unsplash.com/photo-1571008887538-b36bb32f4571?q=80&w=2070&auto=format&fit=crop"
        >
          <source src="https://videos.pexels.com/video-files/7579422/7579422-hd_1920_1080_25fps.mp4" type="video/mp4" />
        </video>
        {/* <div className="absolute inset-0 bg-navy-dark/80" /> */}
      </div>

      {/* Header Spacer - Reserva espaço para o header fixo */}
      <div className="h-20 flex-shrink-0" />

      {/* Conteúdo Centralizado */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 w-full">
        <div className="flex flex-col items-center justify-center text-center max-w-4xl mx-auto">
          {/* Badge */}
          <Link
            href="#events"
            className="group inline-flex items-center gap-2 mb-6 px-4 py-2 rounded-full border border-orange-600 animate-enter"
            style={{ "--delay": "100ms" } as React.CSSProperties}
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-orange"></span>
            </span>
            <span className="text-sm font-medium text-orange-600 group-hover:text-orange transition-colors">
              Novos eventos de corrida em Brasília
            </span>
            <ChevronRight className="w-4 h-4 text-slate-dark group-hover:text-orange transition-colors" />
          </Link>

          {/* Headline */}
          <h1
            className="text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-black leading-tight tracking-tighter mb-6 animate-enter"
            style={{ "--delay": "200ms" } as React.CSSProperties}
          >
            <span className="block">Sua Próxima</span>
            <span className="text-gradient">Linha de Chegada</span>
          </h1>

          {/* Subtitle */}
          <p
            className="text-lg md:text-xl text-white leading-relaxed max-w-3xl mx-auto mb-10 animate-enter"
            style={{ "--delay": "300ms" } as React.CSSProperties}
          >
            A plataforma definitiva para atletas em Brasília. Encontre,
            inscreva-se e supere seus limites nos melhores eventos de corrida de rua.
          </p>

          {/* CTA Buttons */}
          <div
            className="flex flex-col sm:flex-row gap-4 mb-8 animate-enter"
            style={{ "--delay": "400ms" } as React.CSSProperties}
          >
            <Link
              href="#events"
              className="group relative h-14 inline-flex items-center justify-center gap-2.5 px-8 overflow-hidden rounded-md text-white font-semibold text-base shadow-lg shadow-orange/20 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-orange/30 animate-pulse-light"
              style={{ backgroundColor: 'var(--color-orange)' }}
            >
              <span>Explorar Eventos</span>
              <ArrowRight className="w-5 h-5 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
          </div>
        </div>
      </div>

      {/* Search Filter - Fixo na parte inferior */}
      <div className="relative z-20 flex-shrink-0 w-full flex justify-center pb-8 md:pb-12 px-4 animate-enter"
        style={{ "--delay": "500ms" } as React.CSSProperties}>
        <div className="w-full max-w-3xl">
          <div className="overflow-hidden rounded-2xl bg-white shadow-lg">
            <form
              onSubmit={handleSubmit}
              className="flex flex-col md:flex-row md:h-20"
            >
              {/* Input de Busca */}
              <div className="relative flex h-16 w-full items-center md:h-full md:flex-1">
                <div className="absolute left-4 flex items-center justify-center pointer-events-none">
                  <Search className="h-5 w-5 text-orange-500" />
                </div>
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar evento..."
                  className="h-full w-full bg-transparent pl-12 pr-4 text-gray-900 placeholder:text-gray-500 focus:outline-none"
                />
              </div>

              {/* Divisória Vertical */}
              <div className="hidden h-10 w-px bg-gray-200 md:block self-center" />

              {/* Data Início */}
              <div className="relative flex h-16 w-full items-center border-t border-gray-100 md:h-full md:w-44 md:border-t-0">
                <div className="absolute left-4 flex items-center justify-center pointer-events-none">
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

              {/* Divisória Vertical */}
              <div className="hidden h-10 w-px bg-gray-200 md:block self-center" />

              {/* Data Fim */}
              <div className="relative flex h-16 w-full items-center border-t border-gray-100 md:h-full md:w-44 md:border-t-0">
                <div className="absolute left-4 flex items-center justify-center pointer-events-none">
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

              {/* Botão de Busca */}
              <div className="flex items-stretch p-2">
                <button
                  type="submit"
                  className="flex items-center justify-center gap-2.5 rounded-xl bg-orange-500 px-10 font-bold text-white transition-all duration-300 hover:scale-105 hover:bg-orange-600 active:scale-95"
                >
                  <span>Buscar</span>
                  <ArrowRight className="h-5 w-5" />
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>

      {/* DEGRADÊ DE TRANSIÇÃO */}
      <div className="absolute bottom-0 left-0 right-0 h-48 bg-gradient-to-b from-transparent to-gray-50 z-10 pointer-events-none"></div>
    </section>
  );
}