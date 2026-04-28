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
      className="group flex flex-col bg-[#0A1F4D] rounded-2xl overflow-hidden cursor-pointer shadow-lg shadow-blue-900/10 hover:shadow-xl hover:shadow-blue-900/20 hover:-translate-y-1 transition-all duration-300 h-full [transform:translateZ(0)]"
    >
      {/* Imagem Cover */}
      <div className="relative h-48 sm:h-52 w-full overflow-hidden bg-slate-900">
        <Image
          src={evento.cardImagemUrl || evento.imagemCapa || "https://images.unsplash.com/photo-1571008887538-b36bb32f4571?q=80&w=600&auto=format&fit=crop"}
          alt={evento.titulo}
          fill
          sizes="(max-width: 768px) 100vw, 33vw"
          priority={priority}
          className="object-cover transition-transform duration-700 group-hover:scale-105"
        />
      </div>

      {/* Conteúdo Body */}
      <div className="flex flex-col flex-1 p-5 md:p-6">
        
        {/* Status badge */}
        <div className="mb-4">
          <span className="inline-flex items-center px-3 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase bg-[#274BB5] text-white shadow-sm">
            {status.label}
          </span>
        </div>

        {/* Titulo */}
        <h3 className="text-xl font-bold text-white leading-tight line-clamp-2 mb-5 group-hover:text-blue-200 transition-colors">
          {evento.titulo}
        </h3>

        {/* Local e Info */}
        <div className="space-y-3 mt-auto">
          <div className="flex items-center gap-2.5 text-sm text-blue-100/70 font-medium">
            <Calendar className="w-4 h-4 text-blue-400 shrink-0" />
            <span className="truncate">{completo} {evento.horarioLargada ? `às ${evento.horarioLargada}` : ""}</span>
          </div>
          <div className="flex items-center gap-2.5 text-sm text-blue-100/70 font-medium">
            <MapPin className="w-4 h-4 text-blue-400 shrink-0" />
            <span className="truncate">{evento.cidade} - {evento.estado}</span>
          </div>
        </div>

        {/* Linha separadora sutil */}
        <div className="h-px w-full bg-white/10 my-5" />

        {/* Footer CTA */}
        <div className="mt-auto flex items-center justify-between gap-2">
          {menorPreco ? (
            <div className="flex flex-col justify-center">
              <span className="text-[10px] font-bold text-blue-400 uppercase tracking-widest leading-none mb-1.5">A partir de</span>
              <span className="text-lg font-black text-white leading-none tracking-tight">
                R$ {(menorPreco / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
              </span>
            </div>
          ) : (
            <div className="flex flex-col justify-center">
              <span className="text-[10px] font-bold text-blue-400 uppercase tracking-widest leading-none mb-1.5">Vagas limitadas</span>
              <span className="text-sm font-black text-white leading-none">Garanta a sua!</span>
            </div>
          )}

          <div className="flex items-center gap-2 bg-[#274BB5] text-white px-5 py-2.5 rounded-xl font-bold text-xs shadow-md shadow-[#274BB5]/20 group-hover:bg-[#3A6DF0] transition-colors duration-300">
            <span>Inscreva-se</span>
            <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform duration-300" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default memo(EventCard);
