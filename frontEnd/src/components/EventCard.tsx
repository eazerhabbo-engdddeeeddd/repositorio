"use client";

import Image from "next/image";
import { memo } from "react";
import { useRouter } from "next/navigation";
import { Calendar, MapPin, ArrowRight } from "lucide-react";

export interface Categoria {
  id: string;
  nome: string;
  distancia: string;
  valor?: number;
}

export interface Evento {
  id: string;
  titulo: string;
  slug: string;
  dataEvento: string;
  horarioLargada?: string | null;
  cidade: string;
  estado: string;
  imagemCapa: string | null;
  cardImagemUrl?: string | null;
  bannerImagemUrl?: string | null;
  destaque?: boolean;
  status: string;
  categorias: Categoria[];
}

interface EventCardProps {
  evento: Evento;
  priority?: boolean;
}

// Formatador de data simplificado
function formatarData(dataISO: string) {
  if (!dataISO) return { curto: "?? ???", completo: "Início a definir" };
  try {
    const data = new Date(dataISO);
    const dia = data.toLocaleDateString("pt-BR", { day: "2-digit", timeZone: "UTC" });
    const mes = data.toLocaleDateString("pt-BR", { month: "short", timeZone: "UTC" }).replace(".", "").toUpperCase();
    const ano = data.toLocaleDateString("pt-BR", { year: "numeric", timeZone: "UTC" });
    return { curto: `${dia} ${mes}`, completo: `${dia} de ${mes}, ${ano}` };
  } catch (error) {
    return { curto: "?? ???", completo: "Data inválida" };
  }
}

function EventCard({ evento, priority = false }: EventCardProps) {
  const router = useRouter();
  const { curto, completo } = formatarData(evento.dataEvento);

  // Status map (Sem gradientes genéricos, foco em cores de sistema sólidas)
  const getStatusConfig = () => {
    switch (evento.status) {
      case "PRE_VENDA":
        return { label: "Pré-Venda", bg: "bg-purple-100", text: "text-purple-700", ring: "ring-purple-200" };
      case "INSCRICOES_ABERTAS":
        return { label: "Inscrições Abertas", bg: "bg-emerald-100", text: "text-emerald-700", ring: "ring-emerald-200" };
      case "ULTIMAS_UNIDADES":
        return { label: "Últimas Vagas", bg: "bg-amber-100", text: "text-amber-700", ring: "ring-amber-200" };
      default:
        return { label: "Inscrições Abertas", bg: "bg-emerald-100", text: "text-emerald-700", ring: "ring-emerald-200" };
    }
  };

  const status = getStatusConfig();

  // Pegar menor preço se disponível na API
  const precosValidos = evento.categorias?.map(c => c.valor).filter((v): v is number => v !== undefined && v !== null && v > 0);
  const menorPreco = precosValidos?.length ? Math.min(...precosValidos) : null;

  return (
    <div
      onClick={() => router.push(`/eventos/${evento.slug}`)}
      className="group flex flex-col bg-white rounded-2xl border border-slate-200 overflow-hidden cursor-pointer hover:shadow-[0_8px_30px_rgb(0,0,0,0.06)] hover:border-slate-300 transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-1 h-full"
    >
      {/* Imagem Cover (16:9 ratio aproximado) */}
      <div className="relative h-48 sm:h-52 w-full overflow-hidden bg-slate-100">

        <Image
          src={evento.cardImagemUrl || evento.imagemCapa || "https://images.unsplash.com/photo-1571008887538-b36bb32f4571?q=80&w=600&auto=format&fit=crop"}
          alt={evento.titulo}
          fill
          sizes="(max-width: 768px) 100vw, 33vw"
          priority={priority}
          className="object-cover transition-transform duration-700 group-hover:scale-105"
        />

        {/* Gradient shadow interior inferior leve só para contraste de info futura se precisar */}
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/20 to-transparent opacity-50" />
      </div>

      {/* Conteúdo Body */}
      <div className="flex flex-col flex-1 p-5">

        {/* Status badge */}
        <div className="mb-3">
          <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wide uppercase ring-1 ${status.bg} ${status.text} ${status.ring}`}>
            {status.label}
          </span>
        </div>

        {/* Titulo */}
        <h3 className="text-lg font-bold text-slate-900 leading-tight line-clamp-2 mb-4 group-hover:text-[#ed7424] transition-colors">
          {evento.titulo}
        </h3>

        {/* Local e Info */}
        <div className="mt-auto space-y-2.5">
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
            <span className="truncate">{completo} {evento.horarioLargada ? `às ${evento.horarioLargada}` : ""}</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
            <span className="truncate">{evento.cidade} - {evento.estado}</span>
          </div>
        </div>

        {/* Linha separadora */}
        <div className="h-px w-full bg-slate-100 my-4" />

        {/* Footer CTA Interativo */}
        <div className="mt-auto pt-4">
          <div className="w-full flex items-center justify-between p-1.5 pl-4 rounded-2xl bg-slate-50 border border-slate-100 group-hover:border-orange-100 group-hover:bg-orange-50/50 transition-all duration-300">
            {menorPreco ? (
              <div className="flex flex-col justify-center">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1 group-hover:text-orange-400 transition-colors">A partir</span>
                <span className="text-sm font-black text-slate-800 leading-none group-hover:text-orange-600 transition-colors">
                  R$ {(menorPreco / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                </span>
              </div>
            ) : (
              <div className="flex flex-col justify-center">
                <span className="text-[10px] font-bold text-orange-400 uppercase tracking-widest leading-none mb-1">Vagas limitadas</span>
                <span className="text-sm font-black text-slate-800 leading-none group-hover:text-orange-600 transition-colors">Garanta a sua!</span>
              </div>
            )}

            <div className="flex items-center gap-1.5 bg-slate-900 group-hover:bg-[#ed7424] text-white px-5 py-2.5 rounded-xl font-bold text-xs shadow-sm transition-[transform,background-color] duration-300 group-hover:-translate-y-0.5">
              <span>Inscreva-se</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 group-hover:-rotate-45 transition-transform duration-300" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default memo(EventCard);
