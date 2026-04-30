"use client";

import { Plus, Trash2, Users, GripVertical } from "lucide-react";
import { useState } from "react";
import type { Modalidade, FormData } from "../../page";

interface Props {
    modalidades: Modalidade[];
    setModalidades: React.Dispatch<React.SetStateAction<Modalidade[]>>;
    onDeletar: (m: Modalidade) => Promise<void>;
    formData: FormData;
    handleChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => void;
}

const tipoLabel: Record<string, string> = {
    UNISSEX: "Geral",
    SENIOR: "60+",
    PCD: "PCD",
};

const rowInputCls = "px-2 py-1.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424]/20 transition-all";
const inputCls = "w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:border-[#ed7424] focus:ring-2 focus:ring-[#ed7424]/20 transition-all";

// ─── Main Component ───────────────────────────────────────────────────────────

export function CategoriesStep({ modalidades, setModalidades, onDeletar, formData, handleChange }: Props) {
    const [showAddForm, setShowAddForm] = useState(false);
    const [novaNome, setNovaNome] = useState("");
    const [novaDistancia, setNovaDistancia] = useState("");
    const [novaTipo, setNovaTipo] = useState<"UNISSEX" | "SENIOR" | "PCD">("UNISSEX");
    const [novaDescricao, setNovaDescricao] = useState("");

    // Drag-and-drop
    const [dragIdx, setDragIdx] = useState<number | null>(null);
    const [overIdx, setOverIdx] = useState<number | null>(null);

    function adicionarCategoria() {
        if (!novaNome.trim() || !novaDistancia.trim()) return;
        const dist = novaDistancia.trim().toUpperCase();
        const distFinal = dist.endsWith("KM") ? dist : `${dist}KM`;
        setModalidades(prev => [...prev, {
            id: `new_${Date.now()}_${Math.random().toString(36).slice(2)}`,
            nome: novaNome.trim(),
            distancia: distFinal,
            tipo: novaTipo,
            descricao: novaDescricao.trim() || undefined,
            isNew: true,
        }]);
        setNovaNome("");
        setNovaDistancia("");
        setNovaTipo("UNISSEX");
        setNovaDescricao("");
        setShowAddForm(false);
    }

    function cancelarAdd() {
        setShowAddForm(false);
        setNovaNome("");
        setNovaDistancia("");
        setNovaTipo("UNISSEX");
        setNovaDescricao("");
    }

    async function deletar(m: Modalidade) {
        await onDeletar(m);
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
    function setDescricao(id: string, descricao: string) {
        setModalidades(prev => prev.map(m => m.id === id ? { ...m, descricao } : m));
    }

    function reordenar(fromIdx: number, toIdx: number) {
        const novo = [...modalidades];
        const [item] = novo.splice(fromIdx, 1);
        novo.splice(toIdx, 0, item);
        setModalidades(novo);
    }

    return (
        <div className="space-y-5">
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                {/* Header */}
                <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
                    <div>
                        <h2 className="text-sm font-semibold text-slate-800">Percursos e Modalidades</h2>
                        <p className="text-xs text-slate-500 mt-0.5">Adicione as modalidades do evento. O preço é definido por kit.</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setShowAddForm(true)}
                        disabled={showAddForm}
                        className="flex items-center gap-1.5 text-xs font-semibold text-white bg-[#ed7424] hover:bg-[#de5a1a] rounded-lg px-3 py-1.5 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        <Plus className="w-3.5 h-3.5" />
                        Nova Modalidade
                    </button>
                </div>

                {/* Category list */}
                <div className="p-5 space-y-3">
                    {modalidades.length === 0 && !showAddForm && (
                        <div className="py-10 flex flex-col items-center justify-center text-center">
                            <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mb-3">
                                <Users className="w-5 h-5 text-slate-400" />
                            </div>
                            <p className="text-sm font-medium text-slate-500">Nenhuma modalidade criada</p>
                            <p className="text-xs text-slate-400 mt-0.5">Clique em "Nova Modalidade" para começar</p>
                        </div>
                    )}

                    {modalidades.map((m, idx) => (
                        <div
                            key={m.id}
                            draggable={true}
                            onDragStart={(e) => {
                                setDragIdx(idx);
                                e.dataTransfer.effectAllowed = "move";
                            }}
                            onDragOver={(e) => {
                                e.preventDefault();
                                if (overIdx !== idx) setOverIdx(idx);
                            }}
                            onDrop={(e) => {
                                e.preventDefault();
                                if (dragIdx !== null && dragIdx !== idx) reordenar(dragIdx, idx);
                                setDragIdx(null);
                                setOverIdx(null);
                            }}
                            onDragEnd={() => { setDragIdx(null); setOverIdx(null); }}
                            className={`rounded-xl border overflow-hidden transition-all select-none ${
                                dragIdx === idx
                                    ? "opacity-40 border-slate-300 shadow-none"
                                    : overIdx === idx && dragIdx !== null
                                        ? "border-[#ed7424] ring-2 ring-[#ed7424]/20 shadow-sm"
                                        : "border-slate-200"
                            }`}
                        >
                            {/* Row header: grip + nome + distancia + tipo + delete */}
                            <div className="flex items-center gap-2 px-3 py-3 bg-slate-50/60 border-b border-slate-100">
                                <div className="cursor-grab active:cursor-grabbing text-slate-300 hover:text-slate-500 transition-colors shrink-0 px-0.5">
                                    <GripVertical className="w-4 h-4" />
                                </div>
                                <input
                                    type="text"
                                    value={m.nome}
                                    onChange={e => setNome(m.id, e.target.value)}
                                    placeholder="Nome da modalidade"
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

                            {/* Description row */}
                            <div className="px-10 py-2 bg-white">
                                <input
                                    type="text"
                                    value={m.descricao ?? ""}
                                    onChange={e => setDescricao(m.id, e.target.value)}
                                    placeholder="Descrição da modalidade (opcional)"
                                    className="w-full text-sm text-slate-600 bg-transparent border-none outline-none placeholder:text-slate-300"
                                />
                            </div>
                        </div>
                    ))}

                    {/* Add form */}
                    {showAddForm && (
                        <div className="rounded-xl border-2 border-dashed border-[#ed7424]/40 overflow-hidden">
                            <div className="px-4 py-2.5 bg-orange-50/60 border-b border-[#ed7424]/20">
                                <p className="text-xs font-semibold text-[#ed7424]">Nova Modalidade</p>
                            </div>
                            <div className="p-4 space-y-3">
                                <div className="flex gap-3">
                                    <div className="flex-1">
                                        <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Nome</label>
                                        <input
                                            type="text"
                                            value={novaNome}
                                            onChange={e => setNovaNome(e.target.value)}
                                            placeholder="Ex: Corrida 5KM"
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
                                    <label className="block text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">Descrição (opcional)</label>
                                    <input
                                        type="text"
                                        value={novaDescricao}
                                        onChange={e => setNovaDescricao(e.target.value)}
                                        placeholder="Breve descrição exibida abaixo do título"
                                        className={inputCls}
                                    />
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
                        <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-center">
                            <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Modalidades</p>
                            <p className="text-lg font-bold text-slate-800">{modalidades.length}</p>
                        </div>
                    </div>
                )}
            </div>

            {/* Capacidade */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100">
                    <h2 className="text-sm font-semibold text-slate-800">Capacidade do Evento</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Limite geral de inscrições. Deixe em branco para sem limite.</p>
                </div>
                <div className="p-6">
                    <div className="space-y-1.5">
                        <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide">Limite de Inscrições</label>
                        <input
                            type="number"
                            name="limiteInscricoes"
                            value={formData.limiteInscricoes}
                            onChange={handleChange}
                            min="1"
                            placeholder="Sem limite"
                            className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#ed7424]/20 focus:border-[#ed7424] transition-all"
                        />
                        <p className="text-xs text-slate-400 mt-1">Número máximo de inscrições confirmadas no evento. Cada kit também pode ter sua própria cota.</p>
                    </div>
                </div>
            </div>
        </div>
    );
}
