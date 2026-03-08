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
    imagemBanner: string | null;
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
    <div className="p-6 md:p-8 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Heart className="w-6 h-6 text-rose-500 fill-rose-500" />
            Eventos Salvos
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            {favoritos.length === 0
              ? "Nenhum evento salvo ainda."
              : `${favoritos.length} evento${favoritos.length !== 1 ? "s" : ""} salvo${favoritos.length !== 1 ? "s" : ""}`}
          </p>
        </div>
        <Link
          href="/"
          className="flex items-center gap-1.5 text-sm text-[#ed7424] font-semibold hover:underline"
        >
          Explorar eventos
          <ChevronRight className="w-4 h-4" />
        </Link>
      </div>

      {/* Vazio */}
      {favoritos.length === 0 && (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="w-16 h-16 rounded-full bg-rose-50 flex items-center justify-center mb-4">
            <Bookmark className="w-8 h-8 text-rose-300" />
          </div>
          <p className="text-slate-600 font-medium mb-2">Você ainda não salvou nenhum evento</p>
          <p className="text-slate-400 text-sm mb-6">Explore os eventos e clique em "Favoritar" para salvá-los aqui.</p>
          <Link
            href="/"
            className="px-5 py-2.5 bg-[#ed7424] hover:bg-[#de5a1a] text-white text-sm font-semibold rounded-xl transition-colors"
          >
            Ver eventos disponíveis
          </Link>
        </div>
      )}

      {/* Lista */}
      <div className="space-y-4">
        {favoritos.map(({ id, criadoEm, evento }) => {
          const data = new Date(evento.dataEvento);
          const dataStr = data.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" });
          const distancias = [...new Set(evento.categorias.map((c) => c.distancia))].join(" · ");
          const passado = data < new Date();

          return (
            <div
              key={id}
              className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow flex flex-col sm:flex-row"
            >
              {/* Thumbnail */}
              <div className="sm:w-40 sm:flex-shrink-0 h-36 sm:h-auto bg-slate-100 relative">
                {evento.imagemBanner ? (
                  <img
                    src={evento.imagemBanner}
                    alt={evento.titulo}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-orange-50 to-orange-100">
                    <Heart className="w-8 h-8 text-orange-200" />
                  </div>
                )}
                {passado && (
                  <span className="absolute top-2 left-2 text-[10px] font-bold uppercase tracking-wider bg-slate-800/70 text-white px-2 py-0.5 rounded-full">
                    Encerrado
                  </span>
                )}
              </div>

              {/* Info */}
              <div className="flex-1 p-4 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-slate-900 font-bold text-base leading-snug">{evento.titulo}</h2>
                    <button
                      onClick={() => remover(evento.id)}
                      title="Remover dos salvos"
                      className="flex-shrink-0 p-1.5 rounded-lg text-rose-400 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                    >
                      <Heart className="w-4 h-4 fill-rose-400" />
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-3 mt-2 text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {dataStr}
                    </span>
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {evento.localNome} · {evento.cidade}/{evento.estado}
                    </span>
                  </div>

                  {distancias && (
                    <p className="text-xs text-orange-500 font-medium mt-1.5">{distancias}</p>
                  )}
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-400">
                    Salvo em {new Date(criadoEm).toLocaleDateString("pt-BR")}
                  </span>
                  <Link
                    href={`/eventos/${evento.slug}`}
                    className="flex items-center gap-1 text-sm font-semibold text-[#ed7424] hover:underline"
                  >
                    Ver evento
                    <ChevronRight className="w-4 h-4" />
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
