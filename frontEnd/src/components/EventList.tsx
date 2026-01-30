"use client";

import { useEffect, useState } from "react";
import EventCard from "./EventCard";

interface Categoria {
  id: string;
  nome: string;
  distancia: string;
  vagasTotal: number;
  vagasOcupadas: number;
}

interface Lote {
  id: string;
  nome: string;
  valor: number;
  dataInicio: string;
  dataFim: string;
  status: string;
}

interface Evento {
  id: string;
  titulo: string;
  slug: string;
  descricao: string;
  dataEvento: string;
  horarioLargada: string;
  localNome: string;
  cidade: string;
  estado: string;
  imagemCapa: string | null;
  status: string;
  destaque: boolean;
  categorias: Categoria[];
  lotes: Lote[];
}

// Skeleton card for loading state
function EventCardSkeleton({ index }: { index: number }) {
  return (
    <div
      className="bg-white rounded-2xl overflow-hidden animate-pulse"
      style={{
        boxShadow: '0 1px 3px rgba(0,0,0,0.04), 0 4px 12px rgba(0,0,0,0.06)',
        animationDelay: `${index * 100}ms`,
      }}
    >
      {/* Image skeleton */}
      <div className="relative h-48 bg-slate-200">
        {/* Date badge skeleton */}
        <div className="absolute -bottom-6 left-4 z-10">
          <div className="w-14 h-16 bg-white rounded-xl shadow-lg border border-slate-100" />
        </div>
      </div>

      {/* Content skeleton */}
      <div className="p-5 pt-8">
        <div className="mb-4">
          <div className="h-5 bg-slate-200 rounded-lg w-4/5 mb-2" />
          <div className="h-4 bg-slate-100 rounded w-2/5" />
        </div>

        <div className="flex gap-1.5 mb-4">
          <div className="h-6 w-12 bg-slate-200 rounded-md" />
          <div className="h-6 w-12 bg-slate-200 rounded-md" />
          <div className="h-6 w-12 bg-slate-200 rounded-md" />
        </div>

        <div className="mb-4">
          <div className="h-1 bg-slate-100 rounded-full" />
        </div>

        <div className="flex items-end justify-between pt-4 border-t border-slate-100">
          <div>
            <div className="h-3 w-14 bg-slate-100 rounded mb-1" />
            <div className="h-6 w-20 bg-slate-200 rounded" />
          </div>
          <div className="h-10 w-28 bg-slate-200 rounded-lg" />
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
      try {
        const response = await fetch("http://localhost:4000/api/eventos");
        if (!response.ok) {
          throw new Error("Erro ao carregar eventos");
        }
        const data = await response.json();
        setEventos(data.eventos);
      } catch (err) {
        setError("Não foi possível carregar os eventos. Verifique se o servidor está rodando.");
        console.error(err);
      } finally {
        setLoading(false);
      }
    }

    fetchEventos();
  }, []);

  if (loading) {
    return (
      <section className="py-12 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <EventCardSkeleton key={i} index={i} />
            ))}
          </div>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="py-16 bg-slate-50">
        <div className="max-w-2xl mx-auto px-4 text-center">
          <div className="bg-white rounded-2xl p-10 shadow-sm border border-slate-100">
            <div className="w-16 h-16 mx-auto mb-6 rounded-2xl bg-orange-100 flex items-center justify-center">
              <svg className="w-8 h-8 text-[#ed7424]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-2" style={{ fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', sans-serif" }}>
              Ops! Algo deu errado
            </h3>
            <p className="text-slate-500 mb-6">{error}</p>
            <button
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-6 py-3 bg-slate-900 text-white font-semibold text-sm rounded-xl hover:bg-slate-800 transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              Tentar novamente
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (eventos.length === 0) {
    return (
      <section className="py-16 bg-slate-50">
        <div className="max-w-2xl mx-auto px-4 text-center">
          <div className="bg-white rounded-2xl p-10 shadow-sm border border-slate-100">
            <div className="w-16 h-16 mx-auto mb-6 rounded-2xl bg-slate-100 flex items-center justify-center">
              <svg className="w-8 h-8 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <h3 className="text-xl font-bold text-slate-900 mb-2" style={{ fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', sans-serif" }}>
              Nenhum evento encontrado
            </h3>
            <p className="text-slate-500">Em breve teremos novos eventos. Fique ligado!</p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="py-12 bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 mb-10">
          <div>
            <h2
              className="text-2xl sm:text-3xl font-bold text-slate-900"
              style={{ fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', sans-serif" }}
            >
              Eventos disponíveis
            </h2>
            <p className="text-slate-500 mt-1">
              {eventos.length} {eventos.length === 1 ? 'corrida encontrada' : 'corridas encontradas'}
            </p>
          </div>

          {/* View toggle - future feature placeholder */}
          <div className="flex items-center gap-2">
            <button className="p-2.5 bg-slate-900 text-white rounded-lg">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
              </svg>
            </button>
            <button className="p-2.5 bg-white text-slate-400 rounded-lg border border-slate-200 hover:bg-slate-50 transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>
        </div>

        {/* Events Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {eventos.map((evento, index) => (
            <EventCard key={evento.id} evento={evento} index={index} />
          ))}
        </div>

        {/* Load more - future feature */}
        {eventos.length >= 8 && (
          <div className="mt-12 text-center">
            <button className="inline-flex items-center gap-2 px-8 py-4 bg-white text-slate-700 font-semibold rounded-xl border border-slate-200 hover:bg-slate-50 hover:border-slate-300 transition-all duration-200">
              <span>Carregar mais eventos</span>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
