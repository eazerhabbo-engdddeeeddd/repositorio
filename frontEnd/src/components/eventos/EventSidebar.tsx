import Link from "next/link";
import { Ticket, AlertCircle, CheckCircle, Info } from "lucide-react";

interface Lote {
    id: string;
    nome: string;
    valor: number;
    valorPcd: number | null;
    dataInicio: string;
    dataFim: string;
    quantidadeTotal: number | null;
    quantidadeVendida: number;
    status: string;
}

interface EventSidebarProps {
    eventoSlug: string;
    tituloEvento: string;
    lotes: Lote[];
    statusEvento: { label: string; color: string; canRegister: boolean } | null;
    loteAtivo: Lote | null;
    vagas: { total: number; ocupadas: number };
    possuiKit: boolean;
}

export function EventSidebar({
    eventoSlug,
    tituloEvento,
    lotes,
    statusEvento,
    loteAtivo,
    vagas,
    possuiKit,
}: EventSidebarProps) {

    const whatsappUrl = `https://wa.me/5561982007257?text=${encodeURIComponent(`Olá, Gostaria de entender melhor sobre a ${tituloEvento}`)}`;

    // Logic to determine lot display helper
    const isLoteEsgotado = (lote: Lote) =>
        lote.quantidadeTotal && lote.quantidadeVendida >= lote.quantidadeTotal;

    // Format currency
    const formatCurrency = (val: number) =>
        new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(val / 100);

    // Format Date simple
    const formatDateSimple = (dateStr: string) => {
        const d = new Date(dateStr);
        return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
    };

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
                        {loteAtivo && (
                            <span className="text-xs font-medium text-slate-300 bg-white/10 px-2 py-0.5 rounded-full border border-white/5">
                                Lote Atual
                            </span>
                        )}
                    </div>
                )}

                <div className="p-6 md:p-8">
                    {/* Price Section */}
                    <div className="mb-8 text-center">
                        {loteAtivo ? (
                            <>
                                <p className="text-slate-500 font-medium text-sm mb-1 uppercase tracking-wider">{loteAtivo.nome}</p>
                                <div className="flex items-center justify-center gap-1">
                                    <span className="text-xl text-slate-400 font-medium mt-1">R$</span>
                                    <span className="text-5xl font-extrabold text-slate-900 tracking-tight">
                                        {Math.floor(loteAtivo.valor / 100)}
                                    </span>
                                    <span className="flex flex-col items-start text-xs font-bold text-slate-900 mt-2">
                                        <span>,{(loteAtivo.valor % 100).toString().padStart(2, '0')}</span>
                                    </span>
                                </div>
                                {loteAtivo.valorPcd && (
                                    <p className="text-xs text-emerald-600 font-semibold bg-emerald-50 inline-block px-2 py-1 rounded-md mt-2">
                                        PCD: {formatCurrency(loteAtivo.valorPcd)}
                                    </p>
                                )}
                                <p className="text-xs text-slate-400 mt-4">
                                    Válido até {formatDateSimple(loteAtivo.dataFim)}
                                </p>
                            </>
                        ) : (
                            <div className="py-6">
                                <p className="text-slate-400 font-medium">Nenhum lote disponível no momento</p>
                            </div>
                        )}
                    </div>

                    {/* CTA Button */}
                    <div className="mb-6">
                        {statusEvento?.canRegister && loteAtivo ? (
                            <Link
                                href={`/eventos/${eventoSlug}/inscricao`}
                                className="group w-full flex items-center justify-center gap-3 px-6 py-4 bg-[#ed7424] hover:bg-[#d66215] text-white font-bold text-lg rounded-xl shadow-lg shadow-orange-500/25 hover:shadow-orange-500/40 transition-all transform hover:-translate-y-0.5 active:translate-y-0"
                            >
                                <span>Inscrever-se Agora</span>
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

                        {/* Kit Warning */}
                        {possuiKit && (
                            <div className="mt-4 flex items-center justify-center gap-2 text-sm text-emerald-600 font-medium bg-emerald-50/50 py-2 rounded-lg border border-emerald-100/50">
                                <CheckCircle className="w-4 h-4" />
                                <span>Kit Atleta Incluso</span>
                            </div>
                        )}
                    </div>

                    <div className="w-full h-px bg-slate-100 mb-6" />

                    {/* Lotes List (Timeline) */}
                    <div className="space-y-4">
                        <div className="flex items-center gap-2 mb-2">
                            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Histórico de Lotes</h3>
                        </div>

                        <div className="space-y-3 relative">
                            {/* Vertical line connecting lots, purely decorative */}
                            <div className="absolute left-[15px] top-2 bottom-2 w-0.5 bg-slate-100" />

                            {lotes.map((lote) => {
                                const agora = new Date();
                                const inicio = new Date(lote.dataInicio);
                                const fim = new Date(lote.dataFim);
                                const isActive = lote.status === "ATIVO" && agora >= inicio && agora <= fim;
                                const isSoldOut = isLoteEsgotado(lote);
                                const isFuture = agora < inicio;

                                let statusColor = "bg-slate-200 border-slate-300"; // Default/Past
                                let textColor = "text-slate-400";

                                if (isActive) {
                                    statusColor = "bg-[#ed7424] border-[#ed7424] shadow-[0_0_0_3px_rgba(237,116,36,0.2)]";
                                    textColor = "text-slate-900";
                                } else if (isFuture) {
                                    statusColor = "bg-blue-100 border-blue-200";
                                    textColor = "text-slate-500";
                                }

                                return (
                                    <div key={lote.id} className="relative flex items-center gap-4 group">
                                        {/* Dot indicator */}
                                        <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 border-2 z-10 transition-colors ${statusColor} bg-white`}>
                                            {isActive ? (
                                                <div className="w-2.5 h-2.5 bg-[#ed7424] rounded-full" />
                                            ) : isSoldOut ? (
                                                <div className="w-2.5 h-2.5 bg-slate-300 rounded-full" />
                                            ) : (
                                                <div className="w-2 h-2 rounded-full bg-slate-200" />
                                            )}
                                        </div>

                                        <div className="flex-1">
                                            <div className="flex justify-between items-center">
                                                <span className={`text-sm font-semibold transition-colors ${textColor}`}>
                                                    {lote.nome}
                                                </span>
                                                <span className={`text-sm font-bold ${isActive ? 'text-[#ed7424]' : 'text-slate-400'}`}>
                                                    {formatCurrency(lote.valor)}
                                                </span>
                                            </div>
                                            {(isActive || isFuture) && !isSoldOut && (
                                                <span className="text-xs text-slate-400">
                                                    até {formatDateSimple(lote.dataFim)}
                                                </span>
                                            )}
                                            {isSoldOut && (
                                                <span className="text-[10px] font-bold text-red-500 bg-red-50 px-2 py-0.5 rounded-full uppercase tracking-wide">
                                                    Esgotado
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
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
