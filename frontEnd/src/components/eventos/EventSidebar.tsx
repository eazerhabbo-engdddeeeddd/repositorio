import Link from "next/link";
import { Ticket } from "lucide-react";

const statusStyles: Record<string, { label: string; bg: string; text: string; dot: string; canRegister: boolean }> = {
    PRE_VENDA: { label: "Pré-Venda", bg: "bg-purple-50", text: "text-purple-700", dot: "bg-purple-500", canRegister: true },
    INSCRICOES_ABERTAS: { label: "Inscrições Abertas", bg: "bg-emerald-50", text: "text-emerald-700", dot: "bg-emerald-500", canRegister: true },
    ULTIMAS_UNIDADES: { label: "Últimas Vagas", bg: "bg-amber-50", text: "text-amber-700", dot: "bg-amber-500", canRegister: true },
};

const defaultStatus = { label: "Indisponível", bg: "bg-gray-100", text: "text-gray-500", dot: "bg-gray-400", canRegister: false };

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
            <div className="bg-white rounded-3xl shadow-[0_20px_60px_-15px_rgba(0,0,0,0.1)] border border-slate-100 overflow-hidden sticky top-28 transform transition-all duration-500 hover:shadow-[0_30px_70px_-15px_rgba(0,0,0,0.15)] hover:-translate-y-1">

                {/* Header Graphic */}
                <div className="h-2 bg-gradient-to-r from-[#274BB5] via-[#60A5FA] to-[#274BB5]" />

                <div className="p-8 flex flex-col items-center text-center">
                    {/* Status Indicator (Centered & Premium Typography) */}
                    <div className="mb-8">
                        <span className={`text-xs font-bold uppercase tracking-[0.25em] ${status.text} border-b border-transparent ${status.canRegister ? 'border-b-emerald-200' : 'border-b-slate-200'} pb-1`}>
                            {status.label}
                        </span>
                    </div>

                    <h3 className="text-2xl font-bold text-slate-900 mb-4">Garanta sua vaga</h3>
                    <p className="text-slate-500 text-sm mb-10 leading-relaxed px-2">Selecione sua categoria e distância preferida na próxima etapa.</p>

                    {/* CTA Button */}
                    <div className="relative group w-full">
                        {status.canRegister && (
                            <div className="absolute -inset-1 bg-gradient-to-r from-[#274BB5] to-[#60A5FA] rounded-2xl blur opacity-20 group-hover:opacity-40 transition duration-500" />
                        )}
                        {status.canRegister ? (
                            <Link
                                href={`/eventos/${eventoSlug}/inscricao`}
                                className="relative w-full flex items-center justify-center gap-3 px-4 py-4 bg-[#274BB5] hover:bg-[#1C3A94] text-white font-semibold text-lg rounded-xl transition-all transform active:scale-[0.98]"
                            >
                                <span>Inscrever-se</span>
                                <Ticket className="w-5 h-5 group-hover:rotate-12 transition-transform shrink-0" />
                            </Link>
                        ) : (
                            <button
                                disabled
                                className="relative w-full flex items-center justify-center gap-2 px-4 py-4 bg-slate-100 text-slate-400 font-semibold text-lg rounded-xl cursor-not-allowed border border-slate-200"
                            >
                                {status.label}
                            </button>
                        )}
                    </div>
                </div>

                <div className="bg-slate-50/80 backdrop-blur-sm p-6 border-t border-slate-100 flex items-center justify-center gap-3">
                    <p className="text-xs text-slate-500 font-medium">
                        Dúvidas? <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="font-bold text-slate-900 hover:text-[#274BB5] transition-colors underline decoration-slate-300 underline-offset-4">Falar com organizador</a>
                    </p>
                </div>
            </div>
        </div>
    );
}
