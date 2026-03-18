import Link from "next/link";
import { Ticket } from "lucide-react";

const statusStyles: Record<string, { label: string; bg: string; canRegister: boolean }> = {
    PRE_VENDA: { label: "Pré-Venda", bg: "bg-purple-500", canRegister: true },
    INSCRICOES_ABERTAS: { label: "Inscrições Abertas", bg: "bg-emerald-500", canRegister: true },
    ULTIMAS_UNIDADES: { label: "Últimas Vagas", bg: "bg-orange-500", canRegister: true },
};

const defaultStatus = { label: "Indisponível", bg: "bg-gray-500", canRegister: false };

interface EventSidebarProps {
    eventoSlug: string;
    tituloEvento: string;
    eventoStatus: string;
    vagas: { total: number; ocupadas: number };
    possuiKit: boolean;
}

export function EventSidebar({
    eventoSlug,
    tituloEvento,
    eventoStatus,
    vagas,
    possuiKit,
}: EventSidebarProps) {

    const status = statusStyles[eventoStatus] ?? defaultStatus;
    const whatsappUrl = `https://wa.me/556182007257?text=${encodeURIComponent(`Olá, Gostaria de entender melhor sobre a ${tituloEvento}`)}`;

    return (
        <div className="relative space-y-6">
            {/* Sticky Container */}
            <div className="bg-white rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-100 overflow-hidden sticky top-6">

                {/* Header - Status */}
                <div className={`px-6 py-3 ${status.canRegister ? 'bg-slate-900' : status.bg} flex items-center justify-between`}>
                    <div className="flex items-center gap-2">
                        {status.canRegister && (
                            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.6)]" />
                        )}
                        <span className="text-white font-semibold text-sm tracking-wide">
                            {status.label}
                        </span>
                    </div>
                    </div>

                <div className="p-6 md:p-8">
                    {/* CTA Button */}
                    <div>
                        {status.canRegister ? (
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
                                {status.label}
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
