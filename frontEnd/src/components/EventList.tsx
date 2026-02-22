"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import EventCard, { type Evento } from "./EventCard";
import { AlertTriangle, CalendarX, ChevronDown, Sparkles } from "lucide-react";
import { API_BASE } from "@/lib/api";
import { motion } from "framer-motion";

function FloatingPaths({ position }: { position: number }) {
  const paths = Array.from({ length: 24 }, (_, i) => ({
    id: i,
    d: `M-${380 - i * 5 * position} -${189 + i * 6}C-${380 - i * 5 * position} -${189 + i * 6} -${312 - i * 5 * position} ${216 - i * 6} ${152 - i * 5 * position} ${343 - i * 6}C${616 - i * 5 * position} ${470 - i * 6} ${684 - i * 5 * position} ${875 - i * 6} ${684 - i * 5 * position} ${875 - i * 6}`,
    width: 0.5 + i * 0.04,
  }));
  return (
    <div className="absolute inset-0 pointer-events-none">
      <svg className="w-full h-full" viewBox="0 0 696 316" fill="none" preserveAspectRatio="xMidYMid slice">
        {paths.map((path) => (
          <motion.path
            key={path.id}
            d={path.d}
            stroke="#ed7424"
            strokeWidth={path.width}
            strokeOpacity={0.06 + path.id * 0.015}
            initial={{ pathLength: 0.3, opacity: 0.5 }}
            animate={{ pathLength: 1, opacity: [0.2, 0.5, 0.2], pathOffset: [0, 1, 0] }}
            transition={{ duration: 18 + path.id * 0.5, repeat: Infinity, ease: "linear" }}
          />
        ))}
      </svg>
    </div>
  );
}

const INITIAL_VISIBLE = 4;

// Skeleton card for loading state
function EventCardSkeleton() {
  return (
    <div className="relative rounded-3xl overflow-hidden">
      <div className="absolute inset-0 -translate-x-full animate-[shimmer_2s_infinite] bg-gradient-to-r from-transparent via-slate-200/60 to-transparent" />
      <div className="bg-white rounded-3xl overflow-hidden border border-slate-200">
        {/* Image skeleton */}
        <div className="relative h-60 w-full bg-slate-100">
          <div className="absolute top-4 left-4 w-16 h-16 bg-slate-200 rounded-2xl" />
          <div className="absolute top-4 right-4 w-28 h-7 bg-slate-200 rounded-full" />
          <div className="absolute bottom-4 left-4 w-32 h-5 bg-slate-200 rounded-lg" />
        </div>

        {/* Content skeleton */}
        <div className="p-5 pt-4">
          <div className="flex gap-2 mb-4">
            <div className="w-14 h-6 bg-slate-100 rounded-full" />
            <div className="w-14 h-6 bg-slate-100 rounded-full" />
            <div className="w-14 h-6 bg-slate-100 rounded-full" />
          </div>
          <div className="w-full h-6 bg-slate-100 rounded-lg mb-2" />
          <div className="w-2/3 h-6 bg-slate-100 rounded-lg mb-4" />

          <div className="h-px bg-slate-100 my-4" />

          <div className="flex justify-between items-end">
            <div>
              <div className="w-16 h-3 bg-slate-100 rounded mb-2" />
              <div className="w-20 h-8 bg-slate-100 rounded-lg" />
            </div>
            <div className="w-28 h-11 bg-slate-100 rounded-xl" />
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
  const [showAll, setShowAll] = useState(false);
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
  const hasMore = eventosFiltrados.length > INITIAL_VISIBLE;
  const eventosVisiveis = showAll ? eventosFiltrados : eventosFiltrados.slice(0, INITIAL_VISIBLE);

  useEffect(() => {
    async function fetchEventos() {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`${API_BASE}/eventos`);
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
        <div className="relative overflow-hidden flex flex-col items-center justify-center text-center py-20 bg-white rounded-3xl border border-red-200 shadow-sm">
          <div className="absolute inset-0 bg-gradient-to-br from-red-50 via-transparent to-transparent rounded-3xl" />
          <div className="relative">
            <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-red-100 flex items-center justify-center">
              <AlertTriangle className="w-10 h-10 text-red-500" />
            </div>
            <h3 className="text-2xl font-bold text-slate-800 mb-3">Ocorreu um Erro</h3>
            <p className="text-slate-500 max-w-sm mb-8">{error}</p>
            <button
              onClick={() => window.location.reload()}
              className="px-8 py-3 bg-orange-500 text-white font-bold rounded-xl hover:bg-orange-600 hover:shadow-lg transition-all duration-300 hover:scale-105"
            >
              Tentar Novamente
            </button>
          </div>
        </div>
      );
    }

    if (eventosFiltrados.length === 0) {
      return (
        <div className="relative overflow-hidden flex flex-col items-center justify-center text-center py-20 bg-white rounded-3xl border border-slate-200 shadow-sm">
          <div className="absolute inset-0 bg-gradient-to-br from-orange-50/50 via-transparent to-purple-50/50 rounded-3xl" />
          <div className="relative">
            <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-slate-100 flex items-center justify-center">
              <CalendarX className="w-10 h-10 text-slate-400" />
            </div>
            <h3 className="text-2xl font-bold text-slate-800 mb-3">Nenhum Evento Encontrado</h3>
            <p className="text-slate-500 max-w-sm">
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
        {eventosVisiveis.map((evento, index) => (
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
    <section id="events" className="relative pt-24 pb-32 bg-gray-50 overflow-hidden">
      {/* Background Effects */}
      <div className="absolute inset-0 pointer-events-none">
        <FloatingPaths position={1} />
        <FloatingPaths position={-1} />
        <div className="absolute top-16 left-1/2 -translate-x-1/2 w-[600px] h-48 bg-[#ed7424]/8 rounded-full blur-3xl" />
        <div className="absolute bottom-1/3 right-1/4 w-72 h-72 bg-white/40 rounded-full blur-3xl" />
      </div>

      <div className="container-custom relative">
        {/* Section Header */}
        <div className="mb-16 flex flex-col items-center text-center">
          {/* Title */}
          {/* Title */}
          <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black text-slate-900 mb-4">
            Próximos{" "}
            <span className="text-shimmer-orange">
              Eventos
            </span>
          </h2>

          {/* Description */}
          <p className="text-lg text-slate-500 max-w-xl">
            Encontre seu próximo desafio. Escolha entre diversas corridas e conquiste novos objetivos.
          </p>
        </div>

        {/* Event Grid */}
        {renderContent()}

        {/* Show More Button - only when there are more events than the initial row */}
        {!loading && !error && hasMore && !showAll && (
          <div className="mt-16 text-center">
            <button
              onClick={() => setShowAll(true)}
              className="inline-flex items-center gap-3 px-8 py-4 bg-white text-slate-700 font-bold rounded-2xl border border-slate-200 hover:border-orange-400 hover:text-orange-500 transition-all duration-300 hover:scale-105 shadow-sm"
            >
              <span>Explorar Mais Eventos</span>
              <ChevronDown className="w-5 h-5" />
            </button>
          </div>
        )}
      </div>

      {/* Gradient Transition */}
      <div className="absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-b from-transparent to-[#0A0F1E] pointer-events-none z-10" />
    </section>
  );
}
