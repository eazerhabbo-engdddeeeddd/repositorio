"use client";

import type { FormData } from "../../page";
import { GerenciadorKits, Kit } from "@/components/eventos/GerenciadorKits";

interface Props {
    formData: FormData;
    setFormData: React.Dispatch<React.SetStateAction<FormData>>;
    handleChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void;
    kits: Kit[];
    setKits: React.Dispatch<React.SetStateAction<Kit[]>>;
    totalVagas: number | null;
}

const inputCls = "w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#ed7424]/20 focus:border-[#ed7424] transition-all";

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
    return (
        <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide">{label}</label>
            {children}
            {hint && <p className="text-xs text-slate-400 mt-1">{hint}</p>}
        </div>
    );
}

export function KitsStep({ formData, handleChange, kits, setKits, totalVagas }: Props) {
    return (
        <div className="space-y-5">
            {/* Kits */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100">
                    <h2 className="text-sm font-semibold text-slate-800">Kits do Evento</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Configure os kits que serão entregues aos participantes</p>
                </div>
                <div className="p-6">
                    <GerenciadorKits kits={kits} onChange={setKits} totalVagas={totalVagas} />
                    {kits.length > 0 && (
                        <div className="mt-4 p-3 bg-slate-50 border border-slate-200 rounded-xl">
                            <p className="text-xs text-slate-600">
                                <span className="font-bold text-slate-900">{kits.length}</span> kit(s) configurado(s)
                                {kits.reduce((acc, k) => acc + k.itens.length, 0) > 0 && (
                                    <> com <span className="font-bold text-[#ed7424]">{kits.reduce((acc, k) => acc + k.itens.length, 0)}</span> item(ns)</>
                                )}
                            </p>
                        </div>
                    )}
                </div>
            </div>

            {/* Retirada do kit */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100">
                    <h2 className="text-sm font-semibold text-slate-800">Retirada do Kit</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Local, datas e horário para retirada dos kits</p>
                </div>
                <div className="p-6 space-y-5">
                    <Field label="Local de Retirada" hint="Nome e endereço de onde o kit pode ser retirado">
                        <input type="text" name="localRetirada" value={formData.localRetirada} onChange={handleChange} placeholder="Ex: Arena Events — Av. Paulista, 1234, São Paulo" className={inputCls} />
                    </Field>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <Field label="Data Início">
                            <div className="relative">
                                {!formData.dataRetiradaInicio && (
                                    <span className="absolute inset-0 flex items-center px-3.5 text-sm text-slate-400 pointer-events-none">dd/mm/aaaa</span>
                                )}
                                <input type="date" name="dataRetiradaInicio" value={formData.dataRetiradaInicio} onChange={handleChange} className={inputCls} style={!formData.dataRetiradaInicio ? { color: 'transparent' } : undefined} />
                            </div>
                        </Field>
                        <Field label="Data Fim">
                            <div className="relative">
                                {!formData.dataRetiradaFim && (
                                    <span className="absolute inset-0 flex items-center px-3.5 text-sm text-slate-400 pointer-events-none">dd/mm/aaaa</span>
                                )}
                                <input type="date" name="dataRetiradaFim" value={formData.dataRetiradaFim} onChange={handleChange} className={inputCls} style={!formData.dataRetiradaFim ? { color: 'transparent' } : undefined} />
                            </div>
                        </Field>
                        <Field label="Horário" hint="Ex: 09h às 18h">
                            <input type="text" name="horarioRetirada" value={formData.horarioRetirada} onChange={handleChange} placeholder="09:00 às 18:00" className={inputCls} />
                        </Field>
                    </div>
                    <Field label="Informações de Entrega do Kit" hint="Mensagem exibida para o atleta sobre a entrega">
                        <textarea name="informacoesEntregaKit" value={formData.informacoesEntregaKit} onChange={handleChange} rows={3}
                            placeholder="Ex: A entrega dos kits será realizada no dia 23/12 das 9h às 18h no Ginásio Municipal…"
                            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#ed7424]/20 focus:border-[#ed7424] transition-all resize-none"
                        />
                    </Field>
                </div>
            </div>
        </div>
    );
}
