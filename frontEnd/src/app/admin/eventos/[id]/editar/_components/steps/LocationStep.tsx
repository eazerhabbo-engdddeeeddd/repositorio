"use client";

import type { FormData } from "../../page";

interface Props {
    formData: FormData;
    setFormData: React.Dispatch<React.SetStateAction<FormData>>;
    handleChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void;
    handleCepChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
    buscarCep: (cep: string) => Promise<void>;
}

const estados = [
    "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA",
    "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN",
    "RS", "RO", "RR", "SC", "SP", "SE", "TO"
];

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

export function LocationStep({ formData, handleChange, handleCepChange }: Props) {
    return (
        <div className="space-y-5">
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100">
                    <h2 className="text-sm font-semibold text-slate-800">Localização do Evento</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Digite o CEP para preencher automaticamente o endereço</p>
                </div>

                <div className="p-6 space-y-5">
                    {/* CEP + Local */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Field label="CEP" required hint="Preenchimento automático do endereço">
                            <input
                                type="text" name="cep" value={formData.cep}
                                onChange={handleCepChange} required maxLength={9}
                                placeholder="00000-000"
                                className={inputCls}
                            />
                        </Field>
                        <Field label="Nome do Local" hint="Ex: Parque Ibirapuera">
                            <input type="text" name="localNome" value={formData.localNome} onChange={handleChange} placeholder="Ex: Parque Ibirapuera" className={inputCls} />
                        </Field>
                    </div>

                    {/* Endereço + Número */}
                    <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                        <div className="sm:col-span-3">
                            <Field label="Endereço" required>
                                <input type="text" name="endereco" value={formData.endereco} onChange={handleChange} required placeholder="Ex: Av. Pedro Álvares Cabral" className={inputCls} />
                            </Field>
                        </div>
                        <Field label="Número">
                            <input type="text" name="numero" value={formData.numero} onChange={handleChange} placeholder="S/N" className={inputCls} />
                        </Field>
                    </div>

                    {/* Cidade + UF */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="sm:col-span-2">
                            <Field label="Cidade" required>
                                <input type="text" name="cidade" value={formData.cidade} onChange={handleChange} required placeholder="São Paulo" className={inputCls} />
                            </Field>
                        </div>
                        <Field label="Estado" required>
                            <select name="estado" value={formData.estado} onChange={handleChange} required className={inputCls}>
                                <option value="">Selecione</option>
                                {estados.map(uf => <option key={uf} value={uf}>{uf}</option>)}
                            </select>
                        </Field>
                    </div>

                    {/* Link do Mapa */}
                    <Field label="Link de Localização" hint="Cole o link do Google Maps. Aparecerá como 'Ver no Mapa' na inscrição do atleta.">
                        <input
                            type="url" name="coordenadas" value={formData.coordenadas}
                            onChange={handleChange} placeholder="https://maps.google.com/..."
                            className={inputCls}
                        />
                    </Field>
                </div>
            </div>

            {/* Contato */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100">
                    <h2 className="text-sm font-semibold text-slate-800">Contato e Informações Extras</h2>
                </div>
                <div className="p-6 space-y-4">
                    <Field label="Contato do Evento" hint="Telefone ou e-mail para suporte">
                        <input type="text" name="contatoEvento" value={formData.contatoEvento} onChange={handleChange} placeholder="(11) 99999-9999 ou contato@evento.com" className={inputCls} />
                    </Field>
                    <Field label="Observações Adicionais">
                        <textarea name="observacoes" value={formData.observacoes} onChange={handleChange} rows={3} placeholder="Informações extras para o atleta…" className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#ed7424]/20 focus:border-[#ed7424] transition-all resize-none" />
                    </Field>
                </div>
            </div>
        </div>
    );
}
