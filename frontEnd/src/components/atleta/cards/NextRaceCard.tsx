import { Calendar, ChevronRight, MapPin } from "lucide-react";
import Link from "next/link";
import React from "react";
import { InscricaoAtletaDTO } from "@/types/atleta";
import { formatDateShort } from "@/lib/format";

interface NextRaceCardProps {
    inscricao: InscricaoAtletaDTO;
}

export function NextRaceCard({ inscricao }: NextRaceCardProps) {
    const { evento, categoria, numero } = inscricao;
    const dateInfo = formatDateShort(evento.dataEvento);
    const [dia, mes] = dateInfo.split(" "); // Ex: "15 OUT"

    return (
        <div className="group flex flex-col sm:flex-row items-center gap-5 p-5 bg-white border border-slate-200 shadow-sm rounded-xl hover:border-slate-300 hover:shadow-md transition-all">
            {/* Thumbnail do evento */}
            <div className="w-16 h-16 flex-shrink-0 rounded-lg overflow-hidden border border-slate-100 bg-slate-50">
                {evento.cardImagemUrl ? (
                    <img src={evento.cardImagemUrl} alt={evento.titulo} className="w-full h-full object-cover" />
                ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center text-center bg-slate-50">
                        <span className="text-xl font-black text-slate-800 leading-none">{dia}</span>
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wide mt-0.5">{mes}</span>
                    </div>
                )}
            </div>

            <div className="flex-1 w-full text-center sm:text-left">
                <p className="text-xs font-semibold text-[#ed7424] mb-1">PRÓXIMO EVENTO</p>
                <h3 className="text-base font-bold text-slate-900 leading-tight mb-2 group-hover:text-[#ed7424] transition-colors line-clamp-1">{evento.titulo}</h3>

                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 sm:gap-4 text-xs text-slate-500 font-medium">
                    <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>{dia} {mes}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5" />
                        <span className="truncate max-w-[120px]">{evento.cidade} - {evento.estado}</span>
                    </div>
                    <div className="flex items-center gap-1.5 bg-slate-100 px-2 py-0.5 rounded-md text-slate-600">
                        <span className="truncate max-w-[80px]">{categoria.nome}</span>
                    </div>
                    {numero && (
                        <div className="flex items-center gap-1.5 bg-[#ed7424]/10 px-2 py-0.5 rounded-md text-[#ed7424]">
                            <span>Nº {numero}</span>
                        </div>
                    )}
                </div>
            </div>

            <div className="w-full sm:w-auto mt-2 sm:mt-0 flex flex-col items-center sm:items-end">
                <Link
                    href={`/atleta/inscricoes/${inscricao.id}`}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-slate-900 border border-transparent hover:bg-slate-800 text-white rounded-lg text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ed7424] focus-visible:ring-offset-2"
                >
                    Ver Ingresso
                    <ChevronRight className="w-4 h-4 ml-1 opacity-70" />
                </Link>
            </div>
        </div>
    );
}

export function NextRaceSkeleton() {
    return (
        <div className="flex flex-col sm:flex-row items-center gap-5 p-5 bg-white border border-slate-100 rounded-xl animate-pulse">
            <div className="w-16 h-16 bg-slate-100 rounded-lg flex-shrink-0" />
            <div className="flex-1 w-full flex flex-col gap-2">
                <div className="h-4 w-24 bg-slate-100 rounded" />
                <div className="h-6 w-3/4 bg-slate-200 rounded" />
                <div className="flex gap-3">
                    <div className="h-5 w-24 bg-slate-100 rounded" />
                    <div className="h-5 w-20 bg-slate-100 rounded" />
                </div>
            </div>
            <div className="w-full sm:w-32 h-10 bg-slate-100 rounded-lg mt-2 sm:mt-0" />
        </div>
    );
}
