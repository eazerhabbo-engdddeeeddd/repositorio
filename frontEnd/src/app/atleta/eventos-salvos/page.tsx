"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import Loading from "@/app/loading";
import { Heart, Calendar, MapPin, ChevronRight, Bookmark } from "lucide-react";

interface EventoFavorito {
  id: string;
  criadoEm: string;
  evento: {
    id: string;
    titulo: string;
    slug: string;
    dataEvento: string;
    cidade: string;
    estado: string;
    localNome: string;
    cardImagemUrl: string | null;
    status: string;
    categorias: Array<{ distancia: string }>;
  };
}

export default function EventosSalvosPage() {
  const [favoritos, setFavoritos] = useState<EventoFavorito[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    apiFetch("/favoritos")
      .then((r: any) => r.json())
      .then((d: any) => setFavoritos(d.favoritos ?? []))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  async function remover(eventoId: string) {
    await apiFetch(`/favoritos/${eventoId}`, { method: "POST" });
    setFavoritos((prev) => prev.filter((f) => f.evento.id !== eventoId));
  }

  if (loading) return <Loading />;

  return (
    <div className="p-6 md:p-10 max-w-5xl mx-auto space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900 flex items-center gap-3">
            <Heart className="w-8 h-8 text-rose-500 fill-rose-500" />
            Eventos Salvos
          </h1>
          <p className="text-slate-500 text-sm mt-2 font-medium">
            {favoritos.length === 0
              ? "Nenhum evento salvo ainda."
              : `${favoritos.length} evento${favoritos.length !== 1 ? "s" : ""} salvo${favoritos.length !== 1 ? "s" : ""}`}
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-rose-50 hover:bg-rose-100 text-rose-600 font-bold rounded-xl transition-colors border border-rose-100"
        >
          Explorar novidades
          <ChevronRight className="w-4 h-4" />
        </Link>
      </div>

      {/* Vazio */}
      {favoritos.length === 0 && (
        <div className="flex flex-col items-center justify-center py-24 text-center bg-white rounded-3xl border border-slate-100/50 shadow-sm">
          <div className="w-20 h-20 rounded-full bg-rose-50 flex items-center justify-center mb-6 shadow-inner">
            <Bookmark className="w-10 h-10 text-rose-300" />
          </div>
          <h3 className="text-xl font-bold text-slate-900 mb-2">Você ainda não salvou nenhum evento</h3>
          <p className="text-slate-500 font-medium mb-8 max-w-sm">Explore os eventos do nosso catálogo e clique no coração para salvá-los aqui.</p>
          <Link
            href="/"
            className="inline-flex justify-center px-6 py-3.5 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white text-sm font-bold rounded-xl shadow-lg shadow-orange-500/20 hover:shadow-orange-500/40 hover:-translate-y-0.5 transition-transform outline-none focus:outline-none"
          >
            Ver eventos disponíveis
          </Link>
        </div>
      )}

      {/* Lista */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {favoritos.map(({ id, criadoEm, evento }) => {
          const data = new Date(evento.dataEvento);
          const dataStr = data.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
          const anoStr = data.toLocaleDateString("pt-BR", { year: "numeric" });

          const formatText = (text: string | null) => {
            if (!text) return "";
            return text.replace(/KM/g, 'Km').replace(/PCD/g, 'Pcd').replace(/PDC/g, 'Pcd');
          };
          const distancias = [...new Set(evento.categorias.map((c) => formatText(c.distancia)))].join(" • ");
          const passado = data < new Date();

          return (
            <div
              key={id}
              className="group relative bg-white border border-slate-100 rounded-[28px] overflow-hidden transition-all duration-300 hover:shadow-xl hover:shadow-rose-100/50 hover:border-rose-200/50 hover:-translate-y-1 flex flex-col"
            >
              {/* Thumbnail */}
              <div className="w-full h-48 sm:h-52 bg-slate-50 relative overflow-hidden">
                {evento.cardImagemUrl ? (
                  <img
                    src={evento.cardImagemUrl}
                    alt={evento.titulo}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-rose-50 to-orange-50">
                    <Heart className="w-12 h-12 text-rose-200" />
                  </div>
                )}

                {/* Overlay Gradient (Shadow at top for buttons, bottom for text) */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/30 pointer-events-none" />

                {/* Status Badge */}
                {passado && (
                  <div className="absolute top-4 left-4">
                    <span className="inline-flex items-center gap-1.5 bg-slate-900/80 backdrop-blur text-white text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-xl border border-white/10">
                      Encerrado
                    </span>
                  </div>
                )}

                {/* Remove Button */}
                <button
                  onClick={() => remover(evento.id)}
                  title="Remover dos salvos"
                  className="absolute top-4 right-4 p-2.5 rounded-xl bg-white/20 backdrop-blur hover:bg-rose-500 hover:scale-110 border border-white/20 transition-all z-10"
                >
                  <Heart className="w-5 h-5 text-white fill-white" />
                </button>

                {/* Date/Location inside image */}
                <div className="absolute bottom-4 left-4 right-4 flex flex-col gap-1.5">
                  <span className="flex items-center gap-1.5 text-white text-xs font-semibold drop-shadow-md">
                    <Calendar className="w-3.5 h-3.5 text-white/80" />
                    {dataStr}, {anoStr}
                  </span>
                  <span className="flex items-center gap-1.5 text-white/80 text-xs font-medium drop-shadow-md line-clamp-1">
                    <MapPin className="w-3.5 h-3.5" />
                    {evento.localNome} · {evento.cidade}/{evento.estado}
                  </span>
                </div>
              </div>

              {/* Info Content */}
              <div className="p-6 flex flex-col flex-1 bg-white">
                <Link href={`/eventos/${evento.slug}`} className="block flex-1 group/title">
                  <h2 className="text-slate-900 font-extrabold text-xl leading-tight mb-3 line-clamp-2 group-hover/title:text-[#ed7424] transition-colors">
                    {evento.titulo}
                  </h2>

                  {distancias && (
                    <div className="inline-block px-3 py-1.5 bg-[#ed7424]/10 rounded-xl border border-[#ed7424]/20 mb-4">
                      <p className="text-xs text-[#de5a1a] font-black tracking-widest uppercase">{distancias}</p>
                    </div>
                  )}
                </Link>

                {/* Footer Action */}
                <div className="flex items-center justify-between pt-5 border-t border-slate-100 mt-2">
                  <span className="text-[11px] font-medium text-slate-400">
                    Salvo em {new Date(criadoEm).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}
                  </span>
                  <Link
                    href={`/eventos/${evento.slug}`}
                    className="flex items-center gap-2 text-sm font-bold text-slate-700 group-hover:text-[#ed7424] transition-colors"
                  >
                    Ver detalhes
                    <ChevronRight className="w-4 h-4 translate-x-0 group-hover:translate-x-1 transition-transform" />
                  </Link>
                </div>
              </div>

            </div>
          );
        })}
      </div>
    </div>
  );
}
