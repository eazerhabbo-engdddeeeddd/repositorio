import Link from "next/link";
import { Ticket } from "lucide-react";

interface EventSidebarProps {
    eventoSlug: string;
    tituloEvento: string;
    statusEvento: { label: string; color: string; canRegister: boolean } | null;
    vagas: { total: number; ocupadas: number };
    possuiKit: boolean;
}

export function EventSidebar({
    eventoSlug,
    tituloEvento,
    statusEvento,
    vagas,
    possuiKit,
}: EventSidebarProps) {

    const whatsappUrl = `https://wa.me/5561982007257?text=${encodeURIComponent(`Olá, Gostaria de entender melhor sobre a ${tituloEvento}`)}`;

    return (
        <div className="relative space-y-6">
            {/* Sticky Container */}
            <div className="bg-white rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-100 overflow-hidden sticky top-6">

                {/* Header - Status */}
                {statusEvento && (
                    <div className={`px-6 py-3 ${statusEvento.canRegister ? 'bg-slate-900' : statusEvento.color} flex items-center justify-between`}>
                        <div className="flex items-center gap-2">
                            {statusEvento.canRegister && (
                                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.6)]" />
                            )}
                            <span className="text-white font-semibold text-sm tracking-wide">
                                {statusEvento.label}
                            </span>
                        </div>
                        </div>
                )}

                <div className="p-6 md:p-8">
                    {/* CTA Button */}
                    <div>
                        {statusEvento?.canRegister ? (
                            <Link
                                href={`/eventos/${eventoSlug}/inscricao`}
                                className="group w-full flex items-center justify-center gap-3 px-6 py-4 bg-[#ed7424] hover:bg-[#d66215] text-white font-bold text-lg rounded-xl shadow-lg shadow-orange-500/25 hover:shadow-orange-500/40 transition-all transform hover:-translate-y-0.5 active:translate-y-0"
                            >
                                <span>Inscreva-se</span>
                                <Ticket className="w-5 h-5 group-hover:rotate-12 transition-transform" />
                            </Link>
                        ) : (
                            <button
                                disabled
                                className="w-full flex items-center justify-center gap-2 px-6 py-4 bg-slate-100 text-slate-400 font-bold text-lg rounded-xl cursor-not-allowed border border-slate-200"
                            >
                                {statusEvento?.label || "Indisponível"}
                            </button>
                        )}
                    </div>
                </div>

                {/* Support Link */}
                <div className="bg-slate-50 p-4 border-t border-slate-100 text-center">
                    <p className="text-xs text-slate-500">
                        Dúvidas? <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-slate-700 hover:text-[#ed7424] transition-colors underline decoration-slate-300 underline-offset-2">Falar com o organizador</a>
                    </p>
                </div>
            </div>
        </div>
    );
}
