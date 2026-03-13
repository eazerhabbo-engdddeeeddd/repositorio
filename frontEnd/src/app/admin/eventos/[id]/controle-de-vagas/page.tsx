'use client';

import { useState, useEffect, useCallback } from 'react';
import { ArrowLeft, Loader2, AlertCircle, Users, CheckCircle, Lock, TrendingUp } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { apiFetch } from '@/lib/api';

// ── Tipos ──────────────────────────────────────────────────────────────────

interface CategoriaVagas {
  id: string;
  nome: string;
  distancia: string;
  vagas: number | null;
  confirmadas: number;
  restantes: number | null;
}

interface VagasData {
  totais: {
    vagas: number | null;
    confirmadas: number;
    restantes: number | null;
  };
  categorias: CategoriaVagas[];
}

// ── Componente ─────────────────────────────────────────────────────────────

export default function ControleDeVagasPage() {
  const params = useParams();
  const eventoId = params.id as string;

  const [dados, setDados] = useState<VagasData | null>(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [eventoNome, setEventoNome] = useState('');

  const carregarDados = useCallback(async () => {
    setLoading(true);
    setErro(null);
    try {
      const [vagasRes, eventoRes] = await Promise.all([
        apiFetch(`/eventos/admin/${eventoId}/vagas`),
        apiFetch(`/eventos/${eventoId}`),
      ]);
      if (!vagasRes.ok) throw new Error('Erro ao carregar vagas');
      const vagasData = await vagasRes.json();
      const eventoData = eventoRes.ok ? await eventoRes.json() : {};
      setDados(vagasData);
      setEventoNome(eventoData.evento?.titulo ?? eventoData.titulo ?? '');
    } catch {
      setErro('Erro ao carregar dados de vagas.');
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

  if (erro || !dados) {
    return (
      <div className="min-h-screen bg-slate-50/50 flex flex-col items-center justify-center gap-5">
        <div className="w-16 h-16 bg-red-50 rounded-full flex items-center justify-center">
          <AlertCircle className="w-8 h-8 text-red-500" />
        </div>
        <p className="text-slate-700 font-semibold text-lg">{erro ?? 'Erro ao carregar dados.'}</p>
        <button onClick={carregarDados} className="px-5 py-2.5 bg-[#ed7424] hover:bg-[#de5a1a] transition-colors shadow-lg shadow-orange-500/25 text-white rounded-xl text-sm font-bold">
          Tentar novamente
        </button>
      </div>
    );
  }

  const { totais, categorias } = dados;
  const pctGeral = totais.vagas ? Math.min(100, Math.round((totais.confirmadas / totais.vagas) * 100)) : null;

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
          <Users className="w-8 h-8 text-blue-600" />
          Controle de Vagas
        </h1>
        {eventoNome && <p className="text-base text-slate-500 mt-2 font-medium">{eventoNome}</p>}
        <p className="text-slate-400 mt-1 text-sm">Apenas inscrições confirmadas são contabilizadas.</p>
      </div>

      {/* KPIs totais */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-100">
          {/* Vagas totais */}
          <div className="p-6 md:p-8 flex items-center gap-4 hover:bg-slate-50/50 transition-colors">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 flex items-center justify-center shrink-0 border border-blue-100/50">
              <Lock className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">Vagas Disponíveis</p>
              <p className="text-2xl font-black text-slate-800 leading-none">
                {totais.vagas != null ? totais.vagas.toLocaleString('pt-BR') : '∞'}
              </p>
              {totais.vagas == null && (
                <p className="text-xs text-slate-400 mt-0.5">Sem limite definido</p>
              )}
            </div>
          </div>

          {/* Confirmadas */}
          <div className="p-6 md:p-8 flex items-center gap-4 hover:bg-slate-50/50 transition-colors">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 flex items-center justify-center shrink-0 border border-emerald-100/50">
              <CheckCircle className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">Inscritos Confirmados</p>
              <p className="text-2xl font-black text-emerald-700 leading-none">
                {totais.confirmadas.toLocaleString('pt-BR')}
              </p>
              {pctGeral != null && (
                <p className="text-xs text-slate-400 mt-0.5">{pctGeral}% das vagas</p>
              )}
            </div>
          </div>

          {/* Restantes */}
          <div className="p-6 md:p-8 flex items-center gap-4 hover:bg-slate-50/50 transition-colors">
            <div className="w-12 h-12 rounded-2xl bg-orange-50 flex items-center justify-center shrink-0 border border-[#ed7424]/20">
              <Users className="w-5 h-5 text-orange-600" />
            </div>
            <div>
              <p className="text-[11px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">Vagas Restantes</p>
              <p className={`text-2xl font-black leading-none ${totais.restantes === 0 ? 'text-red-600' : 'text-[#ed7424]'}`}>
                {totais.restantes != null ? totais.restantes.toLocaleString('pt-BR') : '∞'}
              </p>
              {totais.restantes === 0 && (
                <p className="text-xs text-red-500 mt-0.5 font-semibold">Esgotado</p>
              )}
            </div>
          </div>
        </div>

        {/* Barra geral de ocupação */}
        {pctGeral != null && (
          <div className="px-6 md:px-8 pb-6 pt-2 border-t border-slate-100 bg-slate-50/50">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">Ocupação Geral</span>
              <span className="text-xs font-black text-slate-700">{pctGeral}%</span>
            </div>
            <div className="h-2.5 bg-slate-200 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-1000 ease-out ${pctGeral >= 90 ? 'bg-red-500' : pctGeral >= 70 ? 'bg-[#ed7424]' : 'bg-emerald-500'}`}
                style={{ width: `${pctGeral}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Breakdown por categoria */}
      <div>
        <h2 className="text-lg font-extrabold text-slate-800 flex items-center gap-2 px-2 mb-4">
          <TrendingUp className="w-5 h-5 text-[#ed7424]" />
          Por Categoria
        </h2>

        {categorias.length === 0 ? (
          <div className="bg-white rounded-3xl border border-slate-100 shadow-sm p-12 flex flex-col items-center gap-4 text-center">
            <Users className="w-10 h-10 text-slate-300" />
            <p className="text-slate-500 font-semibold">Nenhuma categoria ativa encontrada.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {categorias.map((cat) => {
              const pct = cat.vagas ? Math.min(100, Math.round((cat.confirmadas / cat.vagas) * 100)) : null;
              const esgotada = cat.restantes === 0 && cat.vagas != null;

              return (
                <div key={cat.id} className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 hover:border-slate-300 transition-colors">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    {/* Info da categoria */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-base font-extrabold text-slate-900 truncate">{cat.nome}</h3>
                        <span className="text-xs px-2 py-0.5 bg-slate-100 text-slate-600 rounded-md font-bold border border-slate-200">
                          {cat.distancia}
                        </span>
                        {esgotada && (
                          <span className="text-xs px-2 py-0.5 bg-red-50 text-red-600 rounded-md font-bold border border-red-200">
                            Esgotado
                          </span>
                        )}
                      </div>

                      {/* Barra de ocupação */}
                      {pct != null && (
                        <div className="mt-3 flex items-center gap-3">
                          <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-1000 ease-out ${pct >= 90 ? 'bg-red-500' : pct >= 70 ? 'bg-[#ed7424]' : 'bg-emerald-500'}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-xs font-black text-slate-600 shrink-0">{pct}%</span>
                        </div>
                      )}
                    </div>

                    {/* Números */}
                    <div className="flex items-center gap-4 sm:gap-6 shrink-0">
                      <div className="text-center">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">Vagas</p>
                        <p className="text-xl font-black text-slate-700">{cat.vagas != null ? cat.vagas.toLocaleString('pt-BR') : '∞'}</p>
                      </div>
                      <div className="w-px h-10 bg-slate-100" />
                      <div className="text-center">
                        <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest mb-0.5">Confirmados</p>
                        <p className="text-xl font-black text-emerald-700">{cat.confirmadas.toLocaleString('pt-BR')}</p>
                      </div>
                      <div className="w-px h-10 bg-slate-100" />
                      <div className="text-center">
                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-0.5">Restantes</p>
                        <p className={`text-xl font-black ${esgotada ? 'text-red-600' : 'text-[#ed7424]'}`}>
                          {cat.restantes != null ? cat.restantes.toLocaleString('pt-BR') : '∞'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
