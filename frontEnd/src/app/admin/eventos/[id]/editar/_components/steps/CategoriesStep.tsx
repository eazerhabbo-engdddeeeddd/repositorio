"use client";

import { Plus, Trash2, Users } from "lucide-react";
import { useState } from "react";
import type { Modalidade } from "../../page";

interface Props {
    modalidades: Modalidade[];
    setModalidades: React.Dispatch<React.SetStateAction<Modalidade[]>>;
    categoriasParaDeletar?: string[];
    setCategoriasParaDeletar?: React.Dispatch<React.SetStateAction<string[]>>;
}

const tipoLabel: Record<string, string> = {
    UNISSEX: "Geral",
    SENIOR: "60+",
    PCD: "PCD",
};

const rowInputCls = "px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424]/20 transition-all";
const inputCls = "w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-[#ed7424] focus:ring-2 focus:ring-[#ed7424]/20 transition-all";

export function CategoriesStep({ modalidades, setModalidades, categoriasParaDeletar, setCategoriasParaDeletar }: Props) {
    const [showAddForm, setShowAddForm] = useState(false);
    const [novaNome, setNovaNome] = useState("");
    const [novaDistancia, setNovaDistancia] = useState("");
    const [novaTipo, setNovaTipo] = useState<"UNISSEX" | "SENIOR" | "PCD">("UNISSEX");
    const [novoValor, setNovoValor] = useState("");
    const [novasVagas, setNovasVagas] = useState("");

    function adicionarCategoria() {
        if (!novaNome.trim() || !novaDistancia.trim()) return;
        const dist = novaDistancia.trim().toUpperCase();
        const distFinal = dist.endsWith("KM") ? dist : `${dist}KM`;
        setModalidades(prev => [...prev, {
            id: `new_${Date.now()}_${Math.random().toString(36).slice(2)}`,
            nome: novaNome.trim(),
            distancia: distFinal,
            tipo: novaTipo,
            valor: novoValor ? Math.round(parseFloat(novoValor) * 100) : 0,
            vagasTotal: novasVagas ? parseInt(novasVagas) : null,
            isNew: true,
        }]);
        setNovaNome("");
        setNovaDistancia("");
        setNovaTipo("UNISSEX");
        setNovoValor("");
        setNovasVagas("");
        setShowAddForm(false);
    }

    function cancelarAdd() {
        setShowAddForm(false);
        setNovaNome("");
        setNovaDistancia("");
        setNovaTipo("UNISSEX");
        setNovoValor("");
        setNovasVagas("");
    }

    function deletar(m: Modalidade) {
        if (!m.isNew && setCategoriasParaDeletar) {
            setCategoriasParaDeletar(prev => [...prev, m.id]);
        }
        setModalidades(prev => prev.filter(x => x.id !== m.id));
    }

    function setNome(id: string, nome: string) {
        setModalidades(prev => prev.map(m => m.id === id ? { ...m, nome } : m));
    }
    function setDistancia(id: string, dist: string) {
        setModalidades(prev => prev.map(m => m.id === id ? { ...m, distancia: dist } : m));
    }
    function setTipo(id: string, tipo: "UNISSEX" | "SENIOR" | "PCD") {
        setModalidades(prev => prev.map(m => m.id === id ? { ...m, tipo } : m));
    }
    function setValor(id: string, valor: number) {
        setModalidades(prev => prev.map(m => m.id === id ? { ...m, valor } : m));
    }
    function setVagas(id: string, vagas: number | null) {
        setModalidades(prev => prev.map(m => m.id === id ? { ...m, vagasTotal: vagas } : m));
    }

    const totalVagas = modalidades.filter(m => m.vagasTotal !== null).reduce((a, m) => a + (m.vagasTotal ?? 0), 0);
    const temLimite = modalidades.some(m => m.vagasTotal !== null);
    const receita = modalidades.reduce((a, m) => a + (m.valor / 100) * (m.vagasTotal ?? 0), 0);

    return (
        <div className="space-y-5">
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                {/* Header */}
                <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                    <div>
                        <h2 className="text-sm font-semibold text-slate-800">Percursos e Categorias</h2>
                        <p className="text-xs text-slate-500 mt-0.5">Adicione as modalidades do evento com preço e limite de vagas</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setShowAddForm(true)}
                        disabled={showAddForm}
                        className="flex items-center gap-1.5 text-xs font-semibold text-white bg-[#ed7424] hover:bg-[#de5a1a] rounded-lg px-3 py-1.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <Plus className="w-3.5 h-3.5" />
                        Nova Categoria
                    </button>
                </div>

                {/* Category list */}
                <div className="p-5 space-y-3">
                    {modalidades.length === 0 && !showAddForm && (
                        <div className="py-10 flex flex-col items-center justify-center text-center">
                            <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mb-3">
                                <Users className="w-5 h-5 text-slate-400" />
                            </div>
                            <p className="text-sm font-medium text-slate-500">Nenhuma categoria criada</p>
                            <p className="text-xs text-slate-400 mt-0.5">Clique em "Nova Categoria" para começar</p>
                        </div>
                    )}

                    {modalidades.map(m => (
                        <div key={m.id} className="rounded-xl border border-slate-200 overflow-hidden">
                            {/* Row header: nome + distancia + tipo + delete */}
                            <div className="flex items-center gap-2 px-4 py-3 bg-slate-50/60 border-b border-slate-100">
                                <input
                                    type="text"
                                    value={m.nome}
                                    onChange={e => setNome(m.id, e.target.value)}
                                    placeholder="Nome da categoria"
                                    className={`flex-1 font-semibold text-slate-800 ${rowInputCls}`}
                                />
                                <input
                                    type="text"
                                    value={m.distancia}
                                    onChange={e => setDistancia(m.id, e.target.value)}
                                    placeholder="Ex: 5KM"
                                    className={`w-20 text-center text-slate-700 ${rowInputCls}`}
                                />
                                <select
                                    value={m.tipo}
                                    onChange={e => setTipo(m.id, e.target.value as "UNISSEX" | "SENIOR" | "PCD")}
                                    className={`text-slate-700 ${rowInputCls}`}
                                >
                                    <option value="UNISSEX">Geral</option>
                                    <option value="SENIOR">60+</option>
                                    <option value="PCD">PCD</option>
                                </select>
                                <button
                                    type="button"
                                    onClick={() => deletar(m)}
                                    className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                                >
                                    <Trash2 className="w-4 h-4" />
                                </button>
                            </div>

                            {/* Row body: valor + vagas */}
                            <div className="flex items-center gap-4 px-4 py-3">
                                <div className="flex flex-col gap-0.5 flex-1">
                                    <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Valor</span>
                                    <div className="flex items-center gap-1">
                                        <span className="text-[11px] text-slate-400 font-medium">R$</span>
                                        <input
                                            type="number"
                                            value={m.valor ? m.valor / 100 : ""}
                                            onChange={e => setValor(m.id, Math.round(parseFloat(e.target.value || "0") * 100))}
                                            placeholder="0,00"
                                            step="0.01" min="0"
                                            className="w-28 px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 text-right tabular-nums focus:outline-none focus:border-[#ed7424] focus:ring-2 focus:ring-[#ed7424]/20 transition-all"
                                        />
                                    </div>
                                </div>
                                <div className="w-px h-10 bg-slate-200" />
                                <div className="flex flex-col gap-0.5 flex-1">
                                    <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">Vagas</span>
                                    <input
                                        type="number"
                                        value={m.vagasTotal ?? ""}
                                        onChange={e => setVagas(m.id, e.target.value ? parseInt(e.target.value) : null)}
                                        placeholder="∞ Ilimitado"
                                        min="1"
                                        className="w-28 px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 text-right tabular-nums focus:outline-none focus:border-[#ed7424] focus:ring-2 focus:ring-[#ed7424]/20 transition-all"
                                    />
                                </div>
                            </div>
                        </div>
                    ))}

                    {/* Add form */}
                    {showAddForm && (
                        <div className="rounded-xl border-2 border-dashed border-[#ed7424]/40 overflow-hidden">
                            <div className="px-4 py-2.5 bg-orange-50/60 border-b border-[#ed7424]/20">
                                <p className="text-xs font-semibold text-[#ed7424]">Nova Categoria</p>
                            </div>
                            <div className="p-4 space-y-3">
                                <div className="flex gap-3">
                                    <div className="flex-1">
                                        <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Nome</label>
                                        <input
                                            type="text"
                                            value={novaNome}
                                            onChange={e => setNovaNome(e.target.value)}
                                            placeholder="Ex: 5KM Masculino"
                                            autoFocus
                                            className={inputCls}
                                        />
                                    </div>
                                    <div className="w-28">
                                        <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Distância</label>
                                        <input
                                            type="text"
                                            value={novaDistancia}
                                            onChange={e => setNovaDistancia(e.target.value)}
                                            placeholder="Ex: 5KM"
                                            className={inputCls}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-2">Tipo</label>
                                    <div className="flex gap-2">
                                        {(["UNISSEX", "SENIOR", "PCD"] as const).map(t => (
                                            <button
                                                key={t}
                                                type="button"
                                                onClick={() => setNovaTipo(t)}
                                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${novaTipo === t ? "bg-[#ed7424] text-white border-[#ed7424]" : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"}`}
                                            >
                                                {tipoLabel[t]}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                                <div className="flex gap-3">
                                    <div className="flex-1">
                                        <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Valor (R$)</label>
                                        <input
                                            type="number"
                                            value={novoValor}
                                            onChange={e => setNovoValor(e.target.value)}
                                            placeholder="0,00"
                                            step="0.01" min="0"
                                            className={inputCls}
                                        />
                                    </div>
                                    <div className="flex-1">
                                        <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Vagas (opcional)</label>
                                        <input
                                            type="number"
                                            value={novasVagas}
                                            onChange={e => setNovasVagas(e.target.value)}
                                            placeholder="∞ Ilimitado"
                                            min="1"
                                            className={inputCls}
                                        />
                                    </div>
                                </div>
                                <div className="flex justify-end gap-2 pt-1">
                                    <button
                                        type="button"
                                        onClick={cancelarAdd}
                                        className="px-4 py-2 text-xs font-semibold text-slate-500 hover:text-slate-700 border border-slate-200 hover:border-slate-300 rounded-lg transition-all"
                                    >
                                        Cancelar
                                    </button>
                                    <button
                                        type="button"
                                        onClick={adicionarCategoria}
                                        disabled={!novaNome.trim() || !novaDistancia.trim()}
                                        className="px-4 py-2 text-xs font-semibold text-white bg-[#ed7424] hover:bg-[#de5a1a] rounded-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                                    >
                                        Adicionar
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Summary bar */}
                {modalidades.length > 0 && (
                    <div className="px-5 pb-4">
                        <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl grid grid-cols-3 gap-4">
                            <div className="text-center">
                                <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Categorias</p>
                                <p className="text-lg font-bold text-slate-800">{modalidades.length}</p>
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
                )}
            </div>
        </div>
    );
}
