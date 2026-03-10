"use client";

import { Check, X, Clock, Ticket, Flame, FileEdit } from "lucide-react";
import type { FormData } from "../../page";

interface Props {
    formData: FormData;
    setFormData: React.Dispatch<React.SetStateAction<FormData>>;
    handleChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void;
    isAtivo: boolean;
    setIsAtivo: React.Dispatch<React.SetStateAction<boolean>>;
    modalStatusAberto: boolean;
    setModalStatusAberto: React.Dispatch<React.SetStateAction<boolean>>;
    statusSelecionado: string;
    setStatusSelecionado: React.Dispatch<React.SetStateAction<string>>;
    autoSave: (data: FormData) => Promise<void>;
}

const OPEN_STATUSES = [
    { value: "PRE_VENDA", label: "Pré-Venda", icon: Clock, colorClass: "text-purple-600 bg-purple-50" },
    { value: "INSCRICOES_ABERTAS", label: "Inscrições Abertas", icon: Ticket, colorClass: "text-emerald-600 bg-emerald-50" },
    { value: "ULTIMAS_UNIDADES", label: "Últimas Vagas", icon: Flame, colorClass: "text-orange-600 bg-orange-50" },
];

export function ConfigStep({
    formData, setFormData, handleChange,
    isAtivo, setIsAtivo,
    modalStatusAberto, setModalStatusAberto,
    statusSelecionado, setStatusSelecionado,
    autoSave,
}: Props) {

    function handleToggle() {
        if (!isAtivo) {
            if (statusSelecionado && statusSelecionado !== "RASCUNHO") {
                setIsAtivo(true);
                const next = { ...formData, status: statusSelecionado };
                setFormData(next);
                autoSave(next);
            } else {
                setModalStatusAberto(true);
            }
        } else {
            setIsAtivo(false);
            const next = { ...formData, status: "RASCUNHO" };
            setFormData(next);
            autoSave(next);
        }
    }

    function confirmarStatus() {
        if (statusSelecionado) {
            setIsAtivo(true);
            const next = { ...formData, status: statusSelecionado };
            setFormData(next);
            autoSave(next);
            setModalStatusAberto(false);
        }
    }

    return (
        <div className="space-y-5">
            {/* Status Toggle */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100">
                    <h2 className="text-sm font-semibold text-slate-800">Status do Evento</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Controla a visibilidade e a abertura de inscrições</p>
                </div>
                <div className="p-6 space-y-5">
                    {/* Status radios de Inscrição */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {OPEN_STATUSES.map(s => {
                            const isSelected = formData.status === s.value;
                            return (
                                <label
                                    key={s.value}
                                    className={`relative flex items-center gap-4 cursor-pointer p-4 rounded-xl border-2 transition-all ${isSelected
                                        ? "border-[#ed7424] bg-orange-50/50 shadow-sm"
                                        : "border-slate-100 bg-slate-50 hover:bg-white hover:border-slate-300"
                                        }`}
                                >
                                    <input type="radio" name="status" value={s.value}
                                        checked={isSelected}
                                        onChange={handleChange}
                                        className="sr-only"
                                    />

                                    {/* Radio indicator (custom) */}
                                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${isSelected ? "border-[#ed7424]" : "border-slate-300"
                                        }`}>
                                        {isSelected && <div className="w-2.5 h-2.5 rounded-full bg-[#ed7424]" />}
                                    </div>

                                    <div className="flex flex-col gap-0.5">
                                        <div className="flex items-center gap-2">
                                            <div className={`p-1.5 rounded-lg ${s.colorClass}`}>
                                                <s.icon className="w-4 h-4" />
                                            </div>
                                            <span className={`text-sm font-bold ${isSelected ? 'text-[#ed7424]' : 'text-slate-800'}`}>
                                                {s.label}
                                            </span>
                                        </div>
                                    </div>
                                </label>
                            );
                        })}

                        {/* Rascunho Card */}
                        <label className={`relative flex items-center gap-4 cursor-pointer p-4 rounded-xl border-2 transition-all ${formData.status === "RASCUNHO"
                            ? "border-[#ed7424] bg-orange-50/50 shadow-sm"
                            : "border-slate-100 bg-slate-50 hover:bg-white hover:border-slate-300"
                            }`}>
                            <input type="radio" name="status" value="RASCUNHO"
                                checked={formData.status === "RASCUNHO"}
                                onChange={handleChange}
                                className="sr-only"
                            />

                            {/* Radio custom */}
                            <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${formData.status === "RASCUNHO" ? "border-[#ed7424]" : "border-slate-300"
                                }`}>
                                {formData.status === "RASCUNHO" && <div className="w-2.5 h-2.5 rounded-full bg-[#ed7424]" />}
                            </div>

                            <div className="flex flex-col gap-0.5">
                                <div className="flex items-center gap-2">
                                    <div className="p-1.5 rounded-lg text-slate-500 bg-slate-100">
                                        <FileEdit className="w-4 h-4" />
                                    </div>
                                    <span className={`text-sm font-bold ${formData.status === "RASCUNHO" ? 'text-[#ed7424]' : 'text-slate-800'}`}>
                                        Rascunho
                                    </span>
                                </div>
                            </div>
                        </label>
                    </div>
                </div>
            </div>

            {/* Destaque */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100">
                    <h2 className="text-sm font-semibold text-slate-800">Destaque e Visibilidade</h2>
                </div>
                <div className="p-6">
                    <label className="flex items-center gap-4 cursor-pointer group">
                        <div className={`w-10 h-10 rounded-xl border-2 flex items-center justify-center transition-all shrink-0 ${formData.destaque ? "bg-[#ed7424] border-[#ed7424]" : "border-slate-200 group-hover:border-slate-300"}`}
                            onClick={() => {
                                const next = { ...formData, destaque: !formData.destaque };
                                setFormData(next);
                            }}>
                            {formData.destaque && <Check className="w-5 h-5 text-white" strokeWidth={3} />}
                        </div>
                        <div>
                            <p className="text-sm font-semibold text-slate-800">Destacar na página inicial</p>
                            <p className="text-xs text-slate-500 mt-0.5">O evento aparecerá em destaque para novos visitantes</p>
                        </div>
                        <input type="checkbox" name="destaque" checked={formData.destaque} onChange={handleChange} className="sr-only" />
                    </label>
                </div>
            </div>

            {/* Modal de status */}
            {modalStatusAberto && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-slate-900/60" onClick={() => setModalStatusAberto(false)} />
                    <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md">
                        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
                            <h3 className="text-base font-bold text-slate-900">Escolha o status</h3>
                            <button type="button" onClick={() => setModalStatusAberto(false)} className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 text-slate-400">
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                        <div className="p-4 space-y-1.5">
                            {OPEN_STATUSES.map(s => (
                                <button key={s.value} type="button" onClick={() => setStatusSelecionado(s.value)}
                                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border transition-all text-left ${statusSelecionado === s.value ? "border-[#ed7424] bg-orange-50" : "border-slate-200 hover:bg-slate-50"}`}>
                                    <div className={`p-1.5 rounded-lg shrink-0 ${s.colorClass}`}>
                                        <s.icon className="w-4 h-4" />
                                    </div>
                                    <span className="text-sm font-medium text-slate-700">{s.label}</span>
                                    {statusSelecionado === s.value && <Check className="w-4 h-4 text-[#ed7424] ml-auto" />}
                                </button>
                            ))}
                        </div>
                        <div className="flex gap-3 px-4 pb-4">
                            <button type="button" onClick={() => setModalStatusAberto(false)}
                                className="flex-1 px-4 py-2.5 text-sm font-semibold border border-slate-200 rounded-xl text-slate-700 hover:bg-slate-50 transition-colors">
                                Cancelar
                            </button>
                            <button type="button" onClick={confirmarStatus} disabled={!statusSelecionado}
                                className="flex-1 px-4 py-2.5 text-sm font-semibold text-white bg-[#ed7424] hover:bg-[#de5a1a] rounded-xl transition-colors disabled:opacity-40">
                                Confirmar
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
