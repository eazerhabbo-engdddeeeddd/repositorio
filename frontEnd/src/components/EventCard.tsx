"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { Calendar, MapPin, ArrowRight, CheckCircle, XCircle, Clock } from 'lucide-react';

// Interfaces to maintain data compatibility
interface Categoria {
  id: string;
  nome: string;
  distancia: string;
}

interface Lote {
  id:string;
  valor: number;
  status: string;
}

export interface Evento {
  id: string;
  titulo: string;
  slug: string;
  dataEvento: string;
  cidade: string;
  estado: string;
  imagemCapa: string | null;
  status: string;
  categorias: Categoria[];
  lotes: Lote[];
}

interface EventCardProps {
  evento: Evento;
}

// Helper to format date
function formatarData(dataISO: string): { dia: string; mes: string } {
  if (!dataISO) return { dia: '??', mes: '???' };
  try {
    const data = new Date(dataISO);
    const dia = data.toLocaleDateString('pt-BR', { day: '2-digit', timeZone: 'UTC' });
    const mes = data.toLocaleDateString('pt-BR', { month: 'short', timeZone: 'UTC' }).replace('.', '').toUpperCase();
    return { dia, mes };
  } catch (error) {
    return { dia: '??', mes: '???' };
  }
}

export default function EventCard({ evento }: EventCardProps) {
  const router = useRouter();

  const { dia, mes } = formatarData(evento.dataEvento);

  const getStatusInfo = () => {
    switch (evento.status) {
      case 'INSCRICOES_ABERTAS':
      case 'PUBLICADO':
        return {
          text: 'Inscrições Abertas',
          icon: <CheckCircle className="w-4 h-4" />,
          className: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
          ctaEnabled: true,
        };
      case 'INSCRICOES_ENCERRADAS':
        return {
          text: 'Esgotado',
          icon: <XCircle className="w-4 h-4" />,
          className: 'bg-red-500/10 text-red-400 border-red-500/20',
          ctaEnabled: false,
        };
      default:
        return {
          text: 'Em Breve',
          icon: <Clock className="w-4 h-4" />,
          className: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
          ctaEnabled: false,
        };
    }
  };

  const getPrecoMinimo = () => {
    const lotesAtivos = evento.lotes?.filter(l => l.status === 'ATIVO');
    if (!lotesAtivos || lotesAtivos.length === 0) return null;
    const menorValor = Math.min(...lotesAtivos.map(l => l.valor));
    return (menorValor / 100);
  };

  const statusInfo = getStatusInfo();
  const precoMinimo = getPrecoMinimo();

  const handleCardClick = () => {
    router.push(`/evento/${evento.slug}`);
  };

  return (
    <div
      className="group relative flex flex-col bg-navy-light rounded-2xl overflow-hidden border border-navy-light/50 transition-all duration-300 hover:border-orange/50 hover:-translate-y-2 hover:shadow-2xl hover:shadow-orange/20 cursor-pointer"
      onClick={handleCardClick}
      role="link"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && handleCardClick()}
    >
      {/* Image Section */}
      <div className="relative h-56 w-full overflow-hidden">
        <Image
          src={evento.imagemCapa || `https://images.unsplash.com/photo-1530143260327-41b9c8coca69?q=80&w=1974&auto=format&fit=crop`}
          alt={evento.titulo}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          className="object-cover transition-transform duration-500 group-hover:scale-110"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-light via-navy-light/30 to-transparent" />

        {/* Date Badge */}
        <div className="absolute top-4 left-4 flex flex-col items-center justify-center w-20 h-20 bg-white/10 backdrop-blur-lg rounded-2xl border border-white/20">
          <span className="text-3xl font-extrabold text-off-white leading-none">{dia}</span>
          <span className="text-sm font-bold text-orange tracking-widest">{mes}</span>
        </div>

        {/* Status Badge */}
        <div className={`absolute top-4 right-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-bold border backdrop-blur-lg ${statusInfo.className}`}>
          {statusInfo.icon}
          <span>{statusInfo.text}</span>
        </div>
      </div>

      {/* Content Section */}
      <div className="flex flex-col flex-grow p-6">
        {/* Categories */}
        <div className="flex flex-wrap gap-2 mb-4">
          {evento.categorias.slice(0, 3).map((cat) => (
            <span key={cat.id} className="px-3 py-1 text-sm font-semibold bg-navy-medium text-slate-light rounded-md">
              {cat.distancia}
            </span>
          ))}
        </div>

        {/* Title */}
        <h3 className="text-xl font-bold text-off-white leading-tight line-clamp-2 mb-3 flex-grow group-hover:text-orange transition-colors">
          {evento.titulo}
        </h3>

        {/* Location */}
        <div className="flex items-center gap-2 text-base text-slate-dark mb-5">
          <MapPin className="w-5 h-5 flex-shrink-0" />
          <span>{evento.cidade}, {evento.estado}</span>
        </div>

        <div className="mt-auto pt-5 border-t border-navy-medium">
          <div className="flex items-center justify-between">
            {/* Price */}
            <div>
              <p className="text-sm text-slate-dark">A partir de</p>
              <p className="text-3xl font-extrabold text-off-white">
                {precoMinimo ? precoMinimo.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : 'Consulte'}
              </p>
            </div>

            {/* CTA */}
            <div className="bg-orange text-white font-bold text-lg py-3 px-6 rounded-lg flex items-center gap-2 transition-all duration-300 group-hover:gap-3">
              <span>Inscrever</span>
              <ArrowRight className="w-6 h-6 transition-transform duration-300 group-hover:translate-x-1" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
