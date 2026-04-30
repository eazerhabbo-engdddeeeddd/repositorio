"use client";

import { useRef } from "react";
import type { FormData } from "../../page";

interface Props {
    formData: FormData;
    setFormData: React.Dispatch<React.SetStateAction<FormData>>;
    handleChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void;
}

function SectionCard({ title, description, icon: Icon, children }: {
    title: string; description?: string; icon?: any; children: React.ReactNode;
}) {
    return (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-start gap-3">
                {Icon && (
                    <div className="w-8 h-8 rounded-lg bg-orange-50 flex items-center justify-center shrink-0 mt-0.5">
                        <Icon className="w-4 h-4 text-[#ed7424]" />
                    </div>
                )}
                <div>
                    <h2 className="text-sm font-semibold text-slate-800">{title}</h2>
                    {description && <p className="text-xs text-slate-500 mt-0.5">{description}</p>}
                </div>
            </div>
            <div className="p-6 space-y-5">{children}</div>
        </div>
    );
}

function Field({ label, hint, required, error, children }: {
    label: string; hint?: string; required?: boolean; error?: string; children: React.ReactNode;
}) {
    return (
        <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide">
                {label} {required && <span className="text-[#ed7424]">*</span>}
            </label>
            {children}
            {hint && !error && <p className="text-xs text-slate-400">{hint}</p>}
            {error && <p className="text-xs text-red-500">{error}</p>}
        </div>
    );
}

const inputCls = "w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#ed7424]/20 focus:border-[#ed7424] transition-all";
const textareaCls = `${inputCls} resize-none`;

function BoldTextarea({
    name, value, setFormData, rows = 4, placeholder,
}: {
    name: keyof FormData;
    value: string;
    setFormData: React.Dispatch<React.SetStateAction<FormData>>;
    rows?: number;
    placeholder?: string;
}) {
    const ref = useRef<HTMLTextAreaElement>(null);

    function aplicarNegrito() {
        const el = ref.current;
        if (!el) return;
        const start = el.selectionStart;
        const end = el.selectionEnd;
        const sel = value.slice(start, end);
        let novoValor: string;
        let novoStart: number;
        let novoEnd: number;

        if (!sel) {
            novoValor = value.slice(0, start) + "****" + value.slice(end);
            novoStart = start + 2;
            novoEnd = start + 2;
        } else if (sel.startsWith("**") && sel.endsWith("**") && sel.length > 4) {
            const inner = sel.slice(2, -2);
            novoValor = value.slice(0, start) + inner + value.slice(end);
            novoStart = start;
            novoEnd = start + inner.length;
        } else {
            novoValor = value.slice(0, start) + "**" + sel + "**" + value.slice(end);
            novoStart = start + 2;
            novoEnd = end + 2;
        }

        setFormData(prev => ({ ...prev, [name]: novoValor }));
        requestAnimationFrame(() => {
            if (ref.current) {
                ref.current.focus();
                ref.current.setSelectionRange(novoStart, novoEnd);
            }
        });
    }

    return (
        <div>
            <div className="flex gap-1.5 mb-1.5">
                <button
                    type="button"
                    onClick={aplicarNegrito}
                    title="Negrito — selecione o texto e clique"
                    className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-100 active:bg-slate-200 text-slate-700 font-black text-sm transition-colors shadow-sm select-none"
                >
                    N
                </button>
            </div>
            <textarea
                ref={ref}
                name={name as string}
                value={value}
                onChange={e => setFormData(prev => ({ ...prev, [name]: e.target.value }))}
                rows={rows}
                placeholder={placeholder}
                className={textareaCls}
            />
        </div>
    );
}

export function BasicInfoStep({ formData, setFormData, handleChange }: Props) {
    return (
        <div className="space-y-5">
            <SectionCard title="Informações do Evento" description="Título publico e URL de acesso">
                <Field label="Título do Evento" required>
                    <input
                        type="text" name="titulo" value={formData.titulo}
                        onChange={handleChange} required
                        placeholder="Ex: Corrida das Flores 2025"
                        className={inputCls}
                    />
                </Field>

                <Field label="URL Personalizada" hint={`${typeof window !== "undefined" ? window.location.origin : ""}/eventos/[slug]`}>
                    <div className="flex items-center">
                        <span className="px-3.5 py-2.5 bg-slate-100 border border-r-0 border-slate-200 rounded-l-xl text-xs text-slate-500 whitespace-nowrap hidden sm:inline-flex">
                            /eventos/
                        </span>
                        <input
                            type="text" name="slug" value={formData.slug}
                            onChange={handleChange}
                            placeholder="corrida-das-flores-2025"
                            className="flex-1 px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl sm:rounded-l-none sm:rounded-r-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#ed7424]/20 focus:border-[#ed7424] transition-all"
                        />
                    </div>
                </Field>
            </SectionCard>

            <SectionCard title="Descrição e Regulamento" description="Textos exibidos na página pública do evento">
                <Field label="Descrição" required hint="Aparece nos cards de listagem do evento">
                    <BoldTextarea
                        name="descricao"
                        value={formData.descricao}
                        setFormData={setFormData}
                        rows={3}
                        placeholder="Uma descrição curta e atrativa sobre o evento…"
                    />
                </Field>

                <Field label="Regulamento" required hint="Texto completo com regras do evento">
                    <BoldTextarea
                        name="regulamento"
                        value={formData.regulamento}
                        setFormData={setFormData}
                        rows={7}
                        placeholder="1. Todos os participantes devem…"
                    />
                </Field>
            </SectionCard>

            <SectionCard title="Data e Hora" description="Quando o evento acontece">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Data do Evento" required>
                        <div className="relative">
                            {!formData.dataEvento && (
                                <span className="absolute inset-0 flex items-center px-3.5 text-sm text-slate-400 pointer-events-none">dd/mm/aaaa</span>
                            )}
                            <input type="date" name="dataEvento" value={formData.dataEvento} onChange={handleChange} required className={inputCls} style={!formData.dataEvento ? { color: 'transparent' } : undefined} />
                        </div>
                    </Field>
                    <Field label="Horário de Largada" required>
                        <div className="relative">
                            {!formData.horarioLargada && (
                                <span className="absolute inset-0 flex items-center px-3.5 text-sm text-slate-400 pointer-events-none">--:--</span>
                            )}
                            <input type="time" name="horarioLargada" value={formData.horarioLargada} onChange={handleChange} required className={inputCls} style={!formData.horarioLargada ? { color: 'transparent' } : undefined} />
                        </div>
                    </Field>
                </div>
            </SectionCard>
        </div>
    );
}
