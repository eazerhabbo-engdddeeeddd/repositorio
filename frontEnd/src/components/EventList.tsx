"use client";

import { useEffect, useState } from "react";
import EventCard, { type Evento } from "./EventCard";
import { AlertTriangle, CalendarX, Loader } from "lucide-react";

// Skeleton card for loading state
function EventCardSkeleton() {
  return (
    <div className="bg-navy-medium rounded-2xl overflow-hidden border border-navy-light/50">
      <div className="h-52 w-full bg-navy-light animate-pulse" />
      <div className="p-5">
        <div className="flex gap-2 mb-3">
          <div className="w-12 h-5 bg-navy-light rounded-md animate-pulse" />
          <div className="w-12 h-5 bg-navy-light rounded-md animate-pulse" />
        </div>
        <div className="w-3/4 h-6 bg-navy-light rounded-lg mb-2 animate-pulse" />
        <div className="w-1/2 h-6 bg-navy-light rounded-lg mb-4 animate-pulse" />
        <div className="w-1/3 h-4 bg-navy-light rounded-md animate-pulse" />
        <div className="mt-4 pt-4 border-t border-navy-light/50 flex justify-between items-end">
          <div>
            <div className="w-16 h-4 bg-navy-light rounded-md mb-2 animate-pulse" />
            <div className="w-24 h-8 bg-navy-light rounded-lg animate-pulse" />
          </div>
          <div className="w-28 h-10 bg-navy-light rounded-lg animate-pulse" />
        </div>
      </div>
    </div>
  );
}

export default function EventList() {
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {Array.from({ length: 8 }).map((_, i) => (
            <EventCardSkeleton key={i} />
          ))}
        </div>
      );
    }

    if (error) {
      return (
        <div className="flex flex-col items-center justify-center text-center py-20 bg-navy-medium rounded-2xl border border-red-500/20">
          <AlertTriangle className="w-12 h-12 text-red-400 mb-4" />
          <h3 className="text-xl font-bold text-off-white mb-2">Ocorreu um Erro</h3>
          <p className="text-slate-dark max-w-sm mb-6">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-6 py-2.5 bg-orange text-off-white font-semibold rounded-lg"
          >
            Tentar Novamente
          </button>
        </div>
      );
    }

    if (eventos.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center text-center py-20 bg-navy-medium rounded-2xl border border-navy-light/50">
          <CalendarX className="w-12 h-12 text-slate-dark mb-4" />
          <h3 className="text-xl font-bold text-off-white mb-2">Nenhum Evento Encontrado</h3>
          <p className="text-slate-dark max-w-sm">
            No momento, não há eventos disponíveis. Fique de olho para futuras corridas!
          </p>
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {eventos.map((evento, index) => (
          <div
            key={evento.id}
            className="animate-enter"
            style={{ "--delay": `${index * 100}ms` } as React.CSSProperties}
          >
            <EventCard evento={evento} />
          </div>
        ))}
      </div>
    );
  };

  return (
    <section className="section-padding bg-navy-dark">
      <div className="container-custom">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-12">
          <div>
            <h2 className="text-4xl font-black text-off-white">
              Próximos Eventos
            </h2>
            <p className="text-slate-light mt-1">
              Encontre seu próximo desafio e junte-se a nós.
            </p>
          </div>
        </div>
        {renderContent()}
      </div>
    </section>
  );
}
