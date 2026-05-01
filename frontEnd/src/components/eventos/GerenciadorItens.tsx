'use client';

import { useState } from 'react';
import { Plus, Trash2, ChevronDown, ChevronUp, Box } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import type { ItemEvento, TamanhoItemEvento } from '@/types/item-evento';

const TAMANHOS_PADRAO = ['PP', 'P', 'M', 'G', 'GG', 'XGG'];

interface Props {
  eventoId: string;
  itens: ItemEvento[];
  onChange: (itens: ItemEvento[]) => void;
}

const inputCls = "w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-4 focus:ring-[#ed7424]/10 focus:border-[#ed7424] transition-all";

export function GerenciadorItens({ eventoId, itens, onChange }: Props) {
  const [expandido, setExpandido] = useState<string | null>(null);
  const [salvando, setSalvando] = useState<Record<string, boolean>>({});
  const [novoTamanho, setNovoTamanho] = useState<Record<string, string>>({});
  const [erro, setErro] = useState<string | null>(null);

  function atualizar<K extends keyof ItemEvento>(id: string, campo: K, valor: ItemEvento[K]) {
    onChange(itens.map(i => i.id === id ? { ...i, [campo]: valor } : i));
  }

  function atualizarTamanho<K extends keyof TamanhoItemEvento>(itemId: string, tamId: string, campo: K, valor: TamanhoItemEvento[K]) {
    onChange(itens.map(i => {
      if (i.id !== itemId) return i;
      return {
        ...i,
        tamanhos: i.tamanhos.map(t => t.id === tamId ? { ...t, [campo]: valor } : t),
      };
    }));
  }

  function adicionarTamanho(itemId: string, nome: string) {
    if (!nome.trim()) return;
    const novo: TamanhoItemEvento = {
      id: `temp-${Date.now()}`,
      nome: nome.trim().toUpperCase(),
      ordem: itens.find(i => i.id === itemId)?.tamanhos.length ?? 0,
      quantidadeTotal: 0,
      quantidadeUsada: 0,
    };
    onChange(itens.map(i => i.id === itemId ? { ...i, tamanhos: [...i.tamanhos, novo] } : i));
    setNovoTamanho(prev => ({ ...prev, [itemId]: '' }));
  }

  function removerTamanho(itemId: string, tamId: string) {
    onChange(itens.map(i => i.id === itemId
      ? { ...i, tamanhos: i.tamanhos.filter(t => t.id !== tamId) }
      : i
    ));
  }

  function carregarTamanhosPadrao(itemId: string) {
    const item = itens.find(i => i.id === itemId);
    if (!item) return;
    const existentes = new Set(item.tamanhos.map(t => t.nome));
    const novos: TamanhoItemEvento[] = TAMANHOS_PADRAO
      .filter(n => !existentes.has(n))
      .map((n, idx) => ({
        id: `temp-${Date.now()}-${idx}`,
        nome: n,
        ordem: item.tamanhos.length + idx,
        quantidadeTotal: 0,
        quantidadeUsada: 0,
      }));
    onChange(itens.map(i => i.id === itemId ? { ...i, tamanhos: [...i.tamanhos, ...novos] } : i));
  }

  async function salvarItem(item: ItemEvento) {
    setSalvando(prev => ({ ...prev, [item.id]: true }));
    try {
      const payload = {
        nome: item.nome,
        descricao: item.descricao || undefined,
        temTamanhos: item.temTamanhos,
        quantidadeTotal: item.temTamanhos ? undefined : (item.quantidadeTotal ?? undefined),
        ordem: item.ordem,
        tamanhos: item.tamanhos.map((t, idx) => ({
          id: t.id.startsWith('temp-') ? undefined : t.id,
          nome: t.nome,
          ordem: idx,
          quantidadeTotal: t.quantidadeTotal,
        })),
      };

      const isNew = item.id.startsWith('temp-');
      if (isNew) {
        const r = await apiFetch('/itens-evento', {
          method: 'POST',
          body: JSON.stringify({ ...payload, eventoId }),
        });
        if (r.ok) {
          const body = await r.json();
          setErro(null);
          onChange(itens.map(i => i.id === item.id ? body.item : i));
        } else {
          const body = await r.json().catch(() => ({}));
          setErro(body.error ?? 'Erro ao salvar item');
        }
      } else {
        const r = await apiFetch(`/itens-evento/${item.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        if (r.ok) {
          const body = await r.json();
          setErro(null);
          onChange(itens.map(i => i.id === item.id ? body.item : i));
        } else {
          const body = await r.json().catch(() => ({}));
          setErro(body.error ?? 'Erro ao salvar item');
        }
      }
    } catch { /* silent */ } finally {
      setSalvando(prev => ({ ...prev, [item.id]: false }));
    }
  }

  async function removerItem(item: ItemEvento) {
    if (!item.id.startsWith('temp-')) {
      const r = await apiFetch(`/itens-evento/${item.id}`, { method: 'DELETE' }).catch(() => null);
      if (!r?.ok) {
        setErro('Não foi possível remover o item');
        return;
      }
    }
    setErro(null);
    onChange(itens.filter(i => i.id !== item.id));
    if (expandido === item.id) setExpandido(null);
  }

  function adicionarNovoItem() {
    const novo: ItemEvento = {
      id: `temp-${Date.now()}`,
      nome: '',
      descricao: null,
      temTamanhos: false,
      quantidadeTotal: null,
      quantidadeUsada: 0,
      ordem: itens.length,
      tamanhos: [],
    };
    onChange([...itens, novo]);
    setExpandido(novo.id);
  }

  return (
    <div className="space-y-3">
      {itens.map((item) => (
        <div key={item.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          {/* Header */}
          <div className="flex items-center gap-3 px-5 py-4">
            <div className="w-8 h-8 rounded-lg bg-[#ed7424]/10 flex items-center justify-center shrink-0">
              <Box className="w-4 h-4 text-[#ed7424]" />
            </div>
            <input
              value={item.nome}
              onChange={e => atualizar(item.id, 'nome', e.target.value)}
              onBlur={() => item.nome.trim() && salvarItem(item)}
              placeholder="Nome do item"
              className="flex-1 text-sm font-semibold text-slate-800 bg-transparent border-none outline-none placeholder-slate-300"
            />
            <div className="flex items-center gap-2 shrink-0">
              {salvando[item.id] && (
                <span className="text-[10px] text-slate-400">salvando…</span>
              )}
              <button
                type="button"
                onClick={() => removerItem(item)}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setExpandido(expandido === item.id ? null : item.id)}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-slate-400 hover:bg-slate-100 transition-colors"
              >
                {expandido === item.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Body */}
          {expandido === item.id && (
            <div className="border-t border-slate-100 px-5 py-5 space-y-5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">Descrição</label>
                <input
                  value={item.descricao ?? ''}
                  onChange={e => atualizar(item.id, 'descricao', e.target.value)}
                  onBlur={() => item.nome.trim() && salvarItem(item)}
                  placeholder="Descrição curta do item"
                  className={inputCls}
                />
              </div>

              {/* Toggle: tem tamanhos */}
              <div className={`p-4 rounded-xl border transition-colors ${item.temTamanhos ? 'bg-orange-50/50 border-[#ed7424]/30' : 'bg-slate-50 border-transparent'}`}>
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">Possui Tamanhos</p>
                    <p className="text-[11px] text-slate-500 leading-tight mt-0.5 pr-4">Roupas, calçados, acessórios (PP, P, M…)</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const next = { ...item, temTamanhos: !item.temTamanhos, quantidadeTotal: !item.temTamanhos ? null : item.quantidadeTotal };
                      onChange(itens.map(i => i.id === item.id ? next : i));
                      if (next.nome.trim()) salvarItem(next);
                    }}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors mt-0.5 ${item.temTamanhos ? 'bg-[#ed7424]' : 'bg-slate-300'}`}
                  >
                    <span className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${item.temTamanhos ? 'translate-x-6' : 'translate-x-1'}`} />
                  </button>
                </div>
              </div>

              {/* Quantidade total (sem tamanhos) */}
              {!item.temTamanhos && (
                <div>
                  <label className="block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5">Quantidade Total em Estoque</label>
                  <input
                    type="number"
                    min={0}
                    value={item.quantidadeTotal ?? ''}
                    onChange={e => atualizar(item.id, 'quantidadeTotal', e.target.value === '' ? null : parseInt(e.target.value))}
                    onBlur={() => item.nome.trim() && salvarItem(item)}
                    placeholder="Ex: 900"
                    className={inputCls}
                  />
                </div>
              )}

              {/* Tamanhos com quantidade individual */}
              {item.temTamanhos && (
                <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                    <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Tamanhos Disponíveis</p>
                    <button
                      type="button"
                      onClick={() => carregarTamanhosPadrao(item.id)}
                      className="text-xs font-semibold text-[#ed7424] hover:text-[#de5a1a] bg-orange-50 hover:bg-orange-100 px-3 py-1.5 rounded-lg transition-colors"
                    >
                      Carregar Grade Padrão (PP–XGG)
                    </button>
                  </div>

                  {item.tamanhos.length > 0 && (() => {
                    const totalDistribuido = item.tamanhos.reduce((s, t) => s + (t.quantidadeTotal || 0), 0);
                    return (
                      <div className="mb-4 space-y-2">
                        <div className="flex items-center justify-between text-xs mb-3">
                          <span className="font-semibold text-slate-600 uppercase tracking-wide">Distribuição por Tamanho</span>
                          <span className="font-bold text-slate-500">{totalDistribuido} un.</span>
                        </div>
                        <div className="grid grid-cols-3 gap-3">
                          {item.tamanhos.map(t => (
                            <div key={t.id} className="flex flex-col gap-1 bg-white border border-slate-200 rounded-xl p-2.5">
                              <span className="text-xs font-bold text-slate-700 truncate leading-tight">{t.nome}</span>
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="number"
                                  min={0}
                                  value={t.quantidadeTotal}
                                  onChange={e => atualizarTamanho(item.id, t.id, 'quantidadeTotal', parseInt(e.target.value) || 0)}
                                  onBlur={() => item.nome.trim() && salvarItem(item)}
                                  className="flex-1 min-w-0 w-full px-2 py-1.5 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424]"
                                />
                                <span className="text-[10px] text-slate-400 shrink-0">un.</span>
                                <button
                                  type="button"
                                  onClick={() => removerTamanho(item.id, t.id)}
                                  className="p-1 text-slate-300 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors shrink-0"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })()}

                  <div className="flex items-center shrink-0">
                    <input
                      value={novoTamanho[item.id] ?? ''}
                      onChange={e => setNovoTamanho(prev => ({ ...prev, [item.id]: e.target.value }))}
                      onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); adicionarTamanho(item.id, novoTamanho[item.id] ?? ''); } }}
                      placeholder="Ex: G2..."
                      className="w-24 px-3 py-1.5 bg-white border border-slate-200 rounded-l-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424] focus:z-10 relative"
                    />
                    <button
                      type="button"
                      onClick={() => adicionarTamanho(item.id, novoTamanho[item.id] ?? '')}
                      className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 border border-slate-800 text-white text-sm font-semibold rounded-r-lg transition-colors z-0"
                    >
                      Add
                    </button>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={() => item.nome.trim() && salvarItem(item)}
                disabled={salvando[item.id]}
                className="w-full py-2.5 bg-[#ed7424] hover:bg-[#d4611a] disabled:opacity-50 text-white text-sm font-semibold rounded-xl transition-colors"
              >
                {salvando[item.id] ? 'Salvando…' : 'Salvar Item'}
              </button>
            </div>
          )}
        </div>
      ))}

      {erro && (
        <p className="text-sm text-red-500 text-center px-2">{erro}</p>
      )}
      <button
        type="button"
        onClick={adicionarNovoItem}
        className="w-full py-4 border-2 border-dashed border-slate-200 rounded-2xl text-sm font-semibold text-slate-500 hover:border-[#ed7424] hover:text-[#ed7424] hover:bg-orange-50/30 transition-all flex items-center justify-center gap-2"
      >
        <Plus className="w-4 h-4" />
        Cadastrar Item
      </button>
    </div>
  );
}
