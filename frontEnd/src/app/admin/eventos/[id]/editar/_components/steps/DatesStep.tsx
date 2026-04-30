"use client";

import type { FormData } from "../../page";

interface Props {
    formData: FormData;
    setFormData: React.Dispatch<React.SetStateAction<FormData>>;
    handleChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void;
}

function SectionCard({ title, description, accent, children }: {
    title: string; description?: string; accent?: string; children: React.ReactNode;
}) {
    return (
        <div className={`bg-white border rounded-2xl shadow-sm overflow-hidden ${accent ? `border-l-4 border-l-${accent} border-t-slate-200 border-r-slate-200 border-b-slate-200` : "border-slate-200"}`}>
            <div className="px-6 py-4 border-b border-slate-100">
                <h2 className="text-sm font-semibold text-slate-800">{title}</h2>
                {description && <p className="text-xs text-slate-500 mt-0.5">{description}</p>}
            </div>
            <div className="p-6 space-y-5">{children}</div>
        </div>
    );
}

function Field({ label, hint, required, children }: {
    label: string; hint?: string; required?: boolean; children: React.ReactNode;
}) {
    return (
        <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide">
                {label} {required && <span className="text-[#ed7424]">*</span>}
            </label>
            {children}
            {hint && <p className="text-xs text-slate-400 mt-1">{hint}</p>}
        </div>
    );
}

const inputCls = "w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#ed7424]/20 focus:border-[#ed7424] transition-all";

export function DatesStep({ formData, handleChange }: Props) {
    return (
        <div className="space-y-5">
            {/* Período de Inscrições */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100">
                    <h2 className="text-sm font-semibold text-slate-800">Período de Inscrições</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Defina quando as inscrições ficam abertas</p>
                </div>
                <div className="p-6 space-y-4">
                    {/* Abertura */}
                    <div className="p-4 border border-emerald-100 bg-emerald-50/50 rounded-xl space-y-3">
                        <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-emerald-400" />
                            <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wide">Abertura das Inscrições</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <Field label="Data de Abertura" required>
                                <div className="relative">
                                    {!formData.dataAberturaInscricoes && (
                                        <span className="absolute inset-0 flex items-center px-3.5 text-sm text-slate-400 pointer-events-none">dd/mm/aaaa</span>
                                    )}
                                    <input type="date" name="dataAberturaInscricoes" value={formData.dataAberturaInscricoes} onChange={handleChange} required className={inputCls} style={!formData.dataAberturaInscricoes ? { color: 'transparent' } : undefined} />
                                </div>
                            </Field>
                            <Field label="Horário" required>
                                <div className="relative">
                                    {!formData.horaAberturaInscricoes && (
                                        <span className="absolute inset-0 flex items-center px-3.5 text-sm text-slate-400 pointer-events-none">--:--</span>
                                    )}
                                    <input type="time" name="horaAberturaInscricoes" value={formData.horaAberturaInscricoes} onChange={handleChange} required className={inputCls} style={!formData.horaAberturaInscricoes ? { color: 'transparent' } : undefined} />
                                </div>
                            </Field>
                        </div>
                    </div>

                    {/* Encerramento */}
                    <div className="p-4 border border-red-100 bg-red-50/50 rounded-xl space-y-3">
                        <div className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-red-400" />
                            <span className="text-xs font-semibold text-red-700 uppercase tracking-wide">Encerramento das Inscrições</span>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                            <Field label="Data de Encerramento" required>
                                <div className="relative">
                                    {!formData.dataEncerramentoInscricoes && (
                                        <span className="absolute inset-0 flex items-center px-3.5 text-sm text-slate-400 pointer-events-none">dd/mm/aaaa</span>
                                    )}
                                    <input type="date" name="dataEncerramentoInscricoes" value={formData.dataEncerramentoInscricoes} onChange={handleChange} required className={inputCls} style={!formData.dataEncerramentoInscricoes ? { color: 'transparent' } : undefined} />
                                </div>
                            </Field>
                            <Field label="Horário" required>
                                <div className="relative">
                                    {!formData.horaEncerramentoInscricoes && (
                                        <span className="absolute inset-0 flex items-center px-3.5 text-sm text-slate-400 pointer-events-none">--:--</span>
                                    )}
                                    <input type="time" name="horaEncerramentoInscricoes" value={formData.horaEncerramentoInscricoes} onChange={handleChange} required className={inputCls} style={!formData.horaEncerramentoInscricoes ? { color: 'transparent' } : undefined} />
                                </div>
                            </Field>
                        </div>
                    </div>

                    {/* Hint de validação */}
                    {formData.dataAberturaInscricoes && formData.dataEncerramentoInscricoes &&
                        formData.dataAberturaInscricoes > formData.dataEncerramentoInscricoes && (
                            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-700 font-medium">
                                ⚠️ A data de encerramento é anterior à data de abertura.
                            </div>
                        )}
                </div>
            </div>

            {/* Capacidade */}
            <SectionCard title="Capacidade do Evento" description="Limite geral de inscrições. Deixe em branco para sem limite.">
                <Field label="Limite de Inscrições" hint="Número máximo de inscrições confirmadas no evento. Cada kit também pode ter sua própria cota.">
                    <input
                        type="number"
                        name="limiteInscricoes"
                        value={formData.limiteInscricoes}
                        onChange={handleChange}
                        min="1"
                        placeholder="Sem limite"
                        className={inputCls}
                    />
                </Field>
            </SectionCard>

            {/* Restrições de Idade */}
            <SectionCard title="Restrições de Idade">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Idade Mínima">
                        <input type="number" name="idadeMinima" value={formData.idadeMinima} onChange={handleChange} min="0" className={inputCls} />
                    </Field>
                    <Field label="Idade Máxima" hint="Sem limite se vazio">
                        <input type="number" name="idadeMaxima" value={formData.idadeMaxima} onChange={handleChange} min="0" placeholder="Sem limite" className={inputCls} />
                    </Field>
                </div>
            </SectionCard>
        </div>
    );
}
