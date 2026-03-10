"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import Loading from "@/app/loading";
import {
  ArrowLeft,
  Download,
  Users,
  BarChart2,
  MapPin,
  Loader2,
} from "lucide-react";

interface Inscricao {
  id: string;
  status: string;
  nomeAtleta: string;
  cpf: string;
  email: string;
  telefone: string;
  dataNascimento: string;
  sexo: string;
  cidade: string;
  estado: string;
  valorFinal: number;
  categoria: { id: string; nome: string; distancia: string };
}

interface CategoriaStats {
  id: string;
  nome: string;
  distancia: string;
  total: number;
  confirmadas: number;
  vagasTotal: number | null;
  percentual: number;
}

interface Estatistica { status: string; _count: number }

export default function RelatoriosPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [eventoNome, setEventoNome] = useState("");
  const [inscricoes, setInscricoes] = useState<Inscricao[]>([]);
  const [loading, setLoading] = useState(true);
  const [exportando, setExportando] = useState(false);

  useEffect(() => {
    async function load() {
      try {
        const [statsRes, inscRes] = await Promise.all([
          apiFetch(`/eventos/admin/${id}/stats`).then((r) => r.json()),
          apiFetch(`/inscricoes/evento/${id}?limit=2000&page=1`).then((r) => r.json()),
        ]);
        setEventoNome(statsRes.evento.titulo);
        setInscricoes(inscRes.inscricoes ?? []);
      } catch {
        router.push(`/admin/eventos/${id}`);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id, router]);

  // ---------- Cálculos ----------

  const confirmadas = inscricoes.filter((i) => i.status === "CONFIRMADA");

  // Por categoria
  const categoriaMap = new Map<string, CategoriaStats>();
  for (const insc of inscricoes) {
    const cat = insc.categoria;
    if (!categoriaMap.has(cat.id)) {
      categoriaMap.set(cat.id, { id: cat.id, nome: cat.nome, distancia: cat.distancia, total: 0, confirmadas: 0, vagasTotal: null, percentual: 0 });
    }
    const entry = categoriaMap.get(cat.id)!;
    entry.total++;
    if (insc.status === "CONFIRMADA") entry.confirmadas++;
  }
  const categoriasStats = Array.from(categoriaMap.values()).sort((a, b) => b.confirmadas - a.confirmadas);

  // Gênero (só confirmadas)
  const totalConf = confirmadas.length;
  const masculino = confirmadas.filter((i) => i.sexo === "M").length;
  const feminino = confirmadas.filter((i) => i.sexo === "F").length;
  const pctM = totalConf > 0 ? Math.round((masculino / totalConf) * 100) : 0;
  const pctF = totalConf > 0 ? Math.round((feminino / totalConf) * 100) : 0;

  // Top municípios (só confirmadas)
  const municipioMap = new Map<string, number>();
  for (const insc of confirmadas) {
    const key = `${insc.cidade}/${insc.estado}`;
    municipioMap.set(key, (municipioMap.get(key) ?? 0) + 1);
  }
  const topMunicipios = Array.from(municipioMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8);

  // ---------- Export CSV ----------
  const exportarCSV = useCallback(() => {
    setExportando(true);
    try {
      const headers = ["Nº", "Nome", "CPF", "Email", "Telefone", "Nascimento", "Sexo", "Cidade", "UF", "Categoria", "Distância", "Status", "Valor (R$)"];
      const rows = inscricoes.map((i, idx) => [
        idx + 1,
        i.nomeAtleta,
        i.cpf,
        i.email,
        i.telefone,
        i.dataNascimento,
        i.sexo,
        i.cidade,
        i.estado,
        i.categoria.nome,
        i.categoria.distancia,
        i.status,
        (i.valorFinal / 100).toFixed(2).replace(".", ","),
      ]);
      const csvContent = [headers, ...rows].map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(";")).join("\n");
      const blob = new Blob(["\uFEFF" + csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `inscricoes-${eventoNome.toLowerCase().replace(/\s+/g, "-")}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExportando(false);
    }
  }, [inscricoes, eventoNome]);

  if (loading) return <Loading />;

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* Header */}
        <div className="flex items-center justify-between mb-6 gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <Link
              href={`/admin/eventos/${id}`}
              className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              {eventoNome || "Evento"}
            </Link>
          </div>
          <button
            onClick={exportarCSV}
            disabled={exportando || inscricoes.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-700 text-white text-sm font-semibold rounded-xl transition-colors disabled:opacity-50"
          >
            {exportando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            Exportar CSV
          </button>
        </div>

        <h1 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-2">
          <BarChart2 className="w-5 h-5 text-[#ed7424]" />
          Relatórios — {eventoNome}
        </h1>

        {/* Por Categoria */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm mb-5 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
            <Users className="w-4 h-4 text-slate-400" />
            <h2 className="text-sm font-bold text-slate-800">Por Categoria</h2>
          </div>
          {categoriasStats.length === 0 ? (
            <p className="px-6 py-8 text-sm text-slate-400 text-center">Nenhuma inscrição encontrada.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-100">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider">Categoria</th>
                    <th className="px-6 py-3 text-center text-xs font-bold text-slate-500 uppercase tracking-wider">Total</th>
                    <th className="px-6 py-3 text-center text-xs font-bold text-slate-500 uppercase tracking-wider">Confirmadas</th>
                    <th className="px-6 py-3 text-left text-xs font-bold text-slate-500 uppercase tracking-wider min-w-[160px]">Ocupação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {categoriasStats.map((cat) => {
                    const pct = cat.total > 0 ? Math.round((cat.confirmadas / cat.total) * 100) : 0;
                    return (
                      <tr key={cat.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-6 py-3">
                          <p className="font-semibold text-slate-900">{cat.nome}</p>
                          <p className="text-xs text-slate-400">{cat.distancia}</p>
                        </td>
                        <td className="px-6 py-3 text-center font-bold text-slate-700">{cat.total}</td>
                        <td className="px-6 py-3 text-center">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700">{cat.confirmadas}</span>
                        </td>
                        <td className="px-6 py-3">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 bg-slate-100 rounded-full h-2 overflow-hidden">
                              <div
                                className="h-2 rounded-full bg-[#ed7424] transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <span className="text-xs font-bold text-slate-600 w-9 text-right">{pct}%</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Gênero + Municípios */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">

          {/* Gênero */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100">
              <h2 className="text-sm font-bold text-slate-800">Distribuição por Gênero</h2>
              <p className="text-xs text-slate-400 mt-0.5">Baseado em inscrições confirmadas</p>
            </div>
            <div className="p-6 space-y-4">
              {totalConf === 0 ? (
                <p className="text-sm text-slate-400 text-center py-4">Sem confirmações ainda.</p>
              ) : (
                <>
                  <div>
                    <div className="flex justify-between text-sm font-semibold mb-1.5">
                      <span className="text-slate-700">Masculino</span>
                      <span className="text-blue-600">{masculino} <span className="text-slate-400 font-normal">({pctM}%)</span></span>
                    </div>
                    <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-3 bg-blue-400 rounded-full transition-all" style={{ width: `${pctM}%` }} />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-sm font-semibold mb-1.5">
                      <span className="text-slate-700">Feminino</span>
                      <span className="text-pink-600">{feminino} <span className="text-slate-400 font-normal">({pctF}%)</span></span>
                    </div>
                    <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-3 bg-pink-400 rounded-full transition-all" style={{ width: `${pctF}%` }} />
                    </div>
                  </div>
                  <p className="text-xs text-slate-400 pt-1">{totalConf} atletas confirmados no total</p>
                </>
              )}
            </div>
          </div>

          {/* Top Municípios */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-slate-400" />
              <h2 className="text-sm font-bold text-slate-800">Top Municípios</h2>
            </div>
            <div className="p-6">
              {topMunicipios.length === 0 ? (
                <p className="text-sm text-slate-400 text-center py-4">Sem confirmações ainda.</p>
              ) : (
                <ol className="space-y-3">
                  {topMunicipios.map(([municipio, count], idx) => (
                    <li key={municipio} className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-5 h-5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-bold flex items-center justify-center shrink-0">{idx + 1}</span>
                        <span className="text-sm text-slate-700 font-medium truncate">{municipio}</span>
                      </div>
                      <span className="text-sm font-bold text-slate-900 shrink-0">{count}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
