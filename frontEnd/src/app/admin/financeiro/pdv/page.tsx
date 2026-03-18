"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { ArrowLeft, ChevronDown, Loader2, FileDown, MonitorSmartphone, CheckCircle, XCircle, Users } from "lucide-react";

// ─── Tipos ───────────────────────────────────────────────────────────────────

interface Colaborador {
  id: string;
  usuario: { nome: string; cpf: string; email: string };
  eventos: { evento: { id: string; titulo: string } }[];
}

interface Inscricao {
  id: string;
  numero: number | null;
  nomeAtleta: string;
  cpf: string;
  status: string;
  criadoEm: string;
  evento: { id: string; titulo: string };
  categoria: { nome: string };
}

interface RelatorioData {
  colaborador: { id: string; usuario: { nome: string; cpf: string; email: string } };
  inscricoes: Inscricao[];
  resumo: { total: number; confirmadas: number; canceladas: number };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR");
}

function formatCpf(cpf: string) {
  return cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
}

function statusLabel(s: string) {
  const map: Record<string, string> = {
    CONFIRMADA: "Confirmada", CANCELADA: "Cancelada",
    EXPIRADA: "Expirada", REEMBOLSADA: "Reembolsada",
    PENDENTE_PAGAMENTO: "Pendente", RESERVADA: "Reservada",
  };
  return map[s] ?? s;
}

function statusStyle(s: string) {
  if (s === "CONFIRMADA") return "bg-emerald-50 text-emerald-700";
  if (["CANCELADA", "EXPIRADA", "REEMBOLSADA"].includes(s)) return "bg-red-50 text-red-600";
  return "bg-slate-100 text-slate-500";
}

// ─── Componente ──────────────────────────────────────────────────────────────

export default function PdvRelatorioPage() {
  const [colaboradores, setColaboradores] = useState<Colaborador[]>([]);

  const [colaboradorAberto, setColaboradorAberto] = useState(false);
  const [eventoAberto, setEventoAberto] = useState(false);
  const colaboradorRef = useRef<HTMLDivElement>(null);
  const eventoRef = useRef<HTMLDivElement>(null);

  const [colaboradorId, setColaboradorId] = useState("");
  const [eventoId, setEventoId] = useState("");

  const [dados, setDados] = useState<RelatorioData | null>(null);
  const [loading, setLoading] = useState(false);
  const [gerandoPdf, setGerandoPdf] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [busca, setBusca] = useState("");

  // ─── Fetch inicial ──────────────────────────────────────────────────────────

  useEffect(() => {
    apiFetch("/colaboradores-pdv").then(async (res) => {
      if (res.ok) {
        const data = await res.json();
        setColaboradores(data.colaboradores ?? []);
      }
    });

    function handler(e: MouseEvent) {
      if (colaboradorRef.current && !colaboradorRef.current.contains(e.target as Node)) setColaboradorAberto(false);
      if (eventoRef.current && !eventoRef.current.contains(e.target as Node)) setEventoAberto(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Reset evento ao trocar colaborador
  useEffect(() => {
    setEventoId("");
    setDados(null);
  }, [colaboradorId]);

  // ─── Gerar relatório ────────────────────────────────────────────────────────

  async function gerarRelatorio() {
    if (!colaboradorId) { setErro("Selecione um colaborador para gerar o relatório."); return; }
    setLoading(true);
    setErro(null);
    try {
      const params = new URLSearchParams({ colaboradorId });
      if (eventoId) params.set("eventoId", eventoId);
      const res = await apiFetch(`/colaboradores-pdv/admin/relatorio?${params}`);
      if (!res.ok) throw new Error();
      setDados(await res.json());
      setBusca("");
    } catch {
      setErro("Não foi possível gerar o relatório. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  // ─── Gerar PDF ──────────────────────────────────────────────────────────────

  async function baixarPdf() {
    if (!dados) return;
    setGerandoPdf(true);
    try {
      const { default: jsPDF } = await import("jspdf");
      const { default: autoTable } = await import("jspdf-autotable");

      const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      const pageW = doc.internal.pageSize.getWidth();
      const now = new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

      const BRAND: [number, number, number] = [237, 116, 36];
      const DARK: [number, number, number] = [15, 23, 42];
      const MUTED: [number, number, number] = [100, 116, 139];
      const BORDER: [number, number, number] = [226, 232, 240];
      const marginLeft = 14;
      const contentW = pageW - marginLeft * 2;

      // ── Cabeçalho ────────────────────────────────────────────────────────────
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(...BRAND);
      doc.text("CONTA PASSOS", marginLeft, 18);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(...MUTED);
      doc.text(`Gerado em: ${now}`, pageW - marginLeft, 18, { align: "right" });
      doc.setFont("helvetica", "bold");
      doc.setFontSize(18);
      doc.setTextColor(...DARK);
      doc.text("Relatório de Inscrições PDV", marginLeft, 26);
      doc.setDrawColor(...BORDER);
      doc.setLineWidth(0.3);
      doc.line(marginLeft, 32, pageW - marginLeft, 32);

      // ── Meta-dados ───────────────────────────────────────────────────────────
      const nomeEvento = eventoId
        ? (colaboradorSelecionado?.eventos.find(e => e.evento.id === eventoId)?.evento.titulo ?? "—")
        : "Todos os eventos";
      doc.setFontSize(9);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(...DARK);
      doc.text("Colaborador:", marginLeft, 40);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(...MUTED);
      doc.text(dados.colaborador.usuario.nome, marginLeft + 22, 40);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(...DARK);
      doc.text("Evento:", marginLeft + 110, 40);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(...MUTED);
      doc.text(nomeEvento, marginLeft + 122, 40);

      // ── Cards KPI ────────────────────────────────────────────────────────────
      const kpis = [
        { label: "TOTAL DE INSCRIÇÕES", valor: String(dados.resumo.total) },
        { label: "CONFIRMADAS", valor: String(dados.resumo.confirmadas) },
        { label: "CANCELADAS / EXPIRADAS", valor: String(dados.resumo.canceladas) },
        { label: "TAXA DE CONFIRMAÇÃO", valor: dados.resumo.total > 0 ? `${Math.round((dados.resumo.confirmadas / dados.resumo.total) * 100)}%` : "0%" },
      ];
      const kpiW = (contentW - 9) / 4;
      let cx = marginLeft;
      const kpiY = 48;
      kpis.forEach((kpi) => {
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(...BORDER);
        doc.setLineWidth(0.3);
        doc.roundedRect(cx, kpiY, kpiW, 20, 1.5, 1.5, "FD");
        doc.setFillColor(...BRAND);
        doc.roundedRect(cx, kpiY, kpiW, 1.5, 1.5, 1.5, "F");
        doc.rect(cx, kpiY + 0.8, kpiW, 0.7, "F");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(6.5);
        doc.setTextColor(...MUTED);
        doc.text(kpi.label, cx + 4, kpiY + 7);
        doc.setFontSize(14);
        doc.setTextColor(...DARK);
        doc.text(kpi.valor, cx + 4, kpiY + 16);
        cx += kpiW + 3;
      });

      // ── Tabela ───────────────────────────────────────────────────────────────
      const nextY = kpiY + 20 + 12;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(...DARK);
      doc.text("Lista de Inscrições", marginLeft, nextY);

      autoTable(doc, {
        startY: nextY + 4,
        head: [["Data", "Atleta", "CPF", "Evento", "Categoria", "Nº Peito", "Status"]],
        body: inscricoesFiltradas.map(i => [
          formatDate(i.criadoEm),
          i.nomeAtleta,
          formatCpf(i.cpf),
          i.evento.titulo,
          i.categoria.nome,
          i.numero ?? "—",
          statusLabel(i.status),
        ]),
        theme: "plain",
        headStyles: { fillColor: 255, textColor: MUTED, fontStyle: "bold", fontSize: 7.5, lineWidth: { bottom: 0.5 }, lineColor: BORDER },
        bodyStyles: { fontSize: 8, textColor: [51, 65, 85], cellPadding: { top: 3, bottom: 3, left: 3, right: 3 } },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        columnStyles: { 5: { halign: "center" } },
        margin: { left: marginLeft, right: marginLeft },
        foot: [["", `Total: ${inscricoesFiltradas.length} inscrição(ões)`, "", "", "", "", ""]],
        footStyles: { fillColor: 255, textColor: BRAND, fontStyle: "bold", fontSize: 8.5, lineWidth: { top: 0.5 }, lineColor: BORDER },
      });

      // ── Rodapé ───────────────────────────────────────────────────────────────
      const pages = doc.getNumberOfPages();
      for (let p = 1; p <= pages; p++) {
        doc.setPage(p);
        const yPos = doc.internal.pageSize.getHeight() - 10;
        doc.setDrawColor(...BORDER);
        doc.setLineWidth(0.3);
        doc.line(marginLeft, yPos - 3, pageW - marginLeft, yPos - 3);
        doc.setFontSize(7);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(160, 160, 160);
        doc.text("ContaPassos — Documento gerado eletronicamente e de uso confidencial.", marginLeft, yPos + 1);
        doc.text(`Página ${p} de ${pages}`, pageW - marginLeft, yPos + 1, { align: "right" });
      }

      const nomeArquivo = dados.colaborador.usuario.nome.replace(/[^a-zA-Z0-9]/g, "_").toUpperCase();
      doc.save(`Relatorio_PDV_${nomeArquivo}.pdf`);
    } finally {
      setGerandoPdf(false);
    }
  }

  // ─── Filtro de busca ─────────────────────────────────────────────────────────

  const inscricoesFiltradas = (dados?.inscricoes ?? []).filter(i => {
    if (!busca) return true;
    const q = busca.toLowerCase();
    return (
      i.nomeAtleta.toLowerCase().includes(q) ||
      i.cpf.includes(busca.replace(/\D/g, "")) ||
      i.evento.titulo.toLowerCase().includes(q) ||
      i.categoria.nome.toLowerCase().includes(q)
    );
  });

  const colaboradorSelecionado = colaboradores.find(c => c.id === colaboradorId);
  const eventosColaborador = colaboradorSelecionado?.eventos ?? [];
  const eventoSelecionado = eventosColaborador.find(e => e.evento.id === eventoId);
  const taxaConfirmacao = dados && dados.resumo.total > 0
    ? Math.round((dados.resumo.confirmadas / dados.resumo.total) * 100)
    : 0;

  // ─── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">

      {/* Header */}
      <div className="flex items-center gap-3">
        <Link href="/admin/financeiro" className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-0.5">
            <Link href="/admin/financeiro" className="hover:text-slate-600 transition-colors">Relatórios</Link>
            <span>/</span>
            <span className="text-slate-600">Inscrições PDV</span>
          </div>
          <h2 className="text-2xl font-bold text-slate-900">Relatório de Inscrições PDV</h2>
        </div>
      </div>

      {/* Filtros */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-slate-700">Filtros</h3>
        <div className="flex flex-wrap gap-2 sm:gap-3">

          {/* Colaborador */}
          <div className="flex flex-col gap-1 w-full sm:w-auto">
            <label className="text-xs text-slate-500 font-medium">
              Colaborador <span className="text-[#ed7424]">*</span>
            </label>
            <div ref={colaboradorRef} className="relative">
              <button
                type="button"
                onClick={() => setColaboradorAberto(v => !v)}
                className={`flex items-center gap-2 pl-3 pr-3 py-2.5 bg-white border rounded-xl text-sm font-medium transition-all min-w-0 w-full sm:min-w-[240px] ${colaboradorAberto ? "border-[#ed7424] ring-1 ring-[#ed7424] text-[#ed7424]" : "border-slate-200 text-slate-700 hover:border-slate-300"}`}
              >
                <span className="flex-1 text-left truncate">
                  {colaboradorSelecionado?.usuario.nome ?? "Selecione um colaborador"}
                </span>
                <ChevronDown className={`w-4 h-4 flex-shrink-0 text-slate-400 transition-transform ${colaboradorAberto ? "rotate-180" : ""}`} />
              </button>
              {colaboradorAberto && (
                <div className="absolute left-0 top-full mt-2 w-80 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 overflow-hidden">
                  <div className="p-1.5 max-h-64 overflow-y-auto">
                    {colaboradores.length === 0 && (
                      <p className="text-xs text-slate-400 px-3 py-3">Nenhum colaborador cadastrado</p>
                    )}
                    {colaboradores.map((c, idx) => (
                      <div key={c.id}>
                        {idx > 0 && <div className="mx-3 border-t border-slate-100" />}
                        <button
                          onClick={() => { setColaboradorId(c.id); setColaboradorAberto(false); }}
                          className={`w-full flex items-start gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors text-left ${colaboradorId === c.id ? "bg-[#ed7424]/10 text-[#ed7424] font-semibold" : "text-slate-700 hover:bg-slate-50"}`}
                        >
                          {colaboradorId === c.id && <span className="w-1.5 h-1.5 rounded-full bg-[#ed7424] flex-shrink-0 mt-1.5" />}
                          <div className={colaboradorId === c.id ? "" : "pl-3.5"}>
                            <p className="font-medium leading-tight">{c.usuario.nome}</p>
                            <p className="text-xs text-slate-400 mt-0.5">{formatCpf(c.usuario.cpf)}</p>
                          </div>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Evento */}
          {colaboradorId && eventosColaborador.length > 0 && (
            <div className="flex flex-col gap-1 w-full sm:w-auto">
              <label className="text-xs text-slate-500 font-medium">Evento</label>
              <div ref={eventoRef} className="relative">
                <button
                  type="button"
                  onClick={() => setEventoAberto(v => !v)}
                  className={`flex items-center gap-2 pl-3 pr-3 py-2.5 bg-white border rounded-xl text-sm font-medium transition-all min-w-0 w-full sm:min-w-[220px] ${eventoAberto ? "border-[#ed7424] ring-1 ring-[#ed7424] text-[#ed7424]" : "border-slate-200 text-slate-700 hover:border-slate-300"}`}
                >
                  <span className="flex-1 text-left truncate">
                    {eventoSelecionado?.evento.titulo ?? "Todos os eventos"}
                  </span>
                  <ChevronDown className={`w-4 h-4 flex-shrink-0 text-slate-400 transition-transform ${eventoAberto ? "rotate-180" : ""}`} />
                </button>
                {eventoAberto && (
                  <div className="absolute left-0 top-full mt-2 w-72 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 overflow-hidden">
                    <div className="p-1.5 max-h-56 overflow-y-auto">
                      <button
                        onClick={() => { setEventoId(""); setEventoAberto(false); }}
                        className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors text-left ${!eventoId ? "bg-[#ed7424]/10 text-[#ed7424] font-semibold" : "text-slate-700 hover:bg-slate-50"}`}
                      >
                        {!eventoId && <span className="w-1.5 h-1.5 rounded-full bg-[#ed7424] flex-shrink-0" />}
                        <span className={!eventoId ? "" : "pl-3.5"}>Todos os eventos</span>
                      </button>
                      {eventosColaborador.map((e) => (
                        <div key={e.evento.id}>
                          <div className="mx-3 border-t border-slate-100" />
                          <button
                            onClick={() => { setEventoId(e.evento.id); setEventoAberto(false); }}
                            className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors text-left ${eventoId === e.evento.id ? "bg-[#ed7424]/10 text-[#ed7424] font-semibold" : "text-slate-700 hover:bg-slate-50"}`}
                          >
                            {eventoId === e.evento.id && <span className="w-1.5 h-1.5 rounded-full bg-[#ed7424] flex-shrink-0" />}
                            <span className={eventoId === e.evento.id ? "" : "pl-3.5"}>{e.evento.titulo}</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex justify-end pt-1">
          <button
            onClick={gerarRelatorio}
            disabled={loading || !colaboradorId}
            className="cursor-pointer inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold rounded-xl hover:brightness-90 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <MonitorSmartphone className="w-4 h-4" />}
            {loading ? "Gerando..." : "Gerar Relatório"}
          </button>
        </div>
      </div>

      {/* Erro */}
      {erro && (
        <div className="px-4 py-3 bg-red-50 border border-red-100 text-red-700 rounded-xl text-sm">{erro}</div>
      )}

      {/* Resultado */}
      {dados && (
        <>
          {/* Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Total de Inscrições", valor: dados.resumo.total, sub: "Realizadas pelo colaborador", icon: Users, cor: "text-slate-700", bg: "bg-slate-50", borda: "border-slate-200" },
              { label: "Confirmadas", valor: dados.resumo.confirmadas, sub: "Inscrições ativas", icon: CheckCircle, cor: "text-emerald-600", bg: "bg-emerald-50", borda: "border-emerald-100" },
              { label: "Canceladas / Expiradas", valor: dados.resumo.canceladas, sub: "Não concluídas", icon: XCircle, cor: "text-red-500", bg: "bg-red-50", borda: "border-red-100" },
              { label: "Taxa de Confirmação", valor: `${taxaConfirmacao}%`, sub: "Confirmadas vs total", icon: MonitorSmartphone, cor: "text-[#ed7424]", bg: "bg-orange-50", borda: "border-orange-100" },
            ].map(({ label, valor, sub, icon: Icon, cor, bg, borda }) => (
              <div key={label} className={`bg-white rounded-2xl border ${borda} p-4 shadow-sm`}>
                <div className={`w-9 h-9 ${bg} rounded-xl flex items-center justify-center mb-3`}>
                  <Icon className={`w-4 h-4 ${cor}`} />
                </div>
                <p className="text-xs text-slate-500 font-medium mb-1">{label}</p>
                <p className={`text-2xl font-bold ${cor}`}>{valor}</p>
                <p className="text-xs text-slate-400 mt-0.5">{sub}</p>
              </div>
            ))}
          </div>

          {/* Tabela */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="flex items-center justify-between gap-4 p-4 border-b border-slate-100">
              <div className="relative flex-1 max-w-sm">
                <input
                  type="text"
                  placeholder="Buscar por atleta, CPF, evento..."
                  value={busca}
                  onChange={e => setBusca(e.target.value)}
                  className="w-full pl-4 pr-4 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#ed7424] bg-white"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-slate-500">{inscricoesFiltradas.length} registro{inscricoesFiltradas.length !== 1 ? "s" : ""}</span>
                <button
                  onClick={baixarPdf}
                  disabled={gerandoPdf || inscricoesFiltradas.length === 0}
                  className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-sm font-semibold rounded-xl hover:bg-slate-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {gerandoPdf ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
                  Baixar PDF
                </button>
              </div>
            </div>

            {inscricoesFiltradas.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mb-3">
                  <MonitorSmartphone className="w-7 h-7 text-slate-400" />
                </div>
                <p className="text-slate-600 font-medium">Nenhuma inscrição encontrada</p>
                <p className="text-slate-400 text-sm mt-1">Este colaborador ainda não realizou inscrições neste filtro</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100">
                      <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Data</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Atleta</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">CPF</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Evento</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Categoria</th>
                      <th className="text-center px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Nº Peito</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {inscricoesFiltradas.map(i => (
                      <tr key={i.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{formatDate(i.criadoEm)}</td>
                        <td className="px-4 py-3 font-medium text-slate-800 max-w-[160px] truncate">{i.nomeAtleta}</td>
                        <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{formatCpf(i.cpf)}</td>
                        <td className="px-4 py-3 text-slate-600 max-w-[160px] truncate">{i.evento.titulo}</td>
                        <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{i.categoria.nome}</td>
                        <td className="px-4 py-3 text-center text-slate-600">{i.numero ?? "—"}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${statusStyle(i.status)}`}>
                            {statusLabel(i.status)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 bg-slate-50">
                      <td colSpan={6} className="px-4 py-3 text-sm font-semibold text-slate-600">
                        Total ({inscricoesFiltradas.length} inscrição{inscricoesFiltradas.length !== 1 ? "ões" : ""})
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-[#ed7424]">
                        {inscricoesFiltradas.filter(i => i.status === "CONFIRMADA").length} confirmadas
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
