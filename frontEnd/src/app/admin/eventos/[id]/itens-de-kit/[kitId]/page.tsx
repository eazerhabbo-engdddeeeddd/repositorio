'use client';

import { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, Save, Loader2, Package, AlertCircle, Check, Shirt, DollarSign, TrendingUp, Hash, Activity } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { apiFetch } from '@/lib/api';

// ── Tipos ──────────────────────────────────────────────────────────────────

interface TamanhoEstoque {
  id: string;
  nome: string;
  ordem: number;
  quantidade: number;
  quantidadeVendida: number;
}

interface ItemEstoque {
  id: string;
  nome: string;
  descricao: string | null;
  isOpcional: boolean;
  preco: number | null;
  quantidade: number | null;
  quantidadeExtra: number;
  quantidadeVendida: number;
  valorArrecadado: number;
  temTamanhos: boolean;
  tamanhos: TamanhoEstoque[];
}

interface KitEstoque {
  id: string;
  nome: string;
  quantidade: number | null;
  quantidadeVendida: number;
  itens: ItemEstoque[];
}

interface ItemEdit {
  quantidade: number | null;
  quantidadeExtra: number;
  tamanhos: { id: string; quantidade: number }[];
}

// ── Helpers ────────────────────────────────────────────────────────────────

function formatCurrency(centavos: number) {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

function itemToEdit(item: ItemEstoque): ItemEdit {
  return {
    quantidade: item.quantidade,
    quantidadeExtra: item.quantidadeExtra,
    tamanhos: item.tamanhos.map((t) => ({ id: t.id, quantidade: t.quantidade })),
  };
}

// ── Componente ─────────────────────────────────────────────────────────────

export default function KitDetalhePage() {
  const params = useParams();
  const eventoId = params.id as string;
  const kitId = params.kitId as string;

  const [kit, setKit] = useState<KitEstoque | null>(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [eventoNome, setEventoNome] = useState('');

  // Edições locais
  const [edits, setEdits] = useState<Record<string, ItemEdit>>({});
  const [kitQtdEdit, setKitQtdEdit] = useState<number | null | undefined>(undefined);
  const [dirty, setDirty] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState<Set<string>>(new Set());
  const [savingKit, setSavingKit] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [savedItems, setSavedItems] = useState<Set<string>>(new Set());
  const [toastMsg, setToastMsg] = useState('');

  // ── Fetch ────────────────────────────────────────────────────────────────

  const carregarDados = useCallback(async () => {
    setLoading(true);
    setErro(null);
    try {
      const [estoqueRes, eventoRes] = await Promise.all([
        apiFetch(`/kits/evento/${eventoId}/estoque`),
        apiFetch(`/eventos/${eventoId}`),
      ]);
      if (!estoqueRes.ok) throw new Error('Erro estoque');
      const estoqueData = await estoqueRes.json();
      const eventoData = eventoRes.ok ? await eventoRes.json() : {};
      const found = (estoqueData.kits ?? []).find((k: KitEstoque) => k.id === kitId);
      setKit(found ?? null);
      setEventoNome(eventoData.evento?.titulo ?? eventoData.titulo ?? '');
    } catch {
      setErro('Erro ao carregar dados de estoque.');
    } finally {
      setLoading(false);
    }
  }, [eventoId, kitId]);

  useEffect(() => { carregarDados(); }, [carregarDados]);

  // ── Helpers de edição ──────────────────────────────────────────────────

  function getEdit(item: ItemEstoque): ItemEdit {
    return edits[item.id] ?? itemToEdit(item);
  }

  function updateItemField(itemId: string, item: ItemEstoque, field: keyof Omit<ItemEdit, 'tamanhos'>, value: number | null) {
    setEdits((prev) => ({
      ...prev,
      [itemId]: { ...(prev[itemId] ?? itemToEdit(item)), [field]: value },
    }));
    setDirty((prev) => new Set([...prev, itemId]));
    setFieldErrors((prev) => { const n = { ...prev }; delete n[itemId]; return n; });
  }

  function updateTamanhoQtd(itemId: string, item: ItemEstoque, tamanhoId: string, value: number) {
    const edit = getEdit(item);
    const tamanhos = edit.tamanhos.map((t) =>
      t.id === tamanhoId ? { ...t, quantidade: Math.max(0, value) } : t,
    );
    setEdits((prev) => ({ ...prev, [itemId]: { ...edit, tamanhos } }));
    setDirty((prev) => new Set([...prev, itemId]));
    setFieldErrors((prev) => { const n = { ...prev }; delete n[itemId]; return n; });
  }

  // ── Save logic ─────────────────────────────────────────────────────────

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3000);
  };

  const markSaved = (itemId: string) => {
    setSavedItems((prev) => new Set([...prev, itemId]));
    setTimeout(() => setSavedItems((prev) => { const n = new Set(prev); n.delete(itemId); return n; }), 2000);
  };

  const saveItem = useCallback(async (item: ItemEstoque, showItemToast = true) => {
    const edit = edits[item.id] ?? itemToEdit(item);
    const prevEdit = itemToEdit(item);
    setSaving((prev) => new Set([...prev, item.id]));
    try {
      const res = await apiFetch(`/kits/item/${item.id}/estoque`, {
        method: 'PATCH',
        body: JSON.stringify(edit),
      });
      if (!res.ok) throw new Error('Falha ao salvar');
      setKit((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          itens: prev.itens.map((i) => {
            if (i.id !== item.id) return i;
            return {
              ...i,
              quantidade: edit.quantidade,
              quantidadeExtra: edit.quantidadeExtra,
              tamanhos: i.tamanhos.map((t) => {
                const te = edit.tamanhos.find((x) => x.id === t.id);
                return te ? { ...t, quantidade: te.quantidade } : t;
              }),
            };
          }),
        };
      });
      setDirty((prev) => { const n = new Set(prev); n.delete(item.id); return n; });
      setFieldErrors((prev) => { const n = { ...prev }; delete n[item.id]; return n; });
      if (showItemToast) markSaved(item.id);
    } catch {
      setEdits((prev) => ({ ...prev, [item.id]: prevEdit }));
      setFieldErrors((prev) => ({ ...prev, [item.id]: 'Erro ao salvar. Tente novamente.' }));
    } finally {
      setSaving((prev) => { const n = new Set(prev); n.delete(item.id); return n; });
    }
  }, [edits]);

  const saveKitQuantidade = async () => {
    if (!kit) return;
    const novaQtd = kitQtdEdit !== undefined ? kitQtdEdit : kit.quantidade;
    setSavingKit(true);
    try {
      const res = await apiFetch(`/kits/${kit.id}/quantidade`, {
        method: 'PATCH',
        body: JSON.stringify({ quantidade: novaQtd }),
      });
      if (!res.ok) throw new Error('Falha ao salvar kit');
      setKit((prev) => prev ? { ...prev, quantidade: novaQtd ?? null } : prev);
      setKitQtdEdit(undefined);
      showToast('Limite do kit atualizado!');
    } catch {
      alert('Erro ao salvar limite do kit. Tente novamente.');
    } finally {
      setSavingKit(false);
    }
  };

  const saveAll = async () => {
    if (!kit) return;
    const dirtyItems = kit.itens.filter((i) => dirty.has(i.id));
    if (dirtyItems.length === 0) return;
    await Promise.all(dirtyItems.map((i) => saveItem(i, false)));
    showToast('Estoque atualizado com sucesso!');
  };

  // ── Render ───────────────────────────────────────────────────────────────

  const dirtyCount = kit ? kit.itens.filter((i) => dirty.has(i.id)).length : 0;

  const inputClass = "px-4 py-2.5 text-sm font-semibold border border-slate-200 rounded-xl bg-slate-50 hover:bg-white focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424] transition-all w-full md:w-32 shadow-sm text-slate-800";
  const labelClass = "text-[11px] font-bold text-slate-500 uppercase tracking-widest pl-1 mb-1.5 block";

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50/50 flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-[#ed7424] animate-spin" />
      </div>
    );
  }

  if (erro || !kit) {
    return (
      <div className="min-h-screen bg-slate-50/50 flex flex-col items-center justify-center gap-5">
        <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center">
          <AlertCircle className="w-8 h-8 text-red-500" />
        </div>
        <p className="text-slate-700 font-semibold text-lg">{erro ?? 'Kit não encontrado.'}</p>
        <Link
          href={`/admin/eventos/${eventoId}/itens-de-kit`}
          className="px-5 py-2.5 bg-[#ed7424] hover:bg-[#de5a1a] transition-colors shadow-lg shadow-orange-500/25 text-white rounded-xl text-sm font-bold"
        >
          Voltar aos kits
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50/50 pb-20">
      <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-8 md:py-12 space-y-8">

        {/* Header */}
        <div>
          <Link
            href={`/admin/eventos/${eventoId}/itens-de-kit`}
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-slate-900 transition-colors mb-6 bg-white px-4 py-2 rounded-full shadow-sm border border-slate-200"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar aos kits
          </Link>

          <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight flex items-center gap-3">
            <Package className="w-8 h-8 text-[#ed7424]" />
            {kit.nome}
          </h1>
          {eventoNome && <p className="text-base text-slate-500 mt-2 font-medium">{eventoNome}</p>}
        </div>

        {/* Resumo + Limite do kit */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-100">
            <div className="p-6 md:p-8 flex items-center gap-4 hover:bg-slate-50/50 transition-colors">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center shrink-0 border border-slate-200/50">
                <Hash className="w-5 h-5 text-slate-600" />
              </div>
              <div>
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">Tipos de Itens</p>
                <p className="text-2xl font-black text-slate-800 leading-none">{kit.itens.length}</p>
              </div>
            </div>

            <div className="p-6 md:p-8 flex items-center gap-4 hover:bg-slate-50/50 transition-colors">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center shrink-0 border border-emerald-100/50">
                <TrendingUp className="w-5 h-5 text-emerald-600" />
              </div>
              <div>
                <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">Kits Vendidos</p>
                <p className="text-2xl font-black text-emerald-700 leading-none">{kit.quantidadeVendida}</p>
              </div>
            </div>

            {kit.itens.some((i) => i.preco) ? (
              <div className="p-6 md:p-8 flex items-center gap-4 hover:bg-slate-50/50 transition-colors">
                <div className="w-12 h-12 rounded-2xl bg-orange-50 flex items-center justify-center shrink-0 border border-[#ed7424]/20">
                  <DollarSign className="w-5 h-5 text-orange-600" />
                </div>
                <div>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">Adicionais</p>
                  <p className="text-xl md:text-2xl font-black text-[#ed7424] leading-none tracking-tight">
                    {formatCurrency(kit.itens.reduce((s, i) => s + i.valorArrecadado, 0))}
                  </p>
                </div>
              </div>
            ) : (
              <div className="p-6 md:p-8 flex items-center justify-center text-center bg-slate-50/30">
                <span className="text-sm font-semibold text-slate-400">Nenhum item pago adicional</span>
              </div>
            )}
          </div>

          {/* Limite editável */}
          <div className="bg-slate-50/80 p-6 md:p-8 border-t border-slate-100">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-slate-200 border border-slate-300 flex items-center justify-center shrink-0">
                  <Activity className="w-4 h-4 text-slate-600" />
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-800">Corte Geral de Vendas</p>
                  <p className="text-xs text-slate-500 mt-0.5">Configure um limite máximo de kits ofertados.</p>
                </div>
              </div>

              <div className="flex items-center gap-3 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm w-full md:w-auto">
                <input
                  type="number"
                  min={1}
                  value={kitQtdEdit !== undefined ? (kitQtdEdit ?? '') : (kit.quantidade ?? '')}
                  placeholder="Ilimitado"
                  onChange={(e) => setKitQtdEdit(e.target.value ? parseInt(e.target.value) : null)}
                  className="px-3 py-2 text-sm font-bold bg-transparent focus:outline-none w-full md:w-28 text-center text-slate-800 placeholder-slate-400"
                />
                <button
                  onClick={saveKitQuantidade}
                  disabled={savingKit}
                  className="flex items-center justify-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-bold transition-colors disabled:opacity-50 shrink-0"
                >
                  {savingKit ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  Salvar Limite
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Gráfico — itens mais vendidos */}
        {kit.itens.some((i) => i.quantidadeVendida > 0) && (
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 md:p-8">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-6 flex items-center gap-2">
              <TrendingUp className="w-4 h-4" />
              Performance de Itens
            </p>
            <div className="space-y-4">
              {[...kit.itens]
                .filter((i) => i.quantidadeVendida > 0)
                .sort((a, b) => b.quantidadeVendida - a.quantidadeVendida)
                .map((item) => {
                  const max = Math.max(...kit.itens.map((i) => i.quantidadeVendida));
                  const pct = max > 0 ? (item.quantidadeVendida / max) * 100 : 0;
                  return (
                    <div key={item.id} className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                      <span className="text-sm font-bold text-slate-700 sm:w-48 shrink-0 truncate">{item.nome}</span>
                      <div className="flex-1 flex items-center gap-3">
                        <div className="flex-1 h-3 bg-slate-100 rounded-full overflow-hidden shadow-inner">
                          <div
                            className="h-full bg-gradient-to-r from-[#ed7424] to-[#de5a1a] rounded-full transition-all duration-1000 ease-out"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="text-sm font-black text-slate-800 w-12 text-right shrink-0 bg-slate-50 px-2 py-1 rounded-lg border border-slate-100">
                          {item.quantidadeVendida}
                        </span>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        {/* Master Header for List */}
        <div className="flex items-center justify-between mt-8 mb-4 px-2">
          <h2 className="text-lg font-extrabold text-slate-800 flex items-center gap-2">
            <Shirt className="w-5 h-5 text-[#ed7424]" />
            Inventário de Itens
          </h2>
          <button
            onClick={saveAll}
            disabled={dirtyCount === 0}
            className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] shadow-lg shadow-orange-500/25 hover:shadow-orange-500/40 hover:-translate-y-0.5 disabled:opacity-50 disabled:hover:translate-y-0 text-white text-sm font-bold rounded-xl transition-all"
          >
            <Save className="w-4 h-4" />
            Salvar Alterações Globais {dirtyCount > 0 && `(${dirtyCount})`}
          </button>
        </div>

        {/* Lista de itens (Cards) */}
        <div className="space-y-6">
          {kit.itens.map((item) => {
            const edit = getEdit(item);
            const isSaving = saving.has(item.id);
            const hasError = !!fieldErrors[item.id];
            const wasSaved = savedItems.has(item.id);
            const isDirty = dirty.has(item.id);

            return (
              <div key={item.id} className="bg-white rounded-3xl p-6 md:p-8 border border-slate-200 shadow-sm transition-all hover:border-[#ed7424]/30 group">

                {/* Item header */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5 mb-5">
                  <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
                    <div className="w-10 h-10 rounded-full bg-orange-50 flex items-center justify-center shrink-0 group-hover:bg-[#ed7424]/10 transition-colors">
                      <Package className="w-5 h-5 text-orange-600" />
                    </div>
                    <div>
                      <h3 className="text-lg font-extrabold text-slate-900 leading-tight">{item.nome}</h3>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 self-start md:self-auto w-full md:w-auto p-3 md:p-0 bg-slate-50 md:bg-transparent rounded-xl md:rounded-none">
                    {hasError && (
                      <span className="text-xs font-bold text-red-500 flex items-center gap-1.5 bg-red-50 px-2 py-1 rounded-md">
                        <AlertCircle className="w-4 h-4" />
                        {fieldErrors[item.id]}
                      </span>
                    )}
                    {wasSaved && (
                      <span className="text-xs font-bold text-emerald-600 flex items-center gap-1.5 bg-emerald-50 px-2 py-1 rounded-md">
                        <Check className="w-4 h-4" />
                        Salvo
                      </span>
                    )}
                    <div className="flex-1 md:hidden" />
                    <button
                      onClick={() => saveItem(item)}
                      disabled={isSaving || !isDirty}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 disabled:opacity-50 disabled:bg-slate-50 disabled:text-slate-400 text-sm font-bold rounded-xl transition-colors border border-slate-200/60"
                    >
                      {isSaving ? <Loader2 className="w-4 h-4 animate-spin text-slate-500" /> : <Save className="w-4 h-4 text-slate-500" />}
                      Salvar Item
                    </button>
                  </div>
                </div>

                {/* Campos editáveis do item */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6 mt-6">
                  <div>
                    <label className={labelClass}>Lote Total</label>
                    <input
                      type="number"
                      min={0}
                      value={edit.quantidade ?? ''}
                      placeholder="Ilimitado"
                      onChange={(e) => updateItemField(item.id, item, 'quantidade', e.target.value ? parseInt(e.target.value) : null)}
                      onBlur={() => { if (dirty.has(item.id)) saveItem(item, false); }}
                      className={`${inputClass} w-full ${hasError ? 'border-red-400 focus:border-red-400 focus:ring-red-400/30 ring-1 ring-red-400/50' : ''}`}
                    />
                  </div>
                  <div>
                    <label className={labelClass}>Estoque Extra</label>
                    <input
                      type="number"
                      min={0}
                      value={edit.quantidadeExtra || ''}
                      placeholder="0"
                      onChange={(e) => updateItemField(item.id, item, 'quantidadeExtra', parseInt(e.target.value) || 0)}
                      onBlur={() => { if (dirty.has(item.id)) saveItem(item, false); }}
                      className={`${inputClass} w-full ${hasError ? 'border-red-400 focus:border-red-400 focus:ring-red-400/30 ring-1 ring-red-400/50' : ''}`}
                    />
                  </div>
                  <div className="col-span-2 md:col-span-1">
                    <label className={labelClass}>Contagem Vendidos</label>
                    <div className="px-4 py-2.5 bg-slate-100 border border-slate-200 rounded-xl w-full text-base font-black text-slate-800 flex items-center gap-2">
                      <Check className="w-4 h-4 text-emerald-500" />
                      {item.quantidadeVendida}
                    </div>
                  </div>
                </div>

                {/* Tamanhos */}
                {item.temTamanhos && item.tamanhos.length > 0 && (
                  <div className="mt-8">
                    <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest pl-1 mb-4 flex items-center gap-2">
                      <Shirt className="w-4 h-4" />
                      Configuração por Tamanhos
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                      {item.tamanhos.map((t) => {
                        const editTamanho = edit.tamanhos.find((x) => x.id === t.id);
                        const qtdConfig = editTamanho?.quantidade ?? t.quantidade;
                        return (
                          <div key={t.id} className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex flex-col justify-between hover:border-slate-300 transition-colors">
                            <div className="flex items-start justify-between mb-3">
                              <span className="text-xl font-black text-slate-800 bg-white border border-slate-200 w-10 h-10 rounded-xl flex items-center justify-center shadow-sm">
                                {t.nome}
                              </span>
                              <div className="text-right">
                                <span className="block text-[10px] uppercase font-bold text-emerald-600/80 mb-0.5">Vendidos</span>
                                <span className="text-base font-black text-slate-800">{t.quantidadeVendida}</span>
                              </div>
                            </div>
                            <div>
                              <label className="text-[10px] uppercase font-bold text-slate-500 mb-1.5 block">Alocar em Estoque</label>
                              <input
                                type="number"
                                min={0}
                                value={qtdConfig || 0}
                                onChange={(e) => updateTamanhoQtd(item.id, item, t.id, Number(e.target.value))}
                                onBlur={() => { if (dirty.has(item.id)) saveItem(item, false); }}
                                className="w-full px-3 py-2 text-sm font-bold border border-slate-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424] text-center shadow-sm"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Toast flutuante */}
      {toastMsg && (
        <div className="fixed bottom-8 left-1/2 -translate-x-1/2 z-[200] bg-slate-900 border border-slate-800 text-white text-sm font-bold px-6 py-3.5 rounded-2xl shadow-2xl flex items-center gap-3 animate-enter">
          <div className="w-6 h-6 rounded-full bg-emerald-500/20 flex items-center justify-center">
            <Check className="w-4 h-4 text-emerald-400" />
          </div>
          {toastMsg}
        </div>
      )}
    </div>
  );
}
