"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { Calendar, MapPin, ArrowRight, CheckCircle, XCircle, Clock, Flame, Users } from 'lucide-react';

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
  horarioLargada?: string | null;
  cidade: string;
  estado: string;
  imagemCapa: string | null;
  cardImagemUrl?: string | null;
  bannerImagemUrl?: string | null;
  kitImagemUrl?: string | null;
  destaque?: boolean;
  status: string;
  categorias: Categoria[];
  lotes: Lote[];
}

interface EventCardProps {
  evento: Evento;
}

// Helper to format date
function formatarData(dataISO: string): { dia: string; mes: string; dataCompleta: string } {
  if (!dataISO) return { dia: '??', mes: '???', dataCompleta: '??/??/????' };
  try {
    const data = new Date(dataISO);
    const dia = data.toLocaleDateString('pt-BR', { day: '2-digit', timeZone: 'UTC' });
    const mes = data.toLocaleDateString('pt-BR', { month: 'short', timeZone: 'UTC' }).replace('.', '').toUpperCase();
    const dataCompleta = data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
    return { dia, mes, dataCompleta };
  } catch (error) {
    return { dia: '??', mes: '???', dataCompleta: '??/??/????' };
  }
}

export default function EventCard({ evento }: EventCardProps) {
  const router = useRouter();

  const { dia, mes, dataCompleta } = formatarData(evento.dataEvento);

  const getStatusInfo = () => {
    switch (evento.status) {
      // Inscrições Abertas
      case 'PRE_VENDA':
        return {
          text: 'Pré-Venda',
          icon: <CheckCircle className="w-3.5 h-3.5" />,
          className: 'bg-gradient-to-r from-purple-500 to-violet-400 text-white shadow-lg shadow-purple-500/30',
          pulse: true,
          ctaEnabled: true,
        };
      case 'INSCRICOES_ABERTAS':
        return {
          text: 'Inscrições Abertas',
          icon: <CheckCircle className="w-3.5 h-3.5" />,
          className: 'bg-gradient-to-r from-emerald-500 to-green-400 text-white shadow-lg shadow-emerald-500/30',
          pulse: true,
          ctaEnabled: true,
        };
      case 'ULTIMAS_UNIDADES':
        return {
          text: 'Últimas Unidades',
          icon: <CheckCircle className="w-3.5 h-3.5" />,
          className: 'bg-gradient-to-r from-amber-500 to-orange-400 text-white shadow-lg shadow-amber-500/30',
          pulse: true,
          ctaEnabled: true,
        };
      // Inscrições Fechadas
      case 'INSCRICOES_ESGOTADAS':
        return {
          text: 'Esgotado',
          icon: <XCircle className="w-3.5 h-3.5" />,
          className: 'bg-gradient-to-r from-red-600 to-red-500 text-white shadow-lg shadow-red-500/30',
          pulse: false,
          ctaEnabled: false,
        };
      case 'INSCRICOES_CANCELADAS':
        return {
          text: 'Cancelado',
          icon: <XCircle className="w-3.5 h-3.5" />,
          className: 'bg-gradient-to-r from-slate-600 to-slate-500 text-white shadow-lg shadow-slate-500/30',
          pulse: false,
          ctaEnabled: false,
        };
      case 'EM_BREVE':
      default:
        return {
          text: 'Em Breve',
          icon: <Clock className="w-3.5 h-3.5" />,
          className: 'bg-gradient-to-r from-sky-500 to-blue-400 text-white shadow-lg shadow-sky-500/30',
          pulse: false,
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
    router.push(`/eventos/${evento.slug}`);
  };

  return (
    <div
      className="group relative flex flex-col rounded-3xl overflow-hidden cursor-pointer transition-all duration-500 hover:-translate-y-3 hover:scale-[1.02]"
      onClick={handleCardClick}
      role="link"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && handleCardClick()}
    >
      {/* Glow Effect Background */}
      <div className="absolute -inset-0.5 bg-gradient-to-r from-orange via-orange/50 to-orange rounded-3xl opacity-0 group-hover:opacity-100 blur-xl transition-all duration-500 group-hover:duration-200" />

      {/* Card Container */}
      <div className="relative flex flex-col h-full bg-white rounded-3xl overflow-hidden border border-slate-200 shadow-[0_4px_24px_rgba(0,0,0,0.12)] group-hover:border-orange/30 group-hover:shadow-[0_8px_32px_rgba(0,0,0,0.18)] transition-all duration-300">

        {/* Image Section */}
        <div className="relative h-60 w-full overflow-hidden">
          {/* Usa img normal para URLs dinâmicas (R2) para evitar restrições de domínio */}
          {evento.cardImagemUrl ? (
            <img
              src={evento.cardImagemUrl}
              alt={evento.titulo}
              className="absolute inset-0 w-full h-full object-cover transition-all duration-700 group-hover:scale-110 group-hover:brightness-110 z-0"
              onError={(e) => {
                console.log('Erro ao carregar imagem:', evento.cardImagemUrl);
              }}
              onLoad={() => {
                console.log('Imagem carregada com sucesso!');
              }}
            />
          ) : (
            <Image
              src={evento.imagemCapa || `https://plus.unsplash.com/premium_photo-1674605365723-15e6749630f4?q=80&w=687&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D`}
              alt={evento.titulo}
              fill
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
              className="object-cover transition-all duration-700 group-hover:scale-110 group-hover:brightness-110"
            />
          )}

          {/* Gradient Overlays */}
          <div className="absolute inset-0 bg-gradient-to-t from-navy-dark via-navy-dark/50 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-br from-orange/10 via-transparent to-purple-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

          {/* Date Badge - Redesigned */}
          <div className="absolute top-4 left-4 flex items-center gap-3">
            <div className="relative">
              <div className="absolute inset-0 bg-orange/20 blur-xl rounded-full" />
              <div className="relative flex flex-col items-center justify-center w-16 h-16 bg-gradient-to-br from-navy-dark/90 to-navy-medium/90 backdrop-blur-xl rounded-2xl border border-white/10 shadow-2xl">
                <span className="text-2xl font-black text-white leading-none">{dia}</span>
                <span className="text-[10px] font-bold text-orange tracking-widest uppercase">{mes}</span>
              </div>
            </div>
          </div>

          {/* Status Badge - Enhanced */}
          <div className={`absolute top-4 right-4 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold ${statusInfo.className}`}>
            {statusInfo.pulse && (
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
              </span>
            )}
            {statusInfo.icon}
            <span>{statusInfo.text}</span>
          </div>

          {/* Bottom Image Info */}
          <div className="absolute bottom-0 left-0 right-0 p-5">
            <div className="flex items-center gap-2 text-white/80 text-sm">
              <MapPin className="w-4 h-4 text-orange" />
              <span className="font-medium">{evento.cidade}, {evento.estado}</span>
            </div>
          </div>
        </div>

        {/* Content Section */}
        <div className="flex flex-col flex-grow p-5 pt-4">
          {/* Categories as Pills */}
          <div className="flex flex-wrap gap-2 mb-4">
            {evento.categorias.slice(0, 3).map((cat, index) => (
              <span
                key={cat.id}
                className="px-3 py-1 text-xs font-bold bg-slate-100 text-slate-600 rounded-full border border-slate-200"
              >
                {cat.distancia}
              </span>
            ))}
            {evento.categorias.length > 3 && (
              <span className="px-3 py-1 text-xs font-bold bg-orange/10 text-orange rounded-full border border-orange/20">
                +{evento.categorias.length - 3}
              </span>
            )}
          </div>

          {/* Title */}
          <h3 className="text-lg font-bold text-slate-800 leading-snug line-clamp-2 group-hover:text-orange transition-colors duration-300">
            {evento.titulo}
          </h3>

          {/* Date, time and location */}
          <div className="mt-2 mb-auto flex flex-col gap-1">
            <div className="flex items-center gap-1.5 text-sm text-slate-500">
              <Calendar className="w-3.5 h-3.5 text-orange shrink-0" />
              <span>{dataCompleta}{evento.horarioLargada ? ` - ${evento.horarioLargada}` : ''}</span>
            </div>
            <div className="flex items-center gap-1.5 text-sm text-slate-500">
              <MapPin className="w-3.5 h-3.5 text-orange shrink-0" />
              <span>{evento.cidade} - {evento.estado}</span>
            </div>
          </div>

          {/* Divider with gradient */}
          <div className="my-4 h-px bg-gradient-to-r from-transparent via-slate-200 to-transparent" />

          {/* Footer: Price and CTA */}
          <div className="flex items-end justify-between gap-4">
            {/* Price */}
            <div>
              <p className="text-xs text-slate-400 uppercase tracking-wider mb-1">A partir de</p>
              <div className="flex items-baseline gap-1">
                <span className="text-sm text-slate-500">R$</span>
                <span className="text-2xl font-black text-slate-800">
                  {precoMinimo ? precoMinimo.toLocaleString('pt-BR', { minimumFractionDigits: 0 }) : '--'}
                </span>
              </div>
            </div>

            {/* CTA Button */}
            <button
              className="relative overflow-hidden flex items-center gap-2 bg-gradient-to-r from-orange to-orange/80 text-slate-900 font-bold text-sm py-3 px-5 rounded-xl transition-all duration-300 group-hover:shadow-lg group-hover:shadow-orange/40 group-hover:scale-105"
              onClick={(e) => {
                e.stopPropagation();
                handleCardClick();
              }}
            >
              <span className="relative z-10">Inscrever</span>
              <ArrowRight className="relative z-10 w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
              <div className="absolute inset-0 bg-gradient-to-r from-orange via-amber-500 to-orange bg-[length:200%_100%] opacity-0 group-hover:opacity-100 group-hover:animate-pulse transition-opacity" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
