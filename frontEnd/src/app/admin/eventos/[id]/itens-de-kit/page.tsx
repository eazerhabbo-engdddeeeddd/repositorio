'use client';

import { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, Loader2, Package, AlertCircle, ChevronRight, Hash, TrendingUp, DollarSign } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { apiFetch } from '@/lib/api';

// ── Tipos ──────────────────────────────────────────────────────────────────

interface ItemEstoque {
  id: string;
  nome: string;
  preco: number | null;
  quantidadeVendida: number;
  valorArrecadado: number;
}

interface KitEstoque {
  id: string;
  nome: string;
  quantidade: number | null;
  quantidadeVendida: number;
  itens: ItemEstoque[];
}

function formatCurrency(centavos: number) {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

// ── Componente ─────────────────────────────────────────────────────────────

export default function ItensDeKitPage() {
  const params = useParams();
  const eventoId = params.id as string;

  const [kits, setKits] = useState<KitEstoque[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [eventoNome, setEventoNome] = useState('');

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
      setKits(estoqueData.kits ?? []);
      setEventoNome(eventoData.evento?.titulo ?? eventoData.titulo ?? '');
    } catch {
      setErro('Erro ao carregar dados de estoque.');
    } finally {
      setLoading(false);
    }
  }, [eventoId]);

  useEffect(() => { carregarDados(); }, [carregarDados]);

  // ── Render ───────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50/50 flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-[#ed7424] animate-spin" />
      </div>
    );
  }

  if (erro) {
    return (
      <div className="min-h-screen bg-slate-50/50 flex flex-col items-center justify-center gap-5">
        <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center">
          <AlertCircle className="w-8 h-8 text-red-500" />
        </div>
        <p className="text-slate-700 font-semibold text-lg">{erro}</p>
        <button onClick={carregarDados} className="px-5 py-2.5 bg-[#ed7424] hover:bg-[#de5a1a] transition-colors shadow-lg shadow-orange-500/25 text-white rounded-xl text-sm font-bold">
          Tentar novamente
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-8 w-full max-w-5xl mx-auto">

        {/* Header */}
        <div>
          <Link
            href={`/admin/eventos/${eventoId}`}
            className="inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-slate-900 transition-colors mb-6 bg-white px-4 py-2 rounded-full shadow-sm border border-slate-200"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar ao painel do evento
          </Link>

          <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight flex items-center gap-3">
            <Package className="w-8 h-8 text-[#ed7424]" />
            Itens de Kit
          </h1>
          {eventoNome && <p className="text-base text-slate-500 mt-2 font-medium">{eventoNome}</p>}
          <p className="text-slate-400 mt-1 text-sm">Selecione um kit para gerenciar o estoque e visualizar dados de vendas.</p>
        </div>

        {/* Sem kits */}
        {kits.length === 0 && (
          <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-16 flex flex-col items-center gap-5 text-center">
            <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center border border-slate-100">
              <Package className="w-10 h-10 text-slate-300" />
            </div>
            <div>
              <p className="text-slate-700 font-bold text-lg">Nenhum kit configurado</p>
              <p className="text-slate-500 mt-1 max-w-sm">Este evento não possui kits ou itens cadastrados para gerenciar estoque.</p>
            </div>
            <Link
              href={`/admin/eventos/${eventoId}/editar`}
              className="mt-2 text-sm font-bold text-[#ed7424] bg-orange-50 px-5 py-2.5 rounded-xl hover:bg-orange-100 transition-colors"
            >
              Ir para configuração de kits
            </Link>
          </div>
        )}

        {/* Grid de cards */}
        {kits.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {kits.map((kit) => {
              const totalItens = kit.itens.length;
              const receitaOpcional = kit.itens.reduce((s, i) => s + i.valorArrecadado, 0);
              const temReceita = receitaOpcional > 0;

              return (
                <Link
                  key={kit.id}
                  href={`/admin/eventos/${eventoId}/itens-de-kit/${kit.id}`}
                  className="group relative flex flex-col bg-white rounded-2xl p-6 border border-slate-200 shadow-sm hover:shadow-xl hover:shadow-[#ed7424]/5 hover:-translate-y-1 hover:border-[#ed7424]/30 transition-all duration-300 overflow-hidden"
                >
                  <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-[#ed7424]/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity rounded-bl-[100px] pointer-events-none" />

                  <div className="relative z-10 flex-1">
                    {/* Topo: ícone + seta */}
                    <div className="flex items-start justify-between mb-5">
                      <div className="w-12 h-12 bg-slate-50 group-hover:bg-[#ed7424] rounded-xl flex items-center justify-center transition-colors duration-300 border border-slate-100 group-hover:border-transparent flex-shrink-0 shadow-sm">
                        <Package className="w-6 h-6 text-slate-500 group-hover:text-white transition-colors duration-300" />
                      </div>
                      <div className="w-8 h-8 rounded-full bg-slate-50 group-hover:bg-[#ed7424]/10 flex items-center justify-center transition-colors shrink-0">
                        <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#ed7424] transition-colors" />
                      </div>
                    </div>

                    {/* Nome do kit */}
                    <div className="mb-4">
                      <span className="inline-block mb-2 text-[10px] font-bold uppercase tracking-widest text-[#ed7424] opacity-80">
                        Controle de Estoque
                      </span>
                      <h3 className="text-lg font-bold text-slate-900 group-hover:text-[#ed7424] transition-colors">{kit.nome}</h3>
                    </div>

                    {/* Métricas resumidas */}
                    <div className="bg-slate-50/50 p-3 rounded-lg border border-slate-100/50 space-y-2 min-h-[76px]">
                      <div className="flex items-center gap-2 text-sm text-slate-600">
                        <Hash className="w-3.5 h-3.5 text-slate-400" />
                        <span className="font-semibold">{totalItens} {totalItens === 1 ? 'item' : 'itens'}</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-slate-600">
                        <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
                        <span className="font-semibold">{kit.quantidadeVendida} vendidos</span>
                        {kit.quantidade && (
                          <span className="text-xs text-slate-400">/ {kit.quantidade}</span>
                        )}
                      </div>
                      {temReceita && (
                        <div className="flex items-center gap-2 text-sm text-[#ed7424]">
                          <DollarSign className="w-3.5 h-3.5" />
                          <span className="font-semibold">{formatCurrency(receitaOpcional)}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Footer */}
                  <div className="relative z-10 flex items-center justify-between mt-auto pt-4 border-t border-slate-100 group-hover:border-[#ed7424]/10 transition-colors">
                    <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1.5 uppercase tracking-wider">
                      <Package className="w-4 h-4 text-slate-400 group-hover:text-[#ed7424] transition-colors" />
                      Gerenciar Estoque
                    </span>
                    <span className="text-[11px] px-2.5 py-1 bg-slate-100 text-slate-600 group-hover:bg-[#ed7424]/10 group-hover:text-[#ed7424] rounded-md font-bold uppercase tracking-wider transition-colors border border-slate-200 group-hover:border-transparent">
                      Kit
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
  );
}
