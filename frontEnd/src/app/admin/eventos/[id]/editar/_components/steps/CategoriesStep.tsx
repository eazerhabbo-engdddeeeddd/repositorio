"use client";

import { Check, Users, TrendingUp } from "lucide-react";
import type { Modalidade } from "../../page";

interface Props {
    modalidades: Modalidade[];
    setModalidades: React.Dispatch<React.SetStateAction<Modalidade[]>>;
}

const tipoLabel: Record<string, string> = {
    UNISSEX: "Unissex",
    SENIOR: "60+",
    PCD: "PCD",
};

const distanciaConfig: Record<string, { color: string; label: string; border: string; bg: string }> = {
    "2.5KM": { color: "text-emerald-700", label: "2,5 KM", border: "border-emerald-200", bg: "bg-emerald-50" },
    "5KM": { color: "text-blue-700", label: "5 KM", border: "border-blue-200", bg: "bg-blue-50" },
    "10KM": { color: "text-purple-700", label: "10 KM", border: "border-purple-200", bg: "bg-purple-50" },
};

const inputCls = "w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 text-right tabular-nums focus:outline-none focus:border-[#ed7424] focus:ring-2 focus:ring-[#ed7424]/20 transition-all";

export function CategoriesStep({ modalidades, setModalidades }: Props) {
    function toggle(id: string) {
        setModalidades(prev => prev.map(m => m.id === id ? { ...m, ativo: !m.ativo } : m));
    }
    function setValor(id: string, valor: number) {
        setModalidades(prev => prev.map(m => m.id === id ? { ...m, valor } : m));
    }
    function setVagas(id: string, vagas: number | null) {
        setModalidades(prev => prev.map(m => m.id === id ? { ...m, vagasTotal: vagas } : m));
    }

    const ativas = modalidades.filter(m => m.ativo);
    const todasAtivas = modalidades.every(m => m.ativo);
    const totalVagas = modalidades.filter(m => m.ativo && m.vagasTotal !== null).reduce((a, m) => a + (m.vagasTotal ?? 0), 0);
    const temLimite = modalidades.some(m => m.ativo && m.vagasTotal !== null);
    const receita = ativas.reduce((a, m) => a + (m.valor / 100) * (m.vagasTotal ?? 0), 0);

    // Group by distance
    const groups = [
        { key: "2.5KM", items: modalidades.filter(m => m.distancia === "2.5KM") },
        { key: "5KM", items: modalidades.filter(m => m.distancia === "5KM") },
        { key: "10KM", items: modalidades.filter(m => m.distancia === "10KM") },
    ];

    return (
        <div className="space-y-5">
            {/* Header */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                    <div>
                        <h2 className="text-sm font-semibold text-slate-800">Percursos e Categorias</h2>
                        <p className="text-xs text-slate-500 mt-0.5">Ative as modalidades, defina preço e limite de vagas para cada uma</p>
                    </div>
                    <button type="button" onClick={() => setModalidades(prev => prev.map(m => ({ ...m, ativo: !todasAtivas })))}
                        className="text-xs font-semibold text-[#ed7424] hover:text-[#de5a1a] border border-[#ed7424]/30 hover:border-[#ed7424]/60 rounded-lg px-3 py-1.5 transition-all">
                        {todasAtivas ? "Desmarcar todas" : "Selecionar todas"}
                    </button>
                </div>

                {/* Distance Groups */}
                <div className="p-5 space-y-4">
                    {groups.map(group => {
                        const cfg = distanciaConfig[group.key];
                        const groupAtivas = group.items.filter(m => m.ativo);
                        const allActive = group.items.every(m => m.ativo);

                        return (
                            <div key={group.key} className="rounded-xl border border-slate-200 overflow-hidden">
                                {/* Group header */}
                                <div className={`flex items-center justify-between px-4 py-2.5 ${cfg.bg} border-b ${cfg.border}`}>
                                    <div className="flex items-center gap-2.5">
                                        <span className={`text-base font-bold ${cfg.color}`}>{cfg.label}</span>
                                        <span className="text-[10px] text-slate-500 font-medium">
                                            {groupAtivas.length}/{group.items.length} ativas
                                        </span>
                                    </div>
                                    <button type="button"
                                        onClick={() => setModalidades(prev => prev.map(m =>
                                            group.items.some(gi => gi.id === m.id) ? { ...m, ativo: !allActive } : m
                                        ))}
                                        className={`text-[11px] font-semibold ${cfg.color} hover:opacity-80 transition-opacity`}>
                                        {allActive ? "Desmarcar" : "Marcar todas"}
                                    </button>
                                </div>

                                {/* Modalidades */}
                                <div className="divide-y divide-slate-100">
                                    {group.items.map(m => {
                                        return (
                                            <div key={m.id}
                                                className={`transition-all ${m.ativo ? "bg-white" : "bg-slate-50/60"}`}>
                                                <div className="flex items-center gap-4 px-4 py-3">
                                                    {/* Checkbox */}
                                                    <button type="button" onClick={() => toggle(m.id)}
                                                        className={`w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-all ${m.ativo ? "bg-[#ed7424] border-[#ed7424]" : "border-slate-300 hover:border-slate-400"}`}>
                                                        {m.ativo && <Check className="w-3 h-3 text-white" strokeWidth={3} />}
                                                    </button>

                                                    {/* Tipo */}
                                                    <span className={`text-sm font-medium min-w-[60px] ${m.ativo ? "text-slate-800" : "text-slate-400"}`}>
                                                        {tipoLabel[m.tipo]}
                                                    </span>

                                                    {/* Spacer */}
                                                    <div className="flex-1" />

                                                    {/* Inputs - always visible, disabled when inactive */}
                                                    <div className="flex items-center gap-3" onClick={e => e.stopPropagation()}>
                                                        <div className="flex flex-col items-end gap-0.5">
                                                            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Valor</span>
                                                            <div className="flex items-center gap-1">
                                                                <span className="text-[11px] text-slate-400 font-medium">R$</span>
                                                                <input
                                                                    type="number"
                                                                    value={m.valor ? m.valor / 100 : ""}
                                                                    onChange={e => setValor(m.id, Math.round(parseFloat(e.target.value || "0") * 100))}
                                                                    placeholder="0,00"
                                                                    step="0.01" min="0"
                                                                    disabled={!m.ativo}
                                                                    className={`w-20 ${inputCls} ${!m.ativo ? "opacity-40 cursor-not-allowed" : ""}`}
                                                                />
                                                            </div>
                                                        </div>
                                                        <div className="w-px h-8 bg-slate-200" />
                                                        <div className="flex flex-col items-end gap-0.5">
                                                            <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Vagas</span>
                                                            <input
                                                                type="number"
                                                                value={m.vagasTotal ?? ""}
                                                                onChange={e => setVagas(m.id, e.target.value ? parseInt(e.target.value) : null)}
                                                                placeholder="∞"
                                                                min="1"
                                                                disabled={!m.ativo}
                                                                className={`w-20 ${inputCls} ${!m.ativo ? "opacity-40 cursor-not-allowed" : ""}`}
                                                            />
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        );
                    })}
                </div>

                {/* Summary bar */}
                <div className="px-5 pb-4">
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-3 gap-4">
                        <div className="text-center">
                            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Ativas</p>
                            <p className="text-lg font-bold text-slate-800">{ativas.length}<span className="text-xs font-medium text-slate-400 ml-0.5">/ {modalidades.length}</span></p>
                        </div>
                        <div className="text-center border-x border-slate-200">
                            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Total de Vagas</p>
                            <p className="text-lg font-bold text-slate-800">
                                {temLimite ? totalVagas.toLocaleString("pt-BR") : <span className="text-slate-400">∞</span>}
                            </p>
                        </div>
                        <div className="text-center">
                            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Receita Potencial</p>
                            <p className="text-lg font-bold text-emerald-600">
                                {temLimite && receita > 0
                                    ? `R$ ${receita.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}`
                                    : <span className="text-slate-400">—</span>
                                }
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
