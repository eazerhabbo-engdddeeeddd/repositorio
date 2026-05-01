'use client';

import { useState, useEffect } from 'react';
import { Plus, Trash2, ChevronDown, ChevronUp, Package, Users, DollarSign, Check } from 'lucide-react';
import type { Modalidade } from '@/app/admin/eventos/[id]/editar/page';
import type { ItemEvento } from '@/types/item-evento';

// Tipos
export interface Tamanho {
  id: string;
  nome: string;
  ordem: number;
  quantidade: number;
}

export interface ItemKit {
  id: string;
  nome: string;
  descricao: string;
  temTamanhos: boolean;
  isOpcional: boolean;
  preco: number | null;
  quantidade: number | null;
  quantidadeExtra: number;
  tamanhos: Tamanho[];
  ordem: number;
  itemEventoId?: string;
}

export interface Kit {
  id: string;
  nome: string;
  descricao: string;
  valor: number;
  quantidade: number | null;
  habilitadoParaPdv: boolean;
  itens: ItemKit[];
  ordem: number;
}

interface GerenciadorKitsProps {
  kits: Kit[];
  onChange: (kits: Kit[]) => void;
  modalidades?: Modalidade[];
  kitCatLinks?: Record<string, string[]>;
  onKitCatLinksChange?: React.Dispatch<React.SetStateAction<Record<string, string[]>>>;
  itensEvento?: ItemEvento[];
}

const inputClass = "w-full px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-4 focus:ring-[#ed7424]/10 focus:border-[#ed7424] transition-all";
const labelClass = "block text-xs font-semibold text-slate-600 uppercase tracking-wide mb-1.5";

function PriceInput({ value, onChange, className = "" }: { value: number; onChange: (centavos: number) => void; className?: string }) {
  const [display, setDisplay] = useState(() => value > 0 ? (value / 100).toFixed(2).replace('.', ',') : '');
  return (
    <input
      type="text"
      inputMode="decimal"
      placeholder="0,00"
      value={display}
      onChange={e => {
        setDisplay(e.target.value);
        const reais = parseFloat(e.target.value.replace(',', '.'));
        onChange(isNaN(reais) ? 0 : Math.round(reais * 100));
      }}
      onBlur={() => {
        const reais = parseFloat(display.replace(',', '.'));
        setDisplay(isNaN(reais) || reais === 0 ? '' : reais.toFixed(2).replace('.', ','));
      }}
      className={className}
    />
  );
}

export function GerenciadorKits({ kits, onChange, modalidades = [], kitCatLinks = {}, onKitCatLinksChange, itensEvento = [] }: GerenciadorKitsProps) {
  const [kitExpandido, setKitExpandido] = useState<string | null>(null);
  const [novoTamanho, setNovoTamanho] = useState<Record<string, string>>({});
  const [vinculandoKitId, setVinculandoKitId] = useState<string | null>(null);

  useEffect(() => {
    if (!vinculandoKitId) return;
    const handler = () => setVinculandoKitId(null);
    document.addEventListener('click', handler);
    return () => document.removeEventListener('click', handler);
  }, [vinculandoKitId]);

  // ── Kits ──────────────────────────────────────────────────────────────────

  const adicionarKit = () => {
    const novoKit: Kit = {
      id: Date.now().toString(),
      nome: '',
      descricao: '',
      valor: 0,
      quantidade: null,
      habilitadoParaPdv: false,
      itens: [],
      ordem: kits.length,
    };
    onChange([...kits, novoKit]);
    setKitExpandido(novoKit.id);
  };

  const atualizarKit = (kitId: string, campo: keyof Kit, valor: any) => {
    onChange(kits.map(k => k.id !== kitId ? k : { ...k, [campo]: valor }));
  };

  const removerKit = (kitId: string) => {
    const novos = kits.filter(k => k.id !== kitId).map((k, i) => ({ ...k, ordem: i }));
    onChange(novos);
    if (kitExpandido === kitId) setKitExpandido(null);
    // Remove os vínculos do kit excluído
    if (onKitCatLinksChange) {
      onKitCatLinksChange(prev => {
        const next = { ...prev };
        delete next[kitId];
        return next;
      });
    }
  };

  // ── Modalidades vinculadas ────────────────────────────────────────────────

  const toggleModalidade = (kitId: string, catId: string) => {
    if (!onKitCatLinksChange) return;
    onKitCatLinksChange(prev => {
      const atual = prev[kitId] ?? [];
      const next = atual.includes(catId)
        ? atual.filter(id => id !== catId)
        : [...atual, catId];
      return { ...prev, [kitId]: next };
    });
  };

  // ── Itens ─────────────────────────────────────────────────────────────────

  const vincularItem = (kitId: string, itemEvento: ItemEvento) => {
    const kit = kits.find(k => k.id === kitId);
    if (!kit) return;
    if (kit.itens.some(i => i.itemEventoId === itemEvento.id)) return;
    const novoItem: ItemKit = {
      id: Date.now().toString(),
      nome: itemEvento.nome,
      descricao: itemEvento.descricao ?? '',
      temTamanhos: itemEvento.temTamanhos,
      isOpcional: true,
      preco: null,
      quantidade: null,
      quantidadeExtra: 0,
      tamanhos: itemEvento.tamanhos.map(t => ({
        id: t.id,
        nome: t.nome,
        ordem: t.ordem,
        quantidade: t.quantidadeTotal,
      })),
      ordem: kit.itens.length,
      itemEventoId: itemEvento.id,
    };
    onChange(kits.map(k => k.id === kitId ? { ...k, itens: [...k.itens, novoItem] } : k));
    setVinculandoKitId(null);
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
          const novo: Tamanho = { id: Date.now().toString(), nome: nome.trim(), ordem: item.tamanhos.length, quantidade: 0 };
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

  const atualizarQuantidadeTamanho = (kitId: string, itemId: string, tamanhoId: string, valor: number) => {
    onChange(kits.map(kit => {
      if (kit.id !== kitId) return kit;
      return {
        ...kit,
        itens: kit.itens.map(item => {
          if (item.id !== itemId) return item;
          return {
            ...item,
            tamanhos: item.tamanhos.map(t => t.id === tamanhoId ? { ...t, quantidade: Math.max(0, valor) } : t),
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
          const tamanhos: Tamanho[] = padrao.map((nome, i) => ({ id: `${Date.now()}-${i}`, nome, ordem: i, quantidade: 0 }));
          return { ...item, tamanhos };
        }),
      };
    }));
  };

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-4">

      {/* Estado vazio */}
      {kits.length === 0 && (
        <button
          type="button"
          onClick={adicionarKit}
          className="group w-full py-12 border-2 border-dashed border-slate-200 hover:border-[#ed7424]/40 bg-slate-50/50 hover:bg-orange-50/50 rounded-2xl flex flex-col items-center justify-center gap-4 transition-all duration-300"
        >
          <div className="w-14 h-14 rounded-full bg-white shadow-sm border border-slate-100 flex items-center justify-center group-hover:scale-110 group-hover:shadow-md transition-all duration-300">
            <Package className="w-6 h-6 text-slate-400 group-hover:text-[#ed7424] transition-colors" />
          </div>
          <div className="text-center">
            <span className="block font-semibold text-slate-700 group-hover:text-slate-900 mb-1">Nenhum kit configurado</span>
            <span className="text-sm text-slate-500">Clique para criar o seu primeiro kit</span>
          </div>
        </button>
      )}

      {/* Cards de kit */}
      {kits.map((kit) => {
        const expandido = kitExpandido === kit.id;
        const itensPageados = kit.itens.filter(i => i.preco !== null && i.preco > 0).length;
        const catsSelecionadas = kitCatLinks[kit.id] ?? [];

        return (
          <div
            key={kit.id}
            className={`rounded-2xl border transition-all duration-300 overflow-hidden ${expandido ? 'border-[#ed7424] shadow-md shadow-orange-500/10' : 'border-slate-200 shadow-sm'} bg-white`}
          >
            {/* ── Header do kit ─────────────────────────────── */}
            <div
              className={`flex flex-col sm:flex-row sm:items-center gap-4 p-4 cursor-pointer select-none transition-colors ${expandido ? 'bg-orange-50/30' : 'hover:bg-slate-50'}`}
              onClick={() => setKitExpandido(expandido ? null : kit.id)}
            >
              <div className="flex items-center gap-3 w-full sm:w-auto flex-1">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${expandido ? 'bg-gradient-to-br from-[#ed7424] to-[#de5a1a] shadow-sm' : 'bg-slate-100'}`}>
                  <Package className={`w-5 h-5 ${expandido ? 'text-white' : 'text-slate-500'}`} />
                </div>
                <div className="flex-1 min-w-0" onClick={e => e.stopPropagation()}>
                  <input
                    type="text"
                    placeholder="Nome do kit (ex: Kit Premium)"
                    value={kit.nome}
                    onChange={e => atualizarKit(kit.id, 'nome', e.target.value)}
                    className="w-full bg-transparent border-0 border-b border-transparent hover:border-slate-300 focus:border-[#ed7424] font-bold text-slate-800 placeholder-slate-400 text-base focus:ring-0 focus:outline-none px-0 py-1 transition-colors"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto shrink-0 pl-14 sm:pl-0">
                <div className="flex flex-wrap items-center gap-2">
                  {kit.itens.length > 0 && (
                    <span className="inline-flex items-center px-2.5 py-1 bg-slate-100 text-slate-600 rounded-lg text-xs font-semibold">
                      {kit.itens.length} {kit.itens.length === 1 ? 'item' : 'itens'}
                    </span>
                  )}
                  {itensPageados > 0 && (
                    <span className="inline-flex items-center px-2.5 py-1 bg-emerald-50 border border-emerald-100 text-emerald-600 rounded-lg text-xs font-semibold">
                      {itensPageados} pago{itensPageados > 1 ? 's' : ''}
                    </span>
                  )}
                  {catsSelecionadas.length > 0 && (
                    <span className="inline-flex items-center px-2.5 py-1 bg-blue-50 border border-blue-100 text-blue-600 rounded-lg text-xs font-semibold">
                      {catsSelecionadas.length} modalidade{catsSelecionadas.length > 1 ? 's' : ''}
                    </span>
                  )}
                  {kit.quantidade !== null && (
                    <span className="inline-flex items-center px-2.5 py-1 bg-orange-50 border border-orange-100 text-orange-600 rounded-lg text-xs font-semibold">
                      {kit.quantidade} un. max
                    </span>
                  )}
                  {kit.habilitadoParaPdv && (
                    <span className="inline-flex items-center px-2.5 py-1 bg-blue-50 border border-blue-100 text-blue-600 rounded-lg text-xs font-semibold">
                      PDV
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 pl-2 border-l border-slate-200">
                  <div className={`p-1.5 rounded-lg transition-colors ${expandido ? 'bg-orange-100 text-orange-600' : 'text-slate-400'}`}>
                    {expandido ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                  </div>
                  <button
                    type="button"
                    onClick={e => { e.stopPropagation(); removerKit(kit.id); }}
                    className="p-1.5 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-colors"
                    title="Remover kit"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* ── Corpo expandido ───────────────────────────── */}
            <div className={`grid transition-all duration-300 ease-in-out ${expandido ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}>
              <div className="overflow-hidden">
                <div className="p-4 sm:p-6 border-t border-slate-100 space-y-8 bg-slate-50/50">

                  {/* Configurações básicas do kit */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                    <div className="sm:col-span-1">
                      <label className={labelClass}>Valor da Inscrição</label>
                      <div className="relative">
                        <DollarSign className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <PriceInput
                          value={kit.valor}
                          onChange={val => atualizarKit(kit.id, 'valor', val)}
                          className={`${inputClass} pl-10`}
                        />
                      </div>
                    </div>
                    <div className="sm:col-span-1">
                      <label className={labelClass}>
                        Vagas do Kit
                        <span className="text-slate-400 ml-1 font-normal">(opcional)</span>
                      </label>
                      <div className="relative">
                        <Users className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                        <input
                          type="number"
                          placeholder="Sem limite"
                          value={kit.quantidade ?? ''}
                          min={1}
                          onChange={e => atualizarKit(kit.id, 'quantidade', e.target.value ? parseInt(e.target.value) : null)}
                          className={`${inputClass} pl-10`}
                        />
                      </div>
                    </div>
                    <div className="sm:col-span-1">
                      <label className={labelClass}>Descrição do Kit</label>
                      <input
                        type="text"
                        placeholder="Ex: Camiseta, medalha, chip..."
                        value={kit.descricao}
                        onChange={e => atualizarKit(kit.id, 'descricao', e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>

                  {/* ── Habilitar para PDV ───────────────────── */}
                  <div className={`flex items-center justify-between gap-4 p-4 rounded-xl border transition-colors ${kit.habilitadoParaPdv ? 'bg-blue-50/50 border-blue-200' : 'bg-slate-50 border-slate-200'}`}>
                    <div>
                      <p className="text-sm font-semibold text-slate-800">Habilitar kit para PDV</p>
                      <p className="text-[11px] text-slate-500 leading-tight mt-0.5">
                        Somente kits habilitados aparecem para colaboradores
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={e => { e.stopPropagation(); atualizarKit(kit.id, 'habilitadoParaPdv', !kit.habilitadoParaPdv); }}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${kit.habilitadoParaPdv ? 'bg-blue-600' : 'bg-slate-300'}`}
                    >
                      <span className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${kit.habilitadoParaPdv ? 'translate-x-6' : 'translate-x-1'}`} />
                    </button>
                  </div>

                  {/* ── Modalidades vinculadas ao kit ─────────── */}
                  {modalidades.length > 0 && (
                    <>
                      <hr className="border-slate-200" />
                      <div className="space-y-3">
                        <div>
                          <p className={labelClass}>Modalidades vinculadas</p>
                          <p className="text-xs text-slate-400 -mt-1">
                            Kits sem vínculo aparecem para todas as modalidades.
                            Selecione para restringir a modalidades específicas.
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {modalidades.map(m => {
                            const selecionada = catsSelecionadas.includes(m.id);
                            return (
                              <button
                                key={m.id}
                                type="button"
                                onClick={() => toggleModalidade(kit.id, m.id)}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                                  selecionada
                                    ? 'bg-[#274BB5] text-white border-[#274BB5] shadow-sm'
                                    : 'bg-white text-slate-600 border-slate-200 hover:border-slate-400 hover:text-slate-800'
                                }`}
                              >
                                {selecionada && <Check className="w-3 h-3 shrink-0" strokeWidth={3} />}
                                <span>{m.nome}</span>
                                <span className={`${selecionada ? 'opacity-70' : 'text-slate-400'}`}>{m.distancia}</span>
                              </button>
                            );
                          })}
                        </div>
                        {catsSelecionadas.length === 0 && (
                          <p className="text-xs text-slate-400 italic">Nenhuma selecionada — kit disponível para todas as modalidades</p>
                        )}
                      </div>
                    </>
                  )}

                  <hr className="border-slate-200" />

                  {/* Itens do kit */}
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-sm font-bold text-slate-800 flex items-center gap-2">
                        Composição do Kit
                        <span className="px-2 py-0.5 bg-slate-200 text-slate-600 rounded-full text-[10px] leading-tight">
                          {kit.itens.length}
                        </span>
                      </h3>
                    </div>

                    <div className="space-y-4">
                      {kit.itens.map((item, i) => (
                        <div key={item.id} className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden transition-all hover:border-slate-300">

                          {/* Item Header */}
                          <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex flex-col sm:flex-row sm:items-center gap-3">
                            <div className="flex-1 flex items-center gap-2">
                              <input
                                type="text"
                                placeholder={`Nome do item ${i + 1} (ex: Camiseta Técnica)`}
                                value={item.nome}
                                onChange={e => !item.itemEventoId && atualizarItem(kit.id, item.id, 'nome', e.target.value)}
                                readOnly={!!item.itemEventoId}
                                className={`w-full bg-transparent border-0 border-b border-transparent font-semibold text-sm focus:ring-0 focus:outline-none px-0 py-1 transition-colors ${item.itemEventoId ? 'text-slate-600 cursor-default' : 'text-slate-800 placeholder-slate-400 hover:border-slate-300 focus:border-[#ed7424]'}`}
                              />
                              {item.itemEventoId && (
                                <span className="text-[10px] font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full shrink-0 ml-2">
                                  Vinculado
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => removerItem(kit.id, item.id)}
                              className="text-xs font-semibold text-rose-500 hover:text-rose-600 hover:bg-rose-50 px-3 py-1.5 rounded-lg transition-colors self-start sm:self-auto shrink-0"
                            >
                              Remover Item
                            </button>
                          </div>

                          {/* Item Body */}
                          <div className="p-4 sm:p-5 space-y-6">

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                              <div className={item.temTamanhos ? "md:col-span-2" : ""}>
                                <label className="block text-xs font-semibold text-slate-500 mb-1.5">Descrição Curta</label>
                                <input
                                  type="text"
                                  placeholder="Opcional. Ex: 100% Poliamida"
                                  value={item.descricao}
                                  onChange={e => !item.itemEventoId && atualizarItem(kit.id, item.id, 'descricao', e.target.value)}
                                  readOnly={!!item.itemEventoId}
                                  className={item.itemEventoId ? `${inputClass} cursor-default opacity-70` : inputClass}
                                />
                              </div>

                              {!item.temTamanhos && (
                                <div>
                                  <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                                    Unidades totais <span className="text-red-500">*</span>
                                  </label>
                                  <input
                                    type="number"
                                    placeholder="Obrigatório"
                                    min="1"
                                    required={!item.itemEventoId}
                                    value={item.quantidade ?? ''}
                                    onChange={e => {
                                      if (item.itemEventoId) return;
                                      const val = parseInt(e.target.value);
                                      atualizarItem(kit.id, item.id, 'quantidade', isNaN(val) ? null : val);
                                    }}
                                    readOnly={!!item.itemEventoId}
                                    className={item.itemEventoId ? `${inputClass} cursor-default opacity-70` : inputClass}
                                  />
                                </div>
                              )}
                            </div>

                            <hr className="border-slate-100" />

                            {/* Toggles */}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

                              <div className={`p-4 rounded-xl border transition-colors ${item.preco !== null ? 'bg-orange-50/50 border-[#ed7424]/30' : 'bg-slate-50 border-transparent'}`}>
                                <div className="flex items-start justify-between mb-3">
                                  <div>
                                    <p className="text-sm font-semibold text-slate-800">Item Pago</p>
                                    <p className="text-[11px] text-slate-500 leading-tight mt-0.5">Cobrado a parte do kit</p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => atualizarItem(kit.id, item.id, 'preco', item.preco === null ? 0 : null)}
                                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${item.preco !== null ? 'bg-[#ed7424]' : 'bg-slate-300'}`}
                                  >
                                    <span className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${item.preco !== null ? 'translate-x-6' : 'translate-x-1'}`} />
                                  </button>
                                </div>
                                {item.preco !== null && (
                                  <div className="relative mt-2">
                                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                    <PriceInput
                                      value={item.preco}
                                      onChange={val => atualizarItem(kit.id, item.id, 'preco', val)}
                                      className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-sm font-medium text-slate-900 focus:outline-none focus:border-[#ed7424] focus:ring-2 focus:ring-[#ed7424]/20 transition-all"
                                    />
                                  </div>
                                )}
                              </div>

                              <div className={`p-4 rounded-xl border transition-colors ${!item.isOpcional ? 'bg-orange-50/50 border-[#ed7424]/30' : 'bg-slate-50 border-transparent'}`}>
                                <div className="flex items-start justify-between">
                                  <div>
                                    <p className="text-sm font-semibold text-slate-800">Item Obrigatório</p>
                                    <p className="text-[11px] text-slate-500 leading-tight mt-0.5 pr-4">Atleta não pode optar por não receber/adicionar na inscrição</p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => atualizarItem(kit.id, item.id, 'isOpcional', !item.isOpcional)}
                                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors mt-0.5 ${!item.isOpcional ? 'bg-[#ed7424]' : 'bg-slate-300'}`}
                                  >
                                    <span className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transition-transform ${!item.isOpcional ? 'translate-x-6' : 'translate-x-1'}`} />
                                  </button>
                                </div>
                              </div>

                            </div>

                            {/* Tamanhos */}
                            {item.temTamanhos && (
                              <div className="bg-slate-50 rounded-xl p-4 border border-slate-100 mt-2">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
                                  <p className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Tamanhos Disponíveis</p>
                                  <button
                                    type="button"
                                    onClick={() => adicionarTamanhosPadrao(kit.id, item.id)}
                                    className="text-xs font-semibold text-[#ed7424] hover:text-[#de5a1a] bg-orange-50 hover:bg-orange-100 px-3 py-1.5 rounded-lg transition-colors"
                                  >
                                    Carregar Grade Padrão (PP–XGG)
                                  </button>
                                </div>

                                {item.tamanhos.length > 0 && (() => {
                                  const totalDistribuido = item.tamanhos.reduce((s, t) => s + (t.quantidade || 0), 0);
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
                                                value={t.quantidade || 0}
                                                onChange={e => atualizarQuantidadeTamanho(kit.id, item.id, t.id, Number(e.target.value))}
                                                className="flex-1 min-w-0 w-full px-2 py-1.5 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424]"
                                              />
                                              <span className="text-[10px] text-slate-400 shrink-0">un.</span>
                                              <button
                                                type="button"
                                                onClick={() => removerTamanho(kit.id, item.id, t.id)}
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
                                    type="text"
                                    placeholder="Ex: G2..."
                                    value={novoTamanho[`${kit.id}-${item.id}`] ?? ''}
                                    onChange={e => setNovoTamanho(prev => ({ ...prev, [`${kit.id}-${item.id}`]: e.target.value }))}
                                    onKeyDown={e => {
                                      if (e.key === 'Enter') {
                                        e.preventDefault();
                                        adicionarTamanho(kit.id, item.id, novoTamanho[`${kit.id}-${item.id}`] ?? '');
                                      }
                                    }}
                                    className="w-24 px-3 py-1.5 bg-white border border-slate-200 rounded-l-lg text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424] focus:z-10 relative"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => adicionarTamanho(kit.id, item.id, novoTamanho[`${kit.id}-${item.id}`] ?? '')}
                                    className="px-3 py-1.5 bg-slate-800 hover:bg-slate-900 border border-slate-800 text-white text-sm font-semibold rounded-r-lg transition-colors z-0"
                                  >
                                    Add
                                  </button>
                                </div>
                              </div>
                            )}

                          </div>
                        </div>
                      ))}

                      {/* Botão Vincular Item */}
                      <div className="relative mt-2" onClick={e => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={e => { e.stopPropagation(); setVinculandoKitId(vinculandoKitId === kit.id ? null : kit.id); }}
                          className="w-full py-3.5 border-2 border-dashed border-slate-200 hover:border-[#ed7424]/50 bg-white hover:bg-orange-50/30 rounded-xl text-slate-500 hover:text-[#ed7424] text-sm font-semibold flex items-center justify-center gap-2 transition-all"
                        >
                          <Plus className="w-4 h-4" />
                          Vincular Item
                        </button>

                        {vinculandoKitId === kit.id && (
                          <div className="absolute bottom-full left-0 right-0 mb-2 bg-white border border-slate-200 rounded-xl shadow-lg z-20 overflow-hidden">
                            {itensEvento.length === 0 ? (
                              <div className="px-4 py-3 text-sm text-slate-500 text-center">
                                Nenhum item cadastrado. Cadastre itens no step &quot;Itens&quot;.
                              </div>
                            ) : (
                              <div className="max-h-48 overflow-y-auto">
                                {itensEvento.map(ie => (
                                  <button
                                    key={ie.id}
                                    type="button"
                                    onClick={() => vincularItem(kit.id, ie)}
                                    className="w-full px-4 py-3 text-left hover:bg-orange-50 transition-colors border-b border-slate-100 last:border-0"
                                  >
                                    <p className="text-sm font-semibold text-slate-800">{ie.nome}</p>
                                    <p className="text-xs text-slate-500 mt-0.5">
                                      {ie.temTamanhos
                                        ? `${ie.tamanhos.length} tamanho(s)`
                                        : ie.quantidadeTotal != null
                                          ? `${ie.quantidadeTotal} un. em estoque`
                                          : 'Sem estoque definido'
                                      }
                                    </p>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                </div>
              </div>
            </div>
          </div>
        );
      })}

      {/* Botão adicionar novo kit */}
      {kits.length > 0 && (
        <div className="pt-2">
          <button
            type="button"
            onClick={adicionarKit}
            className="w-full py-4 border border-slate-300 hover:border-[#ed7424] bg-white hover:bg-orange-50/50 shadow-sm rounded-2xl text-slate-600 hover:text-[#ed7424] text-sm font-bold tracking-wide flex items-center justify-center gap-2 transition-all"
          >
            <Plus className="w-5 h-5" />
            CRIAR NOVO KIT
          </button>
        </div>
      )}
    </div>
  );
}
