'use client';

import { useState } from 'react';
import { Plus, Trash2, ChevronDown, ChevronUp, Package, Users, DollarSign } from 'lucide-react';

// Tipos
export interface Tamanho {
  id: string;
  nome: string;
  ordem: number;
}

export interface ItemKit {
  id: string;
  nome: string;
  descricao: string;
  temTamanhos: boolean;
  isOpcional: boolean; // false = sempre incluso no kit; true = atleta seleciona durante inscrição
  preco: number | null; // null = incluso no kit; valor em centavos = item opcional pago
  quantidade: number | null; // espelha kit.quantidade; null = sem limite
  quantidadeExtra: number; // unidades extras produzidas individualmente
  tamanhos: Tamanho[];
  ordem: number;
}

export interface Kit {
  id: string;
  nome: string;
  descricao: string;
  quantidade: number | null;
  itens: ItemKit[];
  ordem: number;
}

interface GerenciadorKitsProps {
  kits: Kit[];
  onChange: (kits: Kit[]) => void;
  totalVagas: number | null;
}

export function GerenciadorKits({ kits, onChange, totalVagas }: GerenciadorKitsProps) {
  const [kitExpandido, setKitExpandido] = useState<string | null>(null);
  const [novoTamanho, setNovoTamanho] = useState<Record<string, string>>({});

  // ── Kits ──────────────────────────────────────────────────────────────────

  const adicionarKit = () => {
    const novoKit: Kit = {
      id: Date.now().toString(),
      nome: '',
      descricao: '',
      quantidade: null,
      itens: [],
      ordem: kits.length,
    };
    onChange([...kits, novoKit]);
    setKitExpandido(novoKit.id);
  };

  const atualizarKit = (kitId: string, campo: keyof Kit, valor: any) => {
    onChange(kits.map(k => {
      if (k.id !== kitId) return k;
      const atualizado = { ...k, [campo]: valor };
      // Espelhar quantidade nos itens quando kit.quantidade muda
      if (campo === 'quantidade') {
        atualizado.itens = k.itens.map(item => ({ ...item, quantidade: valor ?? null }));
      }
      return atualizado;
    }));
  };

  const removerKit = (kitId: string) => {
    const novos = kits.filter(k => k.id !== kitId).map((k, i) => ({ ...k, ordem: i }));
    onChange(novos);
    if (kitExpandido === kitId) setKitExpandido(null);
  };

  // ── Itens ─────────────────────────────────────────────────────────────────

  const adicionarItem = (kitId: string) => {
    const kit = kits.find(k => k.id === kitId);
    if (!kit) return;
    const novoItem: ItemKit = {
      id: Date.now().toString(),
      nome: '',
      descricao: '',
      temTamanhos: false,
      isOpcional: false,
      preco: null,
      quantidade: kit.quantidade ?? null,
      quantidadeExtra: 0,
      tamanhos: [],
      ordem: kit.itens.length,
    };
    onChange(kits.map(k => k.id === kitId ? { ...k, itens: [...k.itens, novoItem] } : k));
  };

  const atualizarItem = (kitId: string, itemId: string, campo: keyof ItemKit, valor: any) => {
    onChange(kits.map(kit => {
      if (kit.id !== kitId) return kit;
      return {
        ...kit,
        itens: kit.itens.map(item => {
          if (item.id !== itemId) return item;
          if (campo === 'temTamanhos' && valor === false) return { ...item, temTamanhos: false, tamanhos: [] };
          return { ...item, [campo]: valor };
        }),
      };
    }));
  };

  const removerItem = (kitId: string, itemId: string) => {
    onChange(kits.map(kit => {
      if (kit.id !== kitId) return kit;
      return {
        ...kit,
        itens: kit.itens.filter(i => i.id !== itemId).map((i, idx) => ({ ...i, ordem: idx })),
      };
    }));
  };

  // ── Tamanhos ──────────────────────────────────────────────────────────────

  const adicionarTamanho = (kitId: string, itemId: string, nome: string) => {
    if (!nome.trim()) return;
    onChange(kits.map(kit => {
      if (kit.id !== kitId) return kit;
      return {
        ...kit,
        itens: kit.itens.map(item => {
          if (item.id !== itemId) return item;
          const novo: Tamanho = { id: Date.now().toString(), nome: nome.trim(), ordem: item.tamanhos.length };
          return { ...item, tamanhos: [...item.tamanhos, novo] };
        }),
      };
    }));
    setNovoTamanho(prev => ({ ...prev, [`${kitId}-${itemId}`]: '' }));
  };

  const removerTamanho = (kitId: string, itemId: string, tamanhoId: string) => {
    onChange(kits.map(kit => {
      if (kit.id !== kitId) return kit;
      return {
        ...kit,
        itens: kit.itens.map(item => {
          if (item.id !== itemId) return item;
          return {
            ...item,
            tamanhos: item.tamanhos.filter(t => t.id !== tamanhoId).map((t, i) => ({ ...t, ordem: i })),
          };
        }),
      };
    }));
  };

  const adicionarTamanhosPadrao = (kitId: string, itemId: string) => {
    const padrao = ['PP', 'P', 'M', 'G', 'GG', 'XGG'];
    onChange(kits.map(kit => {
      if (kit.id !== kitId) return kit;
      return {
        ...kit,
        itens: kit.itens.map(item => {
          if (item.id !== itemId) return item;
          const tamanhos: Tamanho[] = padrao.map((nome, i) => ({ id: `${Date.now()}-${i}`, nome, ordem: i }));
          return { ...item, tamanhos };
        }),
      };
    }));
  };

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-3">

      {/* Estado vazio */}
      {kits.length === 0 && (
        <button
          type="button"
          onClick={adicionarKit}
          className="w-full py-10 border-2 border-dashed border-slate-200 hover:border-[#ed7424] rounded-xl flex flex-col items-center gap-3 text-slate-400 hover:text-[#ed7424] transition-colors"
        >
          <Package className="w-10 h-10" />
          <span className="font-medium">Nenhum kit adicionado — clique para criar o primeiro</span>
        </button>
      )}

      {/* Cards de kit */}
      {kits.map((kit) => {
        const expandido = kitExpandido === kit.id;
        const itensPageados = kit.itens.filter(i => i.preco !== null && i.preco > 0).length;

        return (
          <div
            key={kit.id}
            className={`rounded-xl border transition-colors ${expandido ? 'border-[#ed7424]' : 'border-slate-200'} bg-white`}
          >
            {/* ── Header do kit ─────────────────────────────── */}
            <div
              className={`flex items-center gap-3 px-4 py-3 cursor-pointer select-none ${expandido ? 'border-b border-slate-100' : ''}`}
              onClick={() => setKitExpandido(expandido ? null : kit.id)}
            >
              <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-[#ed7424] to-[#de5a1a] flex items-center justify-center shrink-0">
                <Package className="w-4 h-4 text-white" />
              </div>

              <div className="flex-1 min-w-0" onClick={e => e.stopPropagation()}>
                <input
                  type="text"
                  placeholder="Nome do kit (ex: Kit Corredor)"
                  value={kit.nome}
                  onChange={e => atualizarKit(kit.id, 'nome', e.target.value)}
                  className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-semibold text-slate-900 placeholder-slate-400 text-sm focus:outline-none focus:border-[#ed7424] focus:bg-white transition-colors"
                />
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {kit.itens.length > 0 && (
                  <span className="text-xs px-2 py-0.5 bg-slate-100 text-slate-500 rounded-full font-medium">
                    {kit.itens.length} {kit.itens.length === 1 ? 'item' : 'itens'}
                  </span>
                )}
                {itensPageados > 0 && (
                  <span className="text-xs px-2 py-0.5 bg-green-100 text-green-700 rounded-full font-medium">
                    {itensPageados} pago{itensPageados > 1 ? 's' : ''}
                  </span>
                )}
                {kit.quantidade !== null && (
                  <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-orange-100 text-orange-600">
                    {kit.quantidade} un.
                  </span>
                )}
                {expandido ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
                <button
                  type="button"
                  onClick={e => { e.stopPropagation(); removerKit(kit.id); }}
                  className="p-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* ── Corpo expandido ───────────────────────────── */}
            {expandido && (
              <div className="p-4 space-y-5">

                {/* Quantidade de kits */}
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    Quantidade de kits
                  </label>
                  <div className="relative">
                    <Users className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input
                      type="number"
                      placeholder="Sem limite"
                      value={kit.quantidade ?? ''}
                      min={1}
                      onChange={e => atualizarKit(kit.id, 'quantidade', e.target.value ? parseInt(e.target.value) : null)}
                      className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 text-sm focus:outline-none focus:border-[#ed7424]"
                    />
                  </div>
                </div>

                {/* Itens do kit */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Itens do Kit</p>
                  </div>

                  <div className="space-y-2">
                    {kit.itens.map((item) => (
                      <div key={item.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-3">

                        {/* Nome + delete */}
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            placeholder="Nome do item (ex: Camiseta Técnica)"
                            value={item.nome}
                            onChange={e => atualizarItem(kit.id, item.id, 'nome', e.target.value)}
                            className="flex-1 w-0 min-w-0 px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 text-sm focus:outline-none focus:border-[#ed7424]"
                          />
                          <button
                            type="button"
                            onClick={() => removerItem(kit.id, item.id)}
                            className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        {/* Descrição do item */}
                        <input
                          type="text"
                          placeholder="Descrição (opcional)"
                          value={item.descricao}
                          onChange={e => atualizarItem(kit.id, item.id, 'descricao', e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 text-sm focus:outline-none focus:border-[#ed7424]"
                        />

                        {/* Toggle preço opcional */}
                        <div className="space-y-2">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => atualizarItem(kit.id, item.id, 'preco', item.preco === null ? 0 : null)}
                              className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                                item.preco !== null ? 'bg-[#ed7424]' : 'bg-slate-300'
                              }`}
                            >
                              <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                                item.preco !== null ? 'translate-x-4' : 'translate-x-0.5'
                              }`} />
                            </button>
                            <span className="text-xs text-slate-600 font-medium">Adicionar valor ao item</span>
                            {item.preco !== null && item.preco > 0 && (
                              <span className="text-xs px-2 py-0.5 bg-green-100 text-green-700 rounded-full font-medium">
                                R$ {(item.preco / 100).toFixed(2).replace('.', ',')}
                              </span>
                            )}
                          </div>

                          {item.preco !== null && (
                            <div className="relative">
                              <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                              <input
                                type="number"
                                placeholder="0,00"
                                min="0"
                                step="0.01"
                                value={item.preco > 0 ? item.preco / 100 : ''}
                                onChange={e => {
                                  const reais = parseFloat(e.target.value.replace(',', '.'));
                                  atualizarItem(kit.id, item.id, 'preco', isNaN(reais) ? 0 : Math.round(reais * 100));
                                }}
                                className="w-40 pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 text-sm focus:outline-none focus:border-[#ed7424]"
                              />
                            </div>
                          )}
                        </div>

                        {/* Quantidade base + extras */}
                        <div className="flex flex-wrap gap-3">
                          <div className="flex flex-col gap-1">
                            <span className="text-xs text-slate-500 font-medium">Unidades do item</span>
                            <input
                              type="number"
                              placeholder="Sem limite"
                              min="0"
                              step="1"
                              value={item.quantidade ?? ''}
                              onChange={e => {
                                const val = parseInt(e.target.value);
                                atualizarItem(kit.id, item.id, 'quantidade', isNaN(val) ? null : val);
                              }}
                              className="w-36 px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 text-sm focus:outline-none focus:border-[#ed7424]"
                            />
                          </div>
                          <div className="flex flex-col gap-1">
                            <span className="text-xs text-slate-500 font-medium">Extras</span>
                            <input
                              type="number"
                              placeholder="0"
                              min="0"
                              step="1"
                              value={item.quantidadeExtra > 0 ? item.quantidadeExtra : ''}
                              onChange={e => {
                                const val = parseInt(e.target.value);
                                atualizarItem(kit.id, item.id, 'quantidadeExtra', isNaN(val) ? 0 : val);
                              }}
                              className="w-28 px-3 py-2 bg-white border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 text-sm focus:outline-none focus:border-[#ed7424]"
                            />
                          </div>
                          {(item.quantidade !== null || item.quantidadeExtra > 0) && (
                            <div className="flex flex-col gap-1 justify-end">
                              <span className="text-xs text-slate-500 font-medium">Total</span>
                              <span className="px-3 py-2 bg-blue-50 text-blue-700 rounded-lg text-sm font-semibold min-w-[56px] text-center">
                                {(item.quantidade ?? 0) + item.quantidadeExtra} un.
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Toggle opcional */}
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => atualizarItem(kit.id, item.id, 'isOpcional', !item.isOpcional)}
                            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                              item.isOpcional ? 'bg-[#ed7424]' : 'bg-slate-300'
                            }`}
                          >
                            <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                              item.isOpcional ? 'translate-x-4' : 'translate-x-0.5'
                            }`} />
                          </button>
                          <span className="text-xs text-slate-600 font-medium">Item opcional (atleta seleciona na inscrição)</span>
                          {item.isOpcional && (
                            <span className="text-xs px-2 py-0.5 bg-amber-100 text-amber-700 rounded-full font-medium">Opcional</span>
                          )}
                        </div>

                        {/* Toggle tamanhos */}
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => atualizarItem(kit.id, item.id, 'temTamanhos', !item.temTamanhos)}
                            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                              item.temTamanhos ? 'bg-[#ed7424]' : 'bg-slate-300'
                            }`}
                          >
                            <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform ${
                              item.temTamanhos ? 'translate-x-4' : 'translate-x-0.5'
                            }`} />
                          </button>
                          <span className="text-xs text-slate-600 font-medium">Este item possui tamanhos</span>
                        </div>

                        {/* Tamanhos */}
                        {item.temTamanhos && (
                          <div className="space-y-2 pt-1">
                            {/* Pills dos tamanhos */}
                            <div className="flex flex-wrap gap-1.5">
                              {item.tamanhos.map(t => (
                                <span
                                  key={t.id}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-slate-200 rounded-full text-xs font-medium text-slate-700"
                                >
                                  {t.nome}
                                  <button
                                    type="button"
                                    onClick={() => removerTamanho(kit.id, item.id, t.id)}
                                    className="text-slate-400 hover:text-red-500 transition-colors leading-none"
                                  >
                                    ×
                                  </button>
                                </span>
                              ))}
                            </div>

                            {/* Ações de tamanho */}
                            <div className="flex items-center gap-2 flex-wrap">
                              <button
                                type="button"
                                onClick={() => adicionarTamanhosPadrao(kit.id, item.id)}
                                className="px-2.5 py-1 bg-slate-200 hover:bg-slate-300 text-slate-600 text-xs font-medium rounded-lg transition-colors"
                              >
                                Padrão PP–XGG
                              </button>
                              <div className="flex items-center gap-1">
                                <input
                                  type="text"
                                  placeholder="Ex: G2"
                                  value={novoTamanho[`${kit.id}-${item.id}`] ?? ''}
                                  onChange={e => setNovoTamanho(prev => ({ ...prev, [`${kit.id}-${item.id}`]: e.target.value }))}
                                  onKeyDown={e => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      adicionarTamanho(kit.id, item.id, novoTamanho[`${kit.id}-${item.id}`] ?? '');
                                    }
                                  }}
                                  className="w-20 px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 text-xs focus:outline-none focus:border-[#ed7424]"
                                />
                                <button
                                  type="button"
                                  onClick={() => adicionarTamanho(kit.id, item.id, novoTamanho[`${kit.id}-${item.id}`] ?? '')}
                                  className="px-2.5 py-1 bg-[#ed7424] hover:bg-[#de5a1a] text-white text-xs font-medium rounded-lg inline-flex items-center gap-1 transition-colors"
                                >
                                  <Plus className="w-3 h-3" />
                                  Add
                                </button>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}

                    {/* Adicionar item */}
                    <button
                      type="button"
                      onClick={() => adicionarItem(kit.id)}
                      className="w-full py-2.5 text-slate-500 hover:text-[#ed7424] text-sm font-medium flex items-center justify-center gap-1.5 transition-colors"
                    >
                      <Plus className="w-4 h-4" />
                      Adicionar item
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}

      {/* Botão adicionar novo kit */}
      {kits.length > 0 && (
        <button
          type="button"
          onClick={adicionarKit}
          className="w-full py-3 border-2 border-dashed border-slate-300 hover:border-[#ed7424] rounded-xl text-slate-500 hover:text-[#ed7424] text-sm font-medium flex items-center justify-center gap-2 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Adicionar Novo Kit
        </button>
      )}
    </div>
  );
}
