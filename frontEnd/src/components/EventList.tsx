"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import EventCard, { type Evento } from "./EventCard";
import { AlertTriangle, CalendarX, ChevronDown } from "lucide-react";
import { API_BASE } from "@/lib/api";
import { FloatingPaths } from "./ui/floating-paths";

export type { Evento }; // re-exporta para uso no Server Component (page.tsx)

const INITIAL_VISIBLE = 4;

// ── Skeleton do novo EventCard ──────────────────────────────
function EventCardSkeleton() {
  return (
    <div className="relative flex flex-col h-[420px] bg-white rounded-2xl border border-slate-200 overflow-hidden">
      <div className="absolute inset-0 -translate-x-full animate-[shimmer_2s_infinite] bg-gradient-to-r from-transparent via-slate-200/60 to-transparent z-10" />

      {/* Imagem Cover */}
      <div className="relative h-48 sm:h-52 w-full bg-slate-100 flex-shrink-0">
        <div className="absolute top-3 left-3 w-24 h-6 bg-slate-200 rounded-full" />
      </div>

      {/* Conteúdo Body */}
      <div className="flex flex-col flex-1 p-5">
        <div className="flex justify-between items-center mb-3">
          <div className="w-16 h-5 bg-orange-100 rounded-md" />
          <div className="w-24 h-4 bg-slate-100 rounded" />
        </div>

        <div className="w-full h-6 bg-slate-200 rounded-md mb-2" />
        <div className="w-2/3 h-6 bg-slate-200 rounded-md mb-4" />

        <div className="mt-auto space-y-2.5">
          <div className="w-3/4 h-4 bg-slate-100 rounded" />
          <div className="w-1/2 h-4 bg-slate-100 rounded" />
        </div>

        <div className="h-px w-full bg-slate-100 my-4" />

        <div className="flex justify-between items-end mt-auto">
          <div>
            <div className="w-16 h-3 bg-slate-100 rounded mb-1" />
            <div className="w-20 h-5 bg-slate-200 rounded" />
          </div>
          <div className="w-8 h-8 rounded-full bg-slate-100" />
        </div>
      </div>
    </div>
  );
}

interface EventListProps {
  /** Dados pré-carregados no servidor (SSR/ISR). Quando fornecido, o fetch client-side é ignorado. */
  initialEventos?: Evento[];
}

export default function EventList({ initialEventos }: EventListProps = {}) {
  const [eventos, setEventos] = useState<Evento[]>(initialEventos ?? []);
  const [loading, setLoading] = useState(!initialEventos); // já carregado = sem loading
  const [error, setError] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const searchParams = useSearchParams();

  const busca = searchParams.get("busca") || "";
  const dataInicio = searchParams.get("dataInicio") || "";
  const dataFim = searchParams.get("dataFim") || "";

  const eventosFiltrados = useMemo(() => {
    const buscaLower = busca.toLowerCase();
    const dateInicio = dataInicio ? new Date(dataInicio) : null;
    const dateFim = dataFim ? new Date(`${dataFim}T23:59:59`) : null;
    return eventos.filter((evento) => {
      const matchBusca = !busca || evento.titulo.toLowerCase().includes(buscaLower);
      const matchInicio = !dateInicio || new Date(evento.dataEvento) >= dateInicio;
      const matchFim = !dateFim || new Date(evento.dataEvento) <= dateFim;
      return matchBusca && matchInicio && matchFim;
    });
  }, [eventos, busca, dataInicio, dataFim]);

  const filtroAtivo = busca || dataInicio || dataFim;
  const hasMore = eventosFiltrados.length > INITIAL_VISIBLE;
  const eventosVisiveis = showAll ? eventosFiltrados : eventosFiltrados.slice(0, INITIAL_VISIBLE);

  // Faz fetch client-side APENAS se não foram fornecidos dados do servidor
  useEffect(() => {
    if (initialEventos) return; // dados já vieram do SSR — não duplicar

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
  }, [initialEventos]);

  const renderContent = () => {
    if (loading) {
      return (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {Array.from({ length: INITIAL_VISIBLE }).map((_, i) => (
            <EventCardSkeleton key={i} />
          ))}
        </div>
      );
    }

    if (error) {
      return (
        <div className="flex flex-col items-center justify-center text-center py-20 bg-white rounded-3xl border border-red-100 shadow-sm max-w-2xl mx-auto">
          <div className="w-16 h-16 mb-5 rounded-2xl bg-red-50 flex items-center justify-center border border-red-100">
            <AlertTriangle className="w-8 h-8 text-red-500" />
          </div>
          <h3 className="text-xl font-bold text-slate-800 mb-2">Ops, algo deu errado</h3>
          <p className="text-sm text-slate-500 max-w-sm mb-6">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-2.5 bg-white text-slate-700 font-bold rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors shadow-sm"
          >
            Tentar Novamente
          </button>
        </div>
      );
    }

    if (eventosFiltrados.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center text-center py-24 bg-white rounded-3xl border border-slate-100 shadow-sm max-w-2xl mx-auto">
          <div className="w-16 h-16 mb-5 rounded-2xl bg-slate-50 flex items-center justify-center border border-slate-100">
            <CalendarX className="w-8 h-8 text-slate-400" />
          </div>
          <h3 className="text-xl font-bold text-slate-800 mb-2">Nenhum evento encontrado</h3>
          <p className="text-sm text-slate-500 max-w-sm">
            {filtroAtivo
              ? "Experimente mudar as datas ou limpar o campo de busca."
              : "Ainda não temos eventos programados. Fique de olho!"}
          </p>
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
        {eventosVisiveis.map((evento, i) => (
          <EventCard key={evento.id} evento={evento} priority={i < 2} />
        ))}
      </div>
    );
  };

  return (
    <section id="events" className="relative pt-16 md:pt-28 pb-24 z-0">
      
      {/* Background de Onda (Wave PNG) estendido para cima */}
      <div className="absolute left-0 right-0 -top-[150px] md:-top-[250px] bottom-0 z-0 pointer-events-none">
        <Image
          src="/bg-white-02.png"
          alt=""
          fill
          sizes="100vw"
          className="object-cover object-top"
          aria-hidden="true"
        />
      </div>

      {/* Background Animado (Framer Motion) posicionado sobre a onda */}
      <div className="absolute inset-0 z-0 pointer-events-none opacity-40">
        <FloatingPaths position={1} colorClass="text-[#274BB5]" />
        <FloatingPaths position={-1} colorClass="text-[#041235]" />
      </div>

      {/* Container Principal (z-10 garante que o conteúdo fique sobre a onda) */}
      <div className="relative z-10 w-full max-w-[1400px] mx-auto px-4 md:px-6">

        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
          <div>
            <h2 className="text-3xl md:text-4xl font-black text-[#041235] tracking-tight">
              Próximos <span className="text-[#274BB5]">Desafios</span>
            </h2>
            <p className="text-slate-500 font-medium mt-2.5 max-w-xl text-base md:text-lg">
              Confira os próximos eventos de corrida com inscrições abertas e garanta sua vaga.
            </p>
          </div>
          
          {/* Badge Premium (Pill) */}
          {eventosFiltrados.length > 0 && (
            <div className="inline-flex items-center gap-2 text-sm font-bold text-[#274BB5] bg-blue-50/80 px-5 py-2.5 rounded-full border border-blue-100 shadow-sm shrink-0">
              <span>🏃</span>
              <span>
                {eventosFiltrados.length === 1
                  ? "1 evento disponível"
                  : `${eventosFiltrados.length} eventos disponíveis`}
              </span>
            </div>
          )}
        </div>

        {/* Event Grid */}
        {renderContent()}

        {/* Show More Button Premium */}
        {!loading && !error && hasMore && !showAll && (
          <div className="mt-14 text-center">
            <button
              onClick={() => setShowAll(true)}
              className="group inline-flex items-center gap-2 px-8 py-3 bg-transparent text-[#274BB5] font-bold rounded-full border-[1.5px] border-[#274BB5] hover:bg-[#274BB5] hover:text-white shadow-sm hover:shadow-md transition-all duration-300"
            >
              Carregar todos os eventos
              <ChevronDown className="w-5 h-5 text-[#274BB5] group-hover:text-white transition-colors duration-300" />
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
