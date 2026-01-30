"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { Calendar, MapPin, CheckCircle, AlertCircle, Clock } from 'lucide-react';

// Interfaces from the original file to maintain type compatibility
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

export interface Evento {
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

interface EventCardProps {
  evento: Evento;
}

/**
 * Formats an ISO date string to "dd/mm/yyyy" format for Brazilian locale.
 * Includes timezone:'UTC' to prevent off-by-one day errors.
 */
function formatarData(dataISO: string): string {
  if (!dataISO) return '';
  try {
    const data = new Date(dataISO);
    return data.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      timeZone: 'UTC', 
    });
  } catch (error) {
    console.error("Invalid date:", dataISO);
    return 'Data inválida';
  }
}

export default function EventCard({ evento }: EventCardProps) {
  const router = useRouter();

  /**
   * Renders the action button based on the event's status.
   */
  const renderBotao = () => {
    switch (evento.status) {
      case 'INSCRICOES_ABERTAS':
      case 'PUBLICADO':
        return (
          <div className="w-full h-12 bg-orange-500 hover:bg-orange-600 text-white font-semibold rounded-lg flex items-center justify-center gap-2 transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 mt-4">
            <CheckCircle className="h-5 w-5" />
            Inscrições abertas
          </div>
        );
      
      case 'INSCRICOES_ENCERRADAS':
        return (
          <div className="w-full h-12 bg-gray-400 text-gray-100 font-semibold rounded-lg flex items-center justify-center gap-2 mt-4 cursor-not-allowed">
            <AlertCircle className="h-5 w-5" />
            Inscrições esgotadas
          </div>
        );
      
      case 'RASCUNHO':
        return (
          <div className="w-full h-12 bg-blue-500 text-white font-semibold rounded-lg flex items-center justify-center gap-2 mt-4 cursor-not-allowed">
            <Clock className="h-5 w-5" />
            Em breve
          </div>
        );
      
      default:
        return (
          <div className="w-full h-12 bg-gray-500 hover:bg-gray-600 text-white font-semibold rounded-lg flex items-center justify-center gap-2 transition-all duration-200 hover:shadow-md hover:-translate-y-0.5 mt-4">
            Ver detalhes
          </div>
        );
    }
  };

  const handleCardClick = () => {
    router.push(`/evento/${evento.slug}`);
  };

  /**
   * Renders the event image or a placeholder if no image is available.
   */
  const renderImagem = () => {
    if (evento.imagemCapa) {
      return (
        <Image
          src={evento.imagemCapa}
          alt={evento.titulo}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
          className="w-full h-full object-cover object-center"
        />
      );
    }
    // Placeholder with gradient and first letter as per design instructions
    return (
      <div className="w-full h-full bg-gradient-to-br from-orange-400 to-orange-600 flex items-center justify-center">
        <span className="text-white text-6xl font-bold opacity-20 select-none">
          {evento.titulo.charAt(0).toUpperCase()}
        </span>
      </div>
    );
  }

  return (
    <div
      className="bg-white rounded-2xl shadow-lg overflow-hidden transition-all duration-300 hover:shadow-xl hover:-translate-y-1 cursor-pointer flex flex-col"
      onClick={handleCardClick}
      role="link"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && handleCardClick()}
    >
      {/* Image Container */}
      <div className="relative h-48 bg-gray-200 overflow-hidden">
        {renderImagem()}
      </div>
      
      {/* Content Area */}
      <div className="p-6 flex flex-col flex-1">
        <div className="space-y-3 flex-1">
            <h3 className="text-xl font-bold text-gray-900 leading-tight line-clamp-2" title={evento.titulo}>
              {evento.titulo}
            </h3>
            
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <Calendar className="h-4 w-4 text-gray-500 flex-shrink-0" />
              <span>
                {formatarData(evento.dataEvento)} - {evento.horarioLargada}
              </span>
            </div>
            
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <MapPin className="h-4 w-4 text-gray-500 flex-shrink-0" />
              <span className="line-clamp-1" title={`${evento.cidade} - ${evento.estado}`}>
                {evento.cidade} - {evento.estado}
              </span>
            </div>
        </div>
        
        {/* Action Button - pushed to the bottom */}
        {renderBotao()}
      </div>
    </div>
  );
}