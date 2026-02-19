"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import EventCard, { type Evento } from "./EventCard";
import { AlertTriangle, CalendarX, ChevronRight, Sparkles } from "lucide-react";

// Enhanced skeleton card for loading state
function EventCardSkeleton() {
  return (
    <div className="relative rounded-3xl overflow-hidden">
      {/* Shimmer effect container */}
      <div className="absolute inset-0 -translate-x-full animate-[shimmer_2s_infinite] bg-gradient-to-r from-transparent via-white/5 to-transparent" />

      <div className="bg-gradient-to-b from-navy-medium to-navy-dark rounded-3xl overflow-hidden border border-white/5">
        {/* Image skeleton */}
        <div className="relative h-60 w-full bg-navy-light">
          <div className="absolute top-4 left-4 w-16 h-16 bg-navy-medium/50 rounded-2xl" />
          <div className="absolute top-4 right-4 w-28 h-7 bg-navy-medium/50 rounded-full" />
          <div className="absolute bottom-4 left-4 w-32 h-5 bg-navy-medium/50 rounded-lg" />
        </div>

        {/* Content skeleton */}
        <div className="p-5 pt-4">
          <div className="flex gap-2 mb-4">
            <div className="w-14 h-6 bg-navy-light/50 rounded-full" />
            <div className="w-14 h-6 bg-navy-light/50 rounded-full" />
            <div className="w-14 h-6 bg-navy-light/50 rounded-full" />
          </div>
          <div className="w-full h-6 bg-navy-light/50 rounded-lg mb-2" />
          <div className="w-2/3 h-6 bg-navy-light/50 rounded-lg mb-4" />

          <div className="h-px bg-white/5 my-4" />

          <div className="flex justify-between items-end">
            <div>
              <div className="w-16 h-3 bg-navy-light/50 rounded mb-2" />
              <div className="w-20 h-8 bg-navy-light/50 rounded-lg" />
            </div>
            <div className="w-28 h-11 bg-navy-light/50 rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function EventList() {
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const searchParams = useSearchParams();

  const busca = searchParams.get("busca") || "";
  const dataInicio = searchParams.get("dataInicio") || "";
  const dataFim = searchParams.get("dataFim") || "";

  const eventosFiltrados = eventos.filter((evento) => {
    const matchBusca = !busca || evento.titulo.toLowerCase().includes(busca.toLowerCase());
    const matchInicio = !dataInicio || new Date(evento.dataEvento) >= new Date(dataInicio);
    const matchFim = !dataFim || new Date(evento.dataEvento) <= new Date(`${dataFim}T23:59:59`);
    return matchBusca && matchInicio && matchFim;
  });

  const filtroAtivo = busca || dataInicio || dataFim;

  useEffect(() => {
    async function fetchEventos() {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch("http://localhost:4000/api/eventos");
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        const data = await response.json();
        setEventos(data.eventos);
      } catch (err) {
        setError("Não foi possível carregar os eventos. Tente novamente mais tarde.");
        console.error(err);
      } finally {
        setLoading(false);
      }
    }

    fetchEventos();
  }, []);

  const renderContent = () => {
    if (loading) {
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
          {Array.from({ length: 8 }).map((_, i) => (
            <EventCardSkeleton key={i} />
          ))}
        </div>
      );
    }

    if (error) {
      return (
        <div className="relative overflow-hidden flex flex-col items-center justify-center text-center py-20 bg-gradient-to-b from-navy-medium to-navy-dark rounded-3xl border border-red-500/20">
          <div className="absolute inset-0 bg-gradient-to-br from-red-500/5 via-transparent to-transparent" />
          <div className="relative">
            <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-red-500/10 flex items-center justify-center">
              <AlertTriangle className="w-10 h-10 text-red-400" />
            </div>
            <h3 className="text-2xl font-bold text-white mb-3">Ocorreu um Erro</h3>
            <p className="text-white/60 max-w-sm mb-8">{error}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-8 py-3 bg-gradient-to-r from-orange to-orange/80 text-white font-bold rounded-xl hover:shadow-lg hover:shadow-orange/30 transition-all duration-300 hover:scale-105"
            >
              Tentar Novamente
            </button>
          </div>
        </div>
      );
    }

    if (eventosFiltrados.length === 0) {
      return (
        <div className="relative overflow-hidden flex flex-col items-center justify-center text-center py-20 bg-gradient-to-b from-navy-medium to-navy-dark rounded-3xl border border-white/5">
          <div className="absolute inset-0 bg-gradient-to-br from-orange/5 via-transparent to-purple-500/5" />
          <div className="relative">
            <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-white/5 flex items-center justify-center">
              <CalendarX className="w-10 h-10 text-white/40" />
            </div>
            <h3 className="text-2xl font-bold text-white mb-3">Nenhum Evento Encontrado</h3>
            <p className="text-white/60 max-w-sm">
              {filtroAtivo
                ? "Nenhum evento corresponde aos filtros aplicados. Tente ajustar a busca."
                : "No momento, não há eventos disponíveis. Fique de olho para futuras corridas!"}
            </p>
          </div>
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
        {eventosFiltrados.map((evento, index) => (
          <div
            key={evento.id}
            className="animate-enter"
            style={{ "--delay": `${index * 80}ms` } as React.CSSProperties}
          >
            <EventCard evento={evento} />
          </div>
        ))}
      </div>
    );
  };

  return (
    <section className="relative py-24 bg-navy-dark overflow-hidden">
      {/* Background Effects */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-orange/5 rounded-full blur-3xl" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-purple-500/5 rounded-full blur-3xl" />
      </div>

      <div className="container-custom relative">
        {/* Section Header - Enhanced */}
        <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 mb-16">
          <div className="max-w-2xl">
            {/* Label */}
            <div className="inline-flex items-center gap-2 px-4 py-2 bg-orange/10 rounded-full border border-orange/20 mb-6">
              <Sparkles className="w-4 h-4 text-orange" />
              <span className="text-sm font-bold text-orange uppercase tracking-wider">
                Eventos Disponíveis
              </span>
            </div>

            {/* Title */}
            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black text-white mb-4">
              Próximos{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-orange via-amber-400 to-orange">
                Eventos
              </span>
            </h2>

            {/* Description */}
            <p className="text-lg text-white/60 max-w-xl">
              Encontre seu próximo desafio. Escolha entre diversas corridas e conquiste novos objetivos.
            </p>
          </div>

          {/* View All Link */}
          <a
            href="/eventos"
            className="group inline-flex items-center gap-2 text-white/60 hover:text-orange transition-colors duration-300"
          >
            <span className="font-semibold">Ver todos os eventos</span>
            <ChevronRight className="w-5 h-5 transition-transform duration-300 group-hover:translate-x-1" />
          </a>
        </div>

        {/* Event Grid */}
        {renderContent()}

        {/* Bottom CTA - Only show when there are events */}
        {!loading && !error && eventos.length > 0 && (
          <div className="mt-16 text-center">
            <a
              href="/eventos"
              className="inline-flex items-center gap-3 px-8 py-4 bg-gradient-to-r from-white/5 to-white/10 text-white font-bold rounded-2xl border border-white/10 hover:border-orange/30 hover:bg-orange/10 transition-all duration-300 hover:scale-105 group"
            >
              <span>Explorar Mais Eventos</span>
              <ChevronRight className="w-5 h-5 transition-transform duration-300 group-hover:translate-x-1" />
            </a>
          </div>
        )}
      </div>
    </section>
  );
}
