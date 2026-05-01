"use client";

import type { FormData, Modalidade } from "../../page";
import { GerenciadorKits, Kit } from "@/components/eventos/GerenciadorKits";
import { Package } from "lucide-react";
import type { ItemEvento } from "@/types/item-evento";

interface Props {
    formData: FormData;
    setFormData: React.Dispatch<React.SetStateAction<FormData>>;
    handleChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void;
    kits: Kit[];
    setKits: React.Dispatch<React.SetStateAction<Kit[]>>;
    modalidades: Modalidade[];
    kitCatLinks: Record<string, string[]>;
    onKitCatLinksChange: React.Dispatch<React.SetStateAction<Record<string, string[]>>>;
    itensEvento: ItemEvento[];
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

export function KitsStep({ formData, handleChange, kits, setKits, modalidades, kitCatLinks, onKitCatLinksChange, itensEvento }: Props) {
    return (
        <div className="space-y-6">
            {/* Kits */}
            <div className="bg-white border text-center sm:text-left border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                <div className="px-6 sm:px-8 py-5 border-b border-slate-100 bg-slate-50 flex flex-col sm:flex-row items-center justify-between gap-4">
                    <div>
                        <h2 className="text-base font-bold text-slate-800">Kits do Evento</h2>
                        <p className="text-xs sm:text-sm text-slate-500 mt-1">Configure os kits e defina quais modalidades cada um contempla</p>
                    </div>
                    {kits.length > 0 && (
                        <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200">
                            <Package className="w-4 h-4 text-[#ed7424]" />
                            <p className="text-xs font-semibold text-slate-600">
                                {kits.length} kit(s)
                                <span className="text-slate-300 mx-1.5">|</span>
                                {kits.reduce((acc, k) => acc + k.itens.length, 0)} item(ns)
                            </p>
                        </div>
                    )}
                </div>
                <div className="p-6 sm:p-8 bg-slate-50/30">
                    <GerenciadorKits
                        kits={kits}
                        onChange={setKits}
                        modalidades={modalidades}
                        kitCatLinks={kitCatLinks}
                        onKitCatLinksChange={onKitCatLinksChange}
                        itensEvento={itensEvento}
                    />
                </div>
            </div>

            {/* Retirada do kit */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                <div className="px-6 sm:px-8 py-5 border-b border-slate-100 bg-slate-50 text-center sm:text-left">
                    <h2 className="text-base font-bold text-slate-800">Logística de Retirada</h2>
                    <p className="text-xs sm:text-sm text-slate-500 mt-1">Local, datas e horário para retirada dos kits pelos participantes</p>
                </div>
                <div className="p-6 sm:p-8 space-y-6">
                    <Field label="Local de Retirada" hint="Nome e endereço de onde o kit pode ser retirado">
                        <input type="text" name="localRetirada" value={formData.localRetirada} onChange={handleChange} placeholder="Ex: Arena Events — Av. Paulista, 1234, São Paulo" className={inputCls} />
                    </Field>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                        <Field label="Data Início">
                            <div className="relative">
                                {!formData.dataRetiradaInicio && (
                                    <span className="absolute inset-0 flex items-center px-4 text-sm text-slate-400 pointer-events-none">dd/mm/aaaa</span>
                                )}
                                <input type="date" name="dataRetiradaInicio" value={formData.dataRetiradaInicio} onChange={handleChange} className={inputCls} style={!formData.dataRetiradaInicio ? { color: 'transparent' } : undefined} />
                            </div>
                        </Field>
                        <Field label="Data Fim">
                            <div className="relative">
                                {!formData.dataRetiradaFim && (
                                    <span className="absolute inset-0 flex items-center px-4 text-sm text-slate-400 pointer-events-none">dd/mm/aaaa</span>
                                )}
                                <input type="date" name="dataRetiradaFim" value={formData.dataRetiradaFim} onChange={handleChange} className={inputCls} style={!formData.dataRetiradaFim ? { color: 'transparent' } : undefined} />
                            </div>
                        </Field>
                        <Field label="Horários" hint="Ex: 09h às 18h">
                            <input type="text" name="horarioRetirada" value={formData.horarioRetirada} onChange={handleChange} placeholder="09h às 18h" className={inputCls} />
                        </Field>
                    </div>
                    <Field label="Informações Importantes sobre a Entrega" hint="Mensagem que será exibida para o atleta no momento da inscrição">
                        <textarea name="informacoesEntregaKit" value={formData.informacoesEntregaKit} onChange={handleChange} rows={3}
                            placeholder="Ex: É obrigatória a apresentação de um documento com foto. A entrega dos kits só será realizada no dia..."
                            className="w-full px-3.5 py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-4 focus:ring-[#ed7424]/10 focus:border-[#ed7424] transition-all resize-none shadow-sm"
                        />
                    </Field>
                </div>
            </div>
        </div>
    );
}
