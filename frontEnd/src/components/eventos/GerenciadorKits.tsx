'use client';

import { useState } from 'react';
import { Plus, Trash2, ChevronDown, ChevronUp, Package, ShoppingBag, Ruler, GripVertical } from 'lucide-react';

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
  tamanhos: Tamanho[];
  ordem: number;
}

export interface Kit {
  id: string;
  nome: string;
  descricao: string;
  itens: ItemKit[];
  ordem: number;
}

interface GerenciadorKitsProps {
  kits: Kit[];
  onChange: (kits: Kit[]) => void;
}

export function GerenciadorKits({ kits, onChange }: GerenciadorKitsProps) {
  const [kitExpandido, setKitExpandido] = useState<string | null>(null);
  const [itemExpandido, setItemExpandido] = useState<string | null>(null);

  // ============================================
  // HANDLERS - KITS
  // ============================================

  const adicionarKit = () => {
    const novoKit: Kit = {
      id: Date.now().toString(),
      nome: '',
      descricao: '',
      itens: [],
      ordem: kits.length,
    };

    const novosKits = [...kits, novoKit];
    onChange(novosKits);
    setKitExpandido(novoKit.id);
  };

  const atualizarKit = (kitId: string, campo: keyof Kit, valor: any) => {
    const novosKits = kits.map(kit =>
      kit.id === kitId ? { ...kit, [campo]: valor } : kit
    );
    onChange(novosKits);
  };

  const removerKit = (kitId: string) => {
    const novosKits = kits.filter(kit => kit.id !== kitId);
    // Reordenar
    novosKits.forEach((kit, i) => {
      kit.ordem = i;
    });
    onChange(novosKits);
    if (kitExpandido === kitId) {
      setKitExpandido(null);
    }
  };

  // ============================================
  // HANDLERS - ITENS
  // ============================================

  const adicionarItem = (kitId: string) => {
    const kit = kits.find(k => k.id === kitId);
    if (!kit) return;

    const novoItem: ItemKit = {
      id: Date.now().toString(),
      nome: '',
      descricao: '',
      temTamanhos: false,
      tamanhos: [],
      ordem: kit.itens.length,
    };

    const novosKits = kits.map(k =>
      k.id === kitId
        ? { ...k, itens: [...k.itens, novoItem] }
        : k
    );
    onChange(novosKits);
    setItemExpandido(novoItem.id);
  };

  const atualizarItem = (kitId: string, itemId: string, campo: keyof ItemKit, valor: any) => {
    const novosKits = kits.map(kit => {
      if (kit.id !== kitId) return kit;

      const novosItens = kit.itens.map(item => {
        if (item.id !== itemId) return item;

        // Se estiver desativando tamanhos, limpar array
        if (campo === 'temTamanhos' && valor === false) {
          return { ...item, temTamanhos: false, tamanhos: [] };
        }

        return { ...item, [campo]: valor };
      });

      return { ...kit, itens: novosItens };
    });
    onChange(novosKits);
  };

  const removerItem = (kitId: string, itemId: string) => {
    const novosKits = kits.map(kit => {
      if (kit.id !== kitId) return kit;

      const novosItens = kit.itens.filter(item => item.id !== itemId);
      // Reordenar
      novosItens.forEach((item, i) => {
        item.ordem = i;
      });

      return { ...kit, itens: novosItens };
    });
    onChange(novosKits);
  };

  // ============================================
  // HANDLERS - TAMANHOS
  // ============================================

  const adicionarTamanho = (kitId: string, itemId: string, nome: string = '') => {
    const novosKits = kits.map(kit => {
      if (kit.id !== kitId) return kit;

      const novosItens = kit.itens.map(item => {
        if (item.id !== itemId) return item;

        const novoTamanho: Tamanho = {
          id: Date.now().toString(),
          nome: nome,
          ordem: item.tamanhos.length,
        };

        return { ...item, tamanhos: [...item.tamanhos, novoTamanho] };
      });

      return { ...kit, itens: novosItens };
    });
    onChange(novosKits);
  };

  const atualizarTamanho = (kitId: string, itemId: string, tamanhoId: string, nome: string) => {
    const novosKits = kits.map(kit => {
      if (kit.id !== kitId) return kit;

      const novosItens = kit.itens.map(item => {
        if (item.id !== itemId) return item;

        const novosTamanhos = item.tamanhos.map(tamanho =>
          tamanho.id === tamanhoId ? { ...tamanho, nome } : tamanho
        );

        return { ...item, tamanhos: novosTamanhos };
      });

      return { ...kit, itens: novosItens };
    });
    onChange(novosKits);
  };

  const removerTamanho = (kitId: string, itemId: string, tamanhoId: string) => {
    const novosKits = kits.map(kit => {
      if (kit.id !== kitId) return kit;

      const novosItens = kit.itens.map(item => {
        if (item.id !== itemId) return item;

        const novosTamanhos = item.tamanhos.filter(t => t.id !== tamanhoId);
        // Reordenar
        novosTamanhos.forEach((t, i) => {
          t.ordem = i;
        });

        return { ...item, tamanhos: novosTamanhos };
      });

      return { ...kit, itens: novosItens };
    });
    onChange(novosKits);
  };

  const adicionarTamanhosPadrao = (kitId: string, itemId: string) => {
    const tamanhosPadrao = ['PP', 'P', 'M', 'G', 'GG', 'XGG'];

    const novosKits = kits.map(kit => {
      if (kit.id !== kitId) return kit;

      const novosItens = kit.itens.map(item => {
        if (item.id !== itemId) return item;

        const novosTamanhos: Tamanho[] = tamanhosPadrao.map((nome, index) => ({
          id: `${Date.now()}-${index}`,
          nome,
          ordem: index,
        }));

        return { ...item, tamanhos: novosTamanhos };
      });

      return { ...kit, itens: novosItens };
    });
    onChange(novosKits);
  };

  // ============================================
  // RENDER
  // ============================================

  return (
    <div className="space-y-4">
      {/* Lista de Kits */}
      {kits.length === 0 ? (
        <div className="text-center py-8 border-2 border-dashed border-slate-200 rounded-xl">
          <Package className="w-12 h-12 text-slate-400 mx-auto mb-3" />
          <p className="text-slate-500 mb-4">Nenhum kit adicionado</p>
          <button
            type="button"
            onClick={adicionarKit}
            className="px-4 py-2 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-medium rounded-xl inline-flex items-center gap-2 hover:opacity-90 transition-opacity"
          >
            <Plus className="w-4 h-4" />
            Criar Primeiro Kit
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {kits.map((kit) => (
            <div
              key={kit.id}
              className="border border-slate-200 rounded-xl overflow-hidden bg-white"
            >
              {/* Header do Kit */}
              <div
                className={`p-4 ${kitExpandido === kit.id ? 'bg-slate-50 border-b border-slate-200' : 'hover:bg-slate-50'} transition-colors`}
              >
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setKitExpandido(kitExpandido === kit.id ? null : kit.id)}
                    className="flex-1 flex items-center gap-3 text-left"
                  >
                    <div className="w-10 h-10 bg-gradient-to-br from-[#ed7424] to-[#de5a1a] rounded-lg flex items-center justify-center">
                      <Package className="w-5 h-5 text-white" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <input
                        type="text"
                        placeholder="Nome do Kit (ex: Kit Corredor)"
                        value={kit.nome}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) => atualizarKit(kit.id, 'nome', e.target.value)}
                        className="w-full bg-transparent text-slate-900 font-medium placeholder-slate-400 focus:outline-none"
                      />
                      <p className="text-sm text-slate-500">
                        {kit.itens.length} {kit.itens.length === 1 ? 'item' : 'itens'}
                      </p>
                    </div>
                    {kitExpandido === kit.id ? (
                      <ChevronUp className="w-5 h-5 text-slate-400" />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-slate-400" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => removerKit(kit.id)}
                    className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Conteúdo Expandido do Kit */}
              {kitExpandido === kit.id && (
                <div className="p-4 space-y-4">
                  {/* Descrição do Kit */}
                  <div>
                    <label className="block text-sm font-medium text-slate-600 mb-2">
                      Descrição do Kit (opcional)
                    </label>
                    <input
                      type="text"
                      placeholder="Ex: Kit completo com todos os itens oficiais da corrida"
                      value={kit.descricao}
                      onChange={(e) => atualizarKit(kit.id, 'descricao', e.target.value)}
                      className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                    />
                  </div>

                  {/* Lista de Itens */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <label className="text-sm font-medium text-slate-600 flex items-center gap-2">
                        <ShoppingBag className="w-4 h-4" />
                        Itens do Kit
                      </label>
                    </div>

                    {kit.itens.length === 0 ? (
                      <div className="text-center py-6 border border-dashed border-slate-200 rounded-xl">
                        <p className="text-slate-500 text-sm mb-3">Nenhum item adicionado ao kit</p>
                        <button
                          type="button"
                          onClick={() => adicionarItem(kit.id)}
                          className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 text-sm font-medium rounded-lg inline-flex items-center gap-1.5 transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Adicionar Item
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {kit.itens.map((item) => (
                          <div
                            key={item.id}
                            className="border border-slate-200 rounded-xl bg-white overflow-hidden"
                          >
                            {/* Header do Item */}
                            <div className="p-3 flex items-start gap-3">
                              <div className="flex-1 space-y-3">
                                <input
                                  type="text"
                                  placeholder="Nome do item (ex: Camiseta Técnica)"
                                  value={item.nome}
                                  onChange={(e) => atualizarItem(kit.id, item.id, 'nome', e.target.value)}
                                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424] text-sm"
                                />
                                <input
                                  type="text"
                                  placeholder="Descrição do item (opcional)"
                                  value={item.descricao}
                                  onChange={(e) => atualizarItem(kit.id, item.id, 'descricao', e.target.value)}
                                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424] text-sm"
                                />

                                {/* Toggle Tamanhos */}
                                <label className="inline-flex items-center gap-3 cursor-pointer">
                                  <button
                                    type="button"
                                    onClick={() => atualizarItem(kit.id, item.id, 'temTamanhos', !item.temTamanhos)}
                                    className={`relative inline-flex h-6 w-11 flex-shrink-0 items-center rounded-full transition-colors ${
                                      item.temTamanhos ? 'bg-[#ed7424]' : 'bg-slate-300'
                                    }`}
                                  >
                                    <span
                                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                                        item.temTamanhos ? 'translate-x-6' : 'translate-x-1'
                                      }`}
                                    />
                                  </button>
                                  <span className="text-sm text-slate-600 flex items-center gap-1.5">
                                    <Ruler className="w-4 h-4" />
                                    Este item possui tamanhos
                                  </span>
                                </label>

                                {/* Seção de Tamanhos */}
                                {item.temTamanhos && (
                                  <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-3">
                                    <div className="flex items-center justify-between">
                                      <span className="text-xs font-medium text-slate-500 uppercase tracking-wide">
                                        Tamanhos Disponíveis
                                      </span>
                                      <div className="flex gap-2">
                                        <button
                                          type="button"
                                          onClick={() => adicionarTamanhosPadrao(kit.id, item.id)}
                                          className="px-2 py-1 bg-slate-200 hover:bg-slate-300 text-slate-600 text-xs font-medium rounded transition-colors"
                                        >
                                          Usar padrão (PP-XGG)
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => adicionarTamanho(kit.id, item.id)}
                                          className="px-2 py-1 bg-[#ed7424] hover:bg-[#de5a1a] text-white text-xs font-medium rounded inline-flex items-center gap-1 transition-colors"
                                        >
                                          <Plus className="w-3 h-3" />
                                          Novo
                                        </button>
                                      </div>
                                    </div>

                                    {item.tamanhos.length === 0 ? (
                                      <p className="text-center text-slate-500 text-xs py-2">
                                        Clique em &quot;Novo&quot; ou &quot;Usar padrão&quot; para adicionar tamanhos
                                      </p>
                                    ) : (
                                      <div className="flex flex-wrap gap-2">
                                        {item.tamanhos.map((tamanho) => (
                                          <div
                                            key={tamanho.id}
                                            className="flex items-center bg-white border border-slate-200 rounded-lg overflow-hidden"
                                          >
                                            <input
                                              type="text"
                                              value={tamanho.nome}
                                              onChange={(e) => atualizarTamanho(kit.id, item.id, tamanho.id, e.target.value)}
                                              placeholder="Ex: M"
                                              className="w-16 px-2 py-1.5 bg-transparent text-slate-900 text-sm text-center focus:outline-none"
                                            />
                                            <button
                                              type="button"
                                              onClick={() => removerTamanho(kit.id, item.id, tamanho.id)}
                                              className="px-2 py-1.5 text-slate-400 hover:text-red-500 hover:bg-red-50 transition-colors"
                                            >
                                              <Trash2 className="w-3.5 h-3.5" />
                                            </button>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() => removerItem(kit.id, item.id)}
                                className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        ))}

                        {/* Botão Adicionar Item */}
                        <button
                          type="button"
                          onClick={() => adicionarItem(kit.id)}
                          className="w-full py-3 border border-dashed border-slate-300 hover:border-[#ed7424] rounded-xl text-slate-500 hover:text-[#ed7424] text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
                        >
                          <Plus className="w-4 h-4" />
                          Adicionar outro item
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}

          {/* Botão Adicionar Novo Kit */}
          <button
            type="button"
            onClick={adicionarKit}
            className="w-full py-4 border-2 border-dashed border-slate-300 hover:border-[#ed7424] rounded-xl text-slate-500 hover:text-[#ed7424] font-medium inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Plus className="w-5 h-5" />
            Adicionar Novo Kit
          </button>
        </div>
      )}
    </div>
  );
}
