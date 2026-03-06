"use client";

import { useState } from "react";
import { Plus, Pencil, Trash2, Ticket, Percent, DollarSign, X } from "lucide-react";
import type { Cupom } from "../../page";

interface Props {
    cupons: Cupom[];
    setCupons: React.Dispatch<React.SetStateAction<Cupom[]>>;
    cuponsParaDeletar: string[];
    setCuponsParaDeletar: React.Dispatch<React.SetStateAction<string[]>>;
}

const CUPOM_VAZIO: Cupom = {
    id: "", codigo: "", descricao: "", tipo: "PORCENTAGEM",
    valor: 0, quantidadeTotal: null, dataInicio: "", dataFim: "",
    valorMinimo: null, ativo: true, isNew: true,
};

const inputCls = "w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#ed7424]/20 focus:border-[#ed7424] transition-all";

function ModalCupom({ cupom, onSave, onClose }: {
    cupom: Cupom | null;
    onSave: (c: Cupom) => void;
    onClose: () => void;
}) {
    const [form, setForm] = useState<Cupom>(cupom ? {
        ...cupom,
        dataInicio: cupom.dataInicio.includes("T") ? cupom.dataInicio.split("T")[0] : cupom.dataInicio,
        dataFim: cupom.dataFim.includes("T") ? cupom.dataFim.split("T")[0] : cupom.dataFim,
    } : { ...CUPOM_VAZIO, id: Date.now().toString() });

    function handle(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
        const { name, value, type } = e.target;
        const checked = (e.target as HTMLInputElement).checked;
        setForm(prev => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
    }

    const previewDesconto = form.valor > 0
        ? form.tipo === "PORCENTAGEM"
            ? `${form.valor}% de desconto — Ex: R$ 150,00 → R$ ${(150 * (1 - form.valor / 100)).toFixed(2).replace(".", ",")}`
            : `R$ ${(form.valor / 100).toFixed(2).replace(".", ",")} de desconto`
        : null;

    const valido = form.codigo && form.dataInicio && form.dataFim && form.valor > 0;

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
            {/* Backdrop */}
            <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onClose} />

            {/* Modal */}
            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-150">
                {/* Header */}
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
                    <div>
                        <h3 className="text-base font-bold text-slate-900">{cupom ? "Editar Cupom" : "Novo Cupom"}</h3>
                        <p className="text-xs text-slate-500 mt-0.5">Preencha os dados do cupom de desconto</p>
                    </div>
                    <button type="button" onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 transition-colors text-slate-500">
                        <X className="w-4 h-4" />
                    </button>
                </div>

                {/* Body */}
                <div className="p-6 space-y-4">
                    {/* Código */}
                    <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Código <span className="text-[#ed7424]">*</span></label>
                        <input type="text" name="codigo" value={form.codigo} onChange={handle} placeholder="Ex: DESCONTO10" className={`${inputCls} uppercase`} />
                    </div>

                    {/* Descrição */}
                    <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Descrição</label>
                        <input type="text" name="descricao" value={form.descricao} onChange={handle} placeholder="Ex: 10% de desconto especial" className={inputCls} />
                    </div>

                    {/* Tipo + Valor */}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Tipo</label>
                            <select name="tipo" value={form.tipo} onChange={handle} className={inputCls}>
                                <option value="PORCENTAGEM">Porcentagem (%)</option>
                                <option value="VALOR_FIXO">Valor Fixo (R$)</option>
                            </select>
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">
                                {form.tipo === "PORCENTAGEM" ? "Porcentagem" : "Valor (R$)"} <span className="text-[#ed7424]">*</span>
                            </label>
                            <input type="number"
                                value={form.tipo === "PORCENTAGEM" ? form.valor || "" : form.valor ? form.valor / 100 : ""}
                                onChange={e => setForm(prev => ({
                                    ...prev,
                                    valor: prev.tipo === "PORCENTAGEM" ? parseInt(e.target.value) || 0 : Math.round(parseFloat(e.target.value) * 100) || 0,
                                }))}
                                placeholder={form.tipo === "PORCENTAGEM" ? "10" : "50,00"}
                                step={form.tipo === "PORCENTAGEM" ? "1" : "0.01"} min="0"
                                className={inputCls}
                            />
                        </div>
                    </div>

                    {/* Preview do desconto */}
                    {previewDesconto && (
                        <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-700 font-medium">
                            💡 {previewDesconto}
                        </div>
                    )}

                    {/* Datas */}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Data Início <span className="text-[#ed7424]">*</span></label>
                            <div className="relative">
                                {!form.dataInicio && (
                                    <span className="absolute inset-0 flex items-center px-3.5 text-sm text-slate-400 pointer-events-none">dd/mm/aaaa</span>
                                )}
                                <input type="date" name="dataInicio" value={form.dataInicio} onChange={handle} className={inputCls} style={!form.dataInicio ? { color: 'transparent' } : undefined} />
                            </div>
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Data Fim <span className="text-[#ed7424]">*</span></label>
                            <div className="relative">
                                {!form.dataFim && (
                                    <span className="absolute inset-0 flex items-center px-3.5 text-sm text-slate-400 pointer-events-none">dd/mm/aaaa</span>
                                )}
                                <input type="date" name="dataFim" value={form.dataFim} onChange={handle} className={inputCls} style={!form.dataFim ? { color: 'transparent' } : undefined} />
                            </div>
                        </div>
                    </div>

                    {/* Quantidade + Valor Mínimo */}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Limite de Uso</label>
                            <input type="number"
                                value={form.quantidadeTotal || ""}
                                onChange={e => setForm(prev => ({ ...prev, quantidadeTotal: e.target.value ? parseInt(e.target.value) : null }))}
                                placeholder="Ilimitado" min="1" className={inputCls}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Valor Mínimo (R$)</label>
                            <input type="number"
                                value={form.valorMinimo ? form.valorMinimo / 100 : ""}
                                onChange={e => setForm(prev => ({ ...prev, valorMinimo: e.target.value ? Math.round(parseFloat(e.target.value) * 100) : null }))}
                                placeholder="Sem mínimo" step="0.01" min="0" className={inputCls}
                            />
                        </div>
                    </div>

                    {/* Ativo toggle */}
                    <label className="flex items-center gap-3 cursor-pointer">
                        <input type="checkbox" name="ativo" checked={form.ativo} onChange={handle} className="w-4 h-4 rounded border-slate-300 text-[#ed7424] focus:ring-[#ed7424]" />
                        <span className="text-sm text-slate-700 font-medium">Cupom ativo</span>
                    </label>
                </div>

                {/* Footer */}
                <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-200 bg-slate-50 rounded-b-2xl">
                    <button type="button" onClick={onClose}
                        className="px-4 py-2 text-sm font-semibold text-slate-700 border border-slate-200 rounded-xl hover:bg-white transition-colors">
                        Cancelar
                    </button>
                    <button type="button" onClick={() => valido && onSave({ ...form, codigo: form.codigo.toUpperCase() })}
                        disabled={!valido}
                        className="px-5 py-2 text-sm font-semibold text-white bg-[#ed7424] hover:bg-[#de5a1a] rounded-xl transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
                        {cupom ? "Salvar Alterações" : "Criar Cupom"}
                    </button>
                </div>
            </div>
        </div>
    );
}

export function CouponsStep({ cupons, setCupons, cuponsParaDeletar, setCuponsParaDeletar }: Props) {
    const [modal, setModal] = useState<{ open: boolean; cupom: Cupom | null }>({ open: false, cupom: null });

    function handleSave(c: Cupom) {
        setCupons(prev => {
            const idx = prev.findIndex(x => x.id === c.id);
            if (idx >= 0) return prev.map(x => x.id === c.id ? c : x);
            return [...prev, { ...c, isNew: true }];
        });
        setModal({ open: false, cupom: null });
    }

    function remove(c: Cupom) {
        if (!c.isNew) setCuponsParaDeletar(prev => [...prev, c.id]);
        setCupons(prev => prev.filter(x => x.id !== c.id));
    }

    return (
        <div className="space-y-5">
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
                    <div>
                        <h2 className="text-sm font-semibold text-slate-800">Cupons de Desconto</h2>
                        <p className="text-xs text-slate-500 mt-0.5">Gerencie os códigos de desconto para este evento</p>
                    </div>
                    <button type="button" onClick={() => setModal({ open: true, cupom: null })}
                        className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#ed7424] hover:bg-[#de5a1a] rounded-xl transition-colors">
                        <Plus className="w-4 h-4" /> Novo Cupom
                    </button>
                </div>

                <div className="p-4">
                    {cupons.length === 0 ? (
                        <div className="py-14 flex flex-col items-center gap-3 text-center">
                            <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center">
                                <Ticket className="w-6 h-6 text-slate-400" />
                            </div>
                            <div>
                                <p className="text-sm font-medium text-slate-600">Nenhum cupom cadastrado</p>
                                <p className="text-xs text-slate-400 mt-0.5">Clique em "Novo Cupom" para adicionar</p>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {cupons.map(cupom => (
                                <div key={cupom.id} className={`p-4 rounded-xl border ${cupom.ativo ? "bg-white border-slate-200" : "bg-slate-50 border-slate-200/60 opacity-70"}`}>
                                    <div className="flex items-center justify-between gap-3">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${cupom.tipo === "PORCENTAGEM" ? "bg-purple-50" : "bg-emerald-50"}`}>
                                                {cupom.tipo === "PORCENTAGEM"
                                                    ? <Percent className="w-5 h-5 text-purple-600" />
                                                    : <DollarSign className="w-5 h-5 text-emerald-600" />
                                                }
                                            </div>
                                            <div className="min-w-0">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <p className="font-bold text-slate-900 text-sm">{cupom.codigo}</p>
                                                    {!cupom.ativo && <span className="text-[10px] px-1.5 py-0.5 bg-slate-100 text-slate-500 rounded font-semibold">INATIVO</span>}
                                                    {cupom.isNew && <span className="text-[10px] px-1.5 py-0.5 bg-emerald-50 text-emerald-600 rounded font-semibold">NOVO</span>}
                                                </div>
                                                <p className="text-xs text-slate-500 mt-0.5">
                                                    {cupom.tipo === "PORCENTAGEM" ? `${cupom.valor}%` : `R$ ${(cupom.valor / 100).toFixed(2).replace(".", ",")}`} de desconto
                                                    {cupom.descricao && ` — ${cupom.descricao}`}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-1 shrink-0">
                                            <button type="button" onClick={() => setModal({ open: true, cupom })}
                                                className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors">
                                                <Pencil className="w-3.5 h-3.5" />
                                            </button>
                                            <button type="button" onClick={() => remove(cupom)}
                                                className="w-8 h-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors">
                                                <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                        </div>
                                    </div>

                                    <div className="mt-3 pt-3 border-t border-slate-100 flex flex-wrap gap-3 text-xs text-slate-400">
                                        <span>
                                            Válido: {cupom.dataInicio.split("T")[0].split("-").reverse().join("/")} até {cupom.dataFim.split("T")[0].split("-").reverse().join("/")}
                                        </span>
                                        {cupom.quantidadeTotal && <span>Usos: {cupom.quantidadeUsada || 0}/{cupom.quantidadeTotal}</span>}
                                        {cupom.valorMinimo && <span>Mín: R$ {(cupom.valorMinimo / 100).toFixed(2).replace(".", ",")}</span>}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            {modal.open && <ModalCupom cupom={modal.cupom} onSave={handleSave} onClose={() => setModal({ open: false, cupom: null })} />}
        </div>
    );
}
