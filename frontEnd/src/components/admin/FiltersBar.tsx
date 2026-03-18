import { Search, Filter, X, SlidersHorizontal, ChevronDown } from "lucide-react";
import { useState, useRef, useEffect } from "react";

interface Option {
    id: string;
    label: string;
}

export function FiltersBar({
    busca,
    setBusca,
    filtroId,
    setFiltroId,
    opcoesFiltro,
    placeholderBusca = "Buscar...",
    filtroLabelPadrao = "Todos"
}: {
    busca: string;
    setBusca: (v: string) => void;
    filtroId: string;
    setFiltroId: (v: string) => void;
    opcoesFiltro: Option[];
    placeholderBusca?: string;
    filtroLabelPadrao?: string;
}) {
    const [aberto, setAberto] = useState(false);
    const ref = useRef<HTMLDivElement>(null);

    useEffect(() => {
        function handler(e: MouseEvent) {
            if (ref.current && !ref.current.contains(e.target as Node)) setAberto(false);
        }
        document.addEventListener("mousedown", handler);
        return () => document.removeEventListener("mousedown", handler);
    }, []);

    const labelAtual = filtroId ? (opcoesFiltro.find(o => o.id === filtroId)?.label || filtroLabelPadrao) : filtroLabelPadrao;

    return (
        <div className="bg-white border border-slate-200/60 p-3 rounded-2xl flex flex-col md:flex-row items-center gap-3 shadow-sm mb-6 sticky top-4 z-40">

            {/* Busca Principal */}
            <div className="relative flex-1 w-full">
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                    type="text"
                    value={busca}
                    onChange={e => setBusca(e.target.value)}
                    placeholder={placeholderBusca}
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50/50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#ed7424]/20 focus:border-[#ed7424] focus:bg-white transition-all"
                />
                {busca && (
                    <button onClick={() => setBusca("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                        <X className="w-3.5 h-3.5" />
                    </button>
                )}
            </div>

            {/* Select Evento */}
            <div className="flex items-center gap-2 sm:gap-3 w-full md:w-auto">
                <div ref={ref} className="relative w-full md:min-w-[220px]">
                    <button
                        onClick={() => setAberto(!aberto)}
                        className={`w-full flex items-center justify-between px-4 py-2.5 bg-white border rounded-xl text-sm font-medium transition-all ${aberto ? "border-[#ed7424] ring-1 ring-[#ed7424]" : filtroId ? "border-[#ed7424]/50" : "border-slate-200 hover:border-slate-300"
                            }`}
                    >
                        <div className="flex items-center gap-2 overflow-hidden mr-2">
                            <Filter className={`w-3.5 h-3.5 shrink-0 ${filtroId ? "text-[#ed7424]" : "text-slate-400"}`} />
                            <span className={`truncate ${filtroId ? "text-[#ed7424]" : "text-slate-700"}`}>{labelAtual}</span>
                        </div>
                        <ChevronDown className={`w-3.5 h-3.5 shrink-0 transition-transform ${aberto ? "rotate-180 text-[#ed7424]" : "text-slate-400"}`} />
                    </button>

                    {aberto && (
                        <div className="absolute right-0 top-full mt-2 w-full min-w-[240px] bg-white border border-slate-200 rounded-2xl shadow-xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-100 p-1.5">
                            <button
                                onClick={() => { setFiltroId(""); setAberto(false); }}
                                className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors text-left ${!filtroId ? "bg-[#ed7424]/10 text-[#ed7424] font-semibold" : "text-slate-700 hover:bg-slate-50"
                                    }`}
                            >
                                <span className={!filtroId ? "" : "pl-3.5"}>Todos os eventos</span>
                            </button>
                            {opcoesFiltro.length > 0 && <div className="mx-2 my-1.5 border-t border-slate-100" />}
                            <div className="max-h-60 overflow-y-auto pr-1">
                                {opcoesFiltro.map((e) => (
                                    <button
                                        key={e.id}
                                        onClick={() => { setFiltroId(e.id); setAberto(false); }}
                                        className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors text-left ${filtroId === e.id ? "bg-[#ed7424]/10 text-[#ed7424] font-semibold" : "text-slate-700 hover:bg-slate-50"
                                            }`}
                                    >
                                        {filtroId === e.id && <span className="w-1.5 h-1.5 rounded-full bg-[#ed7424] shrink-0" />}
                                        <span className={`truncate ${filtroId === e.id ? "" : "pl-3.5"}`}>{e.label}</span>
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                </div>

                {/* Botão extra (Filtros Avançados / Decorativo para UI Rica) */}
                <button
                    className="shrink-0 w-10.5 h-10.5 flex items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:text-slate-800 hover:bg-slate-50 hover:border-slate-300 transition-colors"
                    title="Filtros avançados (Em breve)"
                >
                    <SlidersHorizontal className="w-4 h-4" />
                </button>
            </div>

        </div>
    );
}
