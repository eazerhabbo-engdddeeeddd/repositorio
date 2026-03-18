"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import {
  ArrowLeft, ChevronDown, Loader2, FileDown, BarChart3,
  CheckCircle, XCircle, RefreshCw, Search,
} from "lucide-react";

// ─── Tipos ───────────────────────────────────────────────────────────────────

interface Evento { id: string; titulo: string; }

interface Transacao {
  id: string;
  criadoEm: string;
  pagamentoEm: string | null;
  valor: number;
  valorLiquido: number;
  metodoPagamento: string;
  status: string;
  inscricao: {
    nomeAtleta: string;
    cpf: string;
    email: string;
    evento: { id: string; titulo: string };
    categoria: { nome: string };
  };
}

interface Resumo {
  confirmadas: { valor: number; quantidade: number };
  naoFinalizadas: { valor: number; quantidade: number };
  reembolsadas: { valor: number; quantidade: number };
  total: { valor: number; quantidade: number };
}

interface RelatorioData { resumo: Resumo; transacoes: Transacao[]; }

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatBRL(centavos: number) {
  return (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR");
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

function formatCpf(cpf: string) {
  return cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
}

function metodoLabel(m: string) {
  const map: Record<string, string> = {
    PIX: "PIX", CARTAO_CREDITO: "Cartão Crédito",
    CARTAO_DEBITO: "Cartão Débito", BOLETO: "Boleto",
  };
  return map[m] ?? m;
}

function statusLabel(s: string) {
  const map: Record<string, string> = {
    APROVADO: "Confirmada", PENDENTE: "Pendente",
    EXPIRADO: "Expirado", RECUSADO: "Recusado",
    CANCELADO: "Cancelado", REEMBOLSADO: "Reembolsado", ESTORNADO: "Estornado",
  };
  return map[s] ?? s;
}

function statusColor(s: string) {
  if (s === "APROVADO") return "text-emerald-700 bg-emerald-50";
  if (["REEMBOLSADO", "ESTORNADO"].includes(s)) return "text-blue-700 bg-blue-50";
  return "text-slate-500 bg-slate-100";
}

// ─── Componente ──────────────────────────────────────────────────────────────

export default function FaturamentoRelatorioPage() {
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [eventoAberto, setEventoAberto] = useState(false);
  const eventoRef = useRef<HTMLDivElement>(null);

  // Filtros
  const [dataInicio, setDataInicio] = useState("");
  const [dataFim, setDataFim] = useState("");
  const [eventoId, setEventoId] = useState("");
  const [statusFiltro, setStatusFiltro] = useState<"todas" | "confirmadas" | "naoFinalizadas" | "reembolsadas">("todas");

  // Resultado
  const [dados, setDados] = useState<RelatorioData | null>(null);
  const [loading, setLoading] = useState(false);
  const [gerandoPdf, setGerandoPdf] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  // Busca na tabela
  const [busca, setBusca] = useState("");

  // ─── Fetch inicial ──────────────────────────────────────────────────────────

  useEffect(() => {
    apiFetch("/eventos/admin/todos").then(async (res) => {
      if (res.ok) {
        const data = await res.json();
        setEventos(data.eventos ?? []);
      }
    });

    function handler(e: MouseEvent) {
      if (eventoRef.current && !eventoRef.current.contains(e.target as Node)) setEventoAberto(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // ─── Gerar relatório ────────────────────────────────────────────────────────

  async function gerarRelatorio() {
    setLoading(true);
    setErro(null);
    try {
      const params = new URLSearchParams();
      if (dataInicio) params.set("dataInicio", dataInicio);
      if (dataFim) params.set("dataFim", dataFim);
      if (eventoId) params.set("eventoId", eventoId);
      if (statusFiltro !== "todas") params.set("status", statusFiltro);

      const res = await apiFetch(`/pagamentos/admin/relatorio/faturamento?${params}`);
      if (!res.ok) throw new Error("Erro ao buscar dados");
      const data = await res.json();
      setDados(data);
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

      // ─── DEFINIÇÕES E CORES (UI Premium) ────────────────────────────────────
      const BRAND_COLOR: [number, number, number] = [237, 116, 36];      // #ed7424
      const TEXT_DARK: [number, number, number] = [15, 23, 42];          // slate-900
      const TEXT_MUTED: [number, number, number] = [100, 116, 139];      // slate-500
      const BORDER_COLOR: [number, number, number] = [226, 232, 240];    // slate-200
      const BG_LIGHT: [number, number, number] = [248, 250, 252];        // slate-50

      const marginLeft = 14;
      const contentWidth = pageW - (marginLeft * 2);

      // ─── CABEÇALHO CLEAN & MINIMALISTA ───────────────────────────────────────
      // Marca "CONTA PASSOS"
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(...BRAND_COLOR);
      doc.text("CONTA PASSOS", marginLeft, 18);

      // Subtítulo da marca (Data/Hora)
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(...TEXT_MUTED);
      doc.text(`Gerado em: ${now}`, pageW - marginLeft, 18, { align: "right" });

      // Título do Relatório
      doc.setFont("helvetica", "bold");
      doc.setFontSize(18);
      doc.setTextColor(...TEXT_DARK);
      doc.text("Relatório de Faturamento Consolidado", marginLeft, 26);

      // Linha separadora delicada
      doc.setDrawColor(...BORDER_COLOR);
      doc.setLineWidth(0.3);
      doc.line(marginLeft, 32, pageW - marginLeft, 32);

      // ─── META-DADOS DO FILTRO ──────────────────────────────────────────────
      const nomeEvento = eventoId ? (eventos.find(e => e.id === eventoId)?.titulo ?? "—") : "Todos os Eventos";
      const periodoStr = dataInicio || dataFim
        ? `${dataInicio ? formatDate(dataInicio) : "—"} a ${dataFim ? formatDate(dataFim) : "—"}`
        : "Todo período";
      const statusStr = { todas: "Todos Registros", confirmadas: "Confirmadas", naoFinalizadas: "Pendentes/Expiradas", reembolsadas: "Reembolsadas" }[statusFiltro];

      // Bloco 1: Período
      doc.setFontSize(8.5);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(...TEXT_DARK);
      doc.text("Período:", marginLeft, 40);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(...TEXT_MUTED);
      doc.text(periodoStr, marginLeft + 14, 40);

      // Bloco 2: Evento
      doc.setFont("helvetica", "bold");
      doc.setTextColor(...TEXT_DARK);
      doc.text("Evento:", marginLeft + 75, 40);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(...TEXT_MUTED);
      doc.text(nomeEvento, marginLeft + 88, 40);

      // Bloco 3: Status
      doc.setFont("helvetica", "bold");
      doc.setTextColor(...TEXT_DARK);
      doc.text("Status:", marginLeft + 160, 40);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(...TEXT_MUTED);
      doc.text(statusStr, marginLeft + 172, 40);

      // ─── CARDS DE KPI (Estilo Dashboard SaaS) ──────────────────────────────
      const kpis = [
        { label: "TRANSAÇÕES CONFIRMADAS", valor: formatBRL(dados.resumo.confirmadas.valor), qtd: dados.resumo.confirmadas.quantidade },
        { label: "TRANSAÇÕES NÃO FINALIZADAS", valor: formatBRL(dados.resumo.naoFinalizadas.valor), qtd: dados.resumo.naoFinalizadas.quantidade },
        { label: "VALORES REEMBOLSADOS", valor: formatBRL(dados.resumo.reembolsadas.valor), qtd: dados.resumo.reembolsadas.quantidade },
        { label: "FATURAMENTO GERAL TOTAL", valor: formatBRL(dados.resumo.total.valor), qtd: dados.resumo.total.quantidade },
      ];

      const kpiWidth = (contentWidth - (4 * 3)) / 4;
      let currentX = marginLeft;
      const kpiY = 48;
      const kpiHeight = 22;

      kpis.forEach((kpi) => {
        // Fundo do card
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(...BORDER_COLOR);
        doc.setLineWidth(0.3);
        doc.roundedRect(currentX, kpiY, kpiWidth, kpiHeight, 1.5, 1.5, "FD");

        // Tarja sutil laranja
        doc.setFillColor(...BRAND_COLOR);
        doc.roundedRect(currentX, kpiY, kpiWidth, 1.5, 1.5, 1.5, "F");
        doc.rect(currentX, kpiY + 0.8, kpiWidth, 0.7, "F");

        // Label do KPI
        doc.setFont("helvetica", "bold");
        doc.setFontSize(6.5);
        doc.setTextColor(...TEXT_MUTED);
        doc.text(kpi.label, currentX + 4, kpiY + 6.5);

        // Valor principal do KPI
        doc.setFont("helvetica", "bold");
        doc.setFontSize(13);
        doc.setTextColor(...TEXT_DARK);
        doc.text(kpi.valor, currentX + 4, kpiY + 14);

        // Subtítulo em quantidade
        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.5);
        doc.setTextColor(...TEXT_MUTED);
        doc.text(`${kpi.qtd} ticket${kpi.qtd === 1 ? "" : "s"} associado${kpi.qtd === 1 ? "" : "s"}`, currentX + 4, kpiY + 19);

        currentX += kpiWidth + 4;
      });

      let nextY = kpiY + kpiHeight + 12;

      // ─── TABELA DE TRANSAÇÕES C/ BUSCA APLICADA ────────────────────────────
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(...TEXT_DARK);
      doc.text("Extrato de Atividades (Filtros Aplicados)", marginLeft, nextY);

      const rows = transacoesFiltradas.map(t => [
        formatDate(t.criadoEm),
        t.inscricao.evento.titulo.substring(0, 30),
        t.inscricao.nomeAtleta,
        formatCpf(t.inscricao.cpf),
        metodoLabel(t.metodoPagamento),
        statusLabel(t.status),
        formatBRL(t.valor),
      ]);

      autoTable(doc, {
        startY: nextY + 4,
        head: [["Data Reg.", "Evento", "Nome do Atleta", "CPF Associado", "Métd. Pagam.", "Status Atual", "Valor Movimentado"]],
        body: rows,
        theme: "plain",
        headStyles: {
          fillColor: 255,
          textColor: [100, 116, 139],
          fontStyle: "bold",
          fontSize: 7.5,
          lineWidth: { bottom: 0.5 },
          lineColor: [226, 232, 240]
        },
        bodyStyles: {
          fontSize: 8,
          textColor: [51, 65, 85],
          cellPadding: { top: 3.5, bottom: 3.5, left: 3, right: 3 }
        },
        columnStyles: {
          5: { halign: "center", fontStyle: "bold" }, // Status
          6: { halign: "right", fontStyle: "bold", textColor: [15, 23, 42] } // Valor Movim.
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        margin: { left: marginLeft, right: marginLeft },
        foot: [["", "", "", "", "", "Soma deste extrato:", formatBRL(transacoesFiltradas.reduce((acc, t) => acc + t.valor, 0))]],
        footStyles: {
          fillColor: 255,
          textColor: BRAND_COLOR,
          fontStyle: "bold",
          fontSize: 8.5,
          halign: "right",
          lineWidth: { top: 0.5 },
          lineColor: BRAND_COLOR
        }
      });

      // ─── RODAPÉ GLOBAL ───────────────────────────────────────────────────────
      const pages = doc.getNumberOfPages();
      for (let p = 1; p <= pages; p++) {
        doc.setPage(p);
        const yPos = doc.internal.pageSize.getHeight() - 10;

        doc.setDrawColor(...BORDER_COLOR);
        doc.setLineWidth(0.3);
        doc.line(marginLeft, yPos - 3, pageW - marginLeft, yPos - 3);

        doc.setFontSize(7);
        doc.setFont("helvetica", "normal");
        doc.setTextColor(160, 160, 160);
        doc.text("ContaPassos — Documento gerado eletronicamente e de uso confidencial.", marginLeft, yPos + 1);
        doc.text(`Página ${p} de ${pages}`, pageW - marginLeft, yPos + 1, { align: "right" });
      }

      doc.save(`relatorio-faturamento-${new Date().toISOString().slice(0, 10)}.pdf`);
    } finally {
      setGerandoPdf(false);
    }
  }

  // ─── Filtro de busca na tabela ───────────────────────────────────────────────

  const transacoesFiltradas = (dados?.transacoes ?? []).filter(t => {
    if (!busca) return true;
    const q = busca.toLowerCase();
    return (
      t.inscricao.nomeAtleta.toLowerCase().includes(q) ||
      t.inscricao.cpf.includes(busca.replace(/\D/g, "")) ||
      t.inscricao.evento.titulo.toLowerCase().includes(q) ||
      t.inscricao.categoria.nome.toLowerCase().includes(q)
    );
  });

  const eventoSelecionado = eventos.find(e => e.id === eventoId);

  const STATUS_OPTS = [
    { value: "todas", label: "Todos os status" },
    { value: "confirmadas", label: "Confirmadas" },
    { value: "naoFinalizadas", label: "Não Finalizadas" },
    { value: "reembolsadas", label: "Reembolsadas" },
  ] as const;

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
            <span className="text-slate-600">Faturamento</span>
          </div>
          <h2 className="text-2xl font-bold text-slate-900">Relatório de Faturamento</h2>
        </div>
      </div>

      {/* Filtros */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-slate-700">Filtros</h3>
        <div className="flex flex-wrap gap-2 sm:gap-3">

          {/* Data início */}
          <div className="flex flex-col gap-1">
            <label className="text-xs text-slate-500 font-medium">Data início</label>
            <div className="relative">
              {!dataInicio && (
                <span className="absolute inset-0 flex items-center px-3 text-sm text-slate-400 pointer-events-none">dd/mm/aaaa</span>
              )}
              <input
                type="date"
                value={dataInicio}
                onChange={e => setDataInicio(e.target.value)}
                className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#ed7424] bg-white"
                style={!dataInicio ? { color: 'transparent' } : undefined}
              />
            </div>
          </div>

          {/* Data fim */}
          <div className="flex flex-col gap-1">
            <label className="text-xs text-slate-500 font-medium">Data fim</label>
            <div className="relative">
              {!dataFim && (
                <span className="absolute inset-0 flex items-center px-3 text-sm text-slate-400 pointer-events-none">dd/mm/aaaa</span>
              )}
              <input
                type="date"
                value={dataFim}
                onChange={e => setDataFim(e.target.value)}
                className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:border-[#ed7424] bg-white"
                style={!dataFim ? { color: 'transparent' } : undefined}
              />
            </div>
          </div>

          {/* Evento */}
          <div className="flex flex-col gap-1 w-full sm:w-auto">
            <label className="text-xs text-slate-500 font-medium">Evento</label>
            <div ref={eventoRef} className="relative">
              <button
                type="button"
                onClick={() => setEventoAberto(v => !v)}
                className={`flex items-center gap-2 pl-3 pr-3 py-2.5 bg-white border rounded-xl text-sm font-medium transition-all min-w-0 w-full sm:min-w-[200px] ${eventoAberto ? "border-[#ed7424] ring-1 ring-[#ed7424] text-[#ed7424]" : "border-slate-200 text-slate-700 hover:border-slate-300"
                  }`}
              >
                <span className="flex-1 text-left truncate">{eventoSelecionado?.titulo ?? "Todos os eventos"}</span>
                <ChevronDown className={`w-4 h-4 flex-shrink-0 text-slate-400 transition-transform ${eventoAberto ? "rotate-180" : ""}`} />
              </button>
              {eventoAberto && (
                <div className="absolute left-0 top-full mt-2 w-72 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                  <div className="p-1.5 max-h-64 overflow-y-auto">
                    <button
                      onClick={() => { setEventoId(""); setEventoAberto(false); }}
                      className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors text-left ${!eventoId ? "bg-[#ed7424]/10 text-[#ed7424] font-semibold" : "text-slate-700 hover:bg-slate-50"}`}
                    >
                      {!eventoId && <span className="w-1.5 h-1.5 rounded-full bg-[#ed7424] flex-shrink-0" />}
                      <span className={!eventoId ? "" : "pl-3.5"}>Todos os eventos</span>
                    </button>
                    {eventos.map((ev, idx) => (
                      <div key={ev.id}>
                        <div className="mx-3 border-t border-slate-100" />
                        <button
                          onClick={() => { setEventoId(ev.id); setEventoAberto(false); }}
                          className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors text-left ${eventoId === ev.id ? "bg-[#ed7424]/10 text-[#ed7424] font-semibold" : "text-slate-700 hover:bg-slate-50"}`}
                        >
                          {eventoId === ev.id && <span className="w-1.5 h-1.5 rounded-full bg-[#ed7424] flex-shrink-0" />}
                          <span className={eventoId === ev.id ? "" : "pl-3.5"}>{ev.titulo}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Status */}
          <div className="flex flex-col gap-1">
            <label className="text-xs text-slate-500 font-medium">Status</label>
            <div className="flex gap-1.5 flex-wrap">
              {STATUS_OPTS.map(opt => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setStatusFiltro(opt.value)}
                  className={`px-3 py-2.5 rounded-xl text-sm font-medium border transition-all ${statusFiltro === opt.value
                    ? "border-[#ed7424] bg-[#ed7424]/10 text-[#ed7424]"
                    : "border-slate-200 text-slate-600 hover:border-slate-300 bg-white"
                    }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-1">
          <button
            onClick={gerarRelatorio}
            disabled={loading}
            className="cursor-pointer inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold rounded-xl hover:brightness-90 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <BarChart3 className="w-4 h-4" />}
            {loading ? "Gerando..." : "Gerar Relatório"}
          </button>
        </div>
      </div>

      {/* Erro */}
      {erro && (
        <div className="px-4 py-3 bg-red-50 border border-red-100 text-red-700 rounded-xl text-sm">
          {erro}
        </div>
      )}

      {/* Resultado */}
      {dados && (
        <>
          {/* Cards de resumo */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Confirmadas", data: dados.resumo.confirmadas, icon: CheckCircle, cor: "text-emerald-600", bg: "bg-emerald-50", borda: "border-emerald-100" },
              { label: "Não Finalizadas", data: dados.resumo.naoFinalizadas, icon: XCircle, cor: "text-slate-500", bg: "bg-slate-50", borda: "border-slate-200" },
              { label: "Reembolsadas", data: dados.resumo.reembolsadas, icon: RefreshCw, cor: "text-blue-600", bg: "bg-blue-50", borda: "border-blue-100" },
              { label: "Total Geral", data: dados.resumo.total, icon: BarChart3, cor: "text-[#ed7424]", bg: "bg-orange-50", borda: "border-orange-100" },
            ].map(({ label, data, icon: Icon, cor, bg, borda }) => (
              <div key={label} className={`bg-white rounded-2xl border ${borda} p-4 shadow-sm`}>
                <div className={`w-9 h-9 ${bg} rounded-xl flex items-center justify-center mb-3`}>
                  <Icon className={`w-4 h-4 ${cor}`} />
                </div>
                <p className="text-xs text-slate-500 font-medium mb-1">{label}</p>
                <p className={`text-lg font-bold ${cor}`}>{formatBRL(data.valor)}</p>
                <p className="text-xs text-slate-400 mt-0.5">{data.quantidade} transaç{data.quantidade === 1 ? "ão" : "ões"}</p>
              </div>
            ))}
          </div>

          {/* Tabela */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="flex items-center justify-between gap-4 p-4 border-b border-slate-100">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Buscar por atleta, evento ou categoria..."
                  value={busca}
                  onChange={e => setBusca(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#ed7424] bg-white"
                />
              </div>
              <div className="flex items-center gap-2">
                <span className="text-sm text-slate-500">{transacoesFiltradas.length} registro{transacoesFiltradas.length !== 1 ? "s" : ""}</span>
                <button
                  onClick={baixarPdf}
                  disabled={gerandoPdf || transacoesFiltradas.length === 0}
                  className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-sm font-semibold rounded-xl hover:bg-slate-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {gerandoPdf ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
                  Baixar PDF
                </button>
              </div>
            </div>

            {transacoesFiltradas.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 text-center">
                <div className="w-14 h-14 bg-slate-100 rounded-2xl flex items-center justify-center mb-3">
                  <BarChart3 className="w-7 h-7 text-slate-400" />
                </div>
                <p className="text-slate-600 font-medium">Nenhuma transação encontrada</p>
                <p className="text-slate-400 text-sm mt-1">Tente ajustar os filtros</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100">
                      <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Data</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Evento</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Atleta</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">CPF</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Categoria</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Método</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Status</th>
                      <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Valor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {transacoesFiltradas.map(t => (
                      <tr key={t.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{formatDate(t.criadoEm)}</td>
                        <td className="px-4 py-3 text-slate-800 font-medium max-w-[160px] truncate">{t.inscricao.evento.titulo}</td>
                        <td className="px-4 py-3 text-slate-800 max-w-[150px] truncate">{t.inscricao.nomeAtleta}</td>
                        <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{formatCpf(t.inscricao.cpf)}</td>
                        <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{t.inscricao.categoria.nome}</td>
                        <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{metodoLabel(t.metodoPagamento)}</td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${statusColor(t.status)}`}>
                            {statusLabel(t.status)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold text-slate-900 whitespace-nowrap">{formatBRL(t.valor)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 bg-slate-50">
                      <td colSpan={7} className="px-4 py-3 text-sm font-semibold text-slate-600">Total ({transacoesFiltradas.length} registros)</td>
                      <td className="px-4 py-3 text-right font-bold text-[#ed7424]">
                        {formatBRL(transacoesFiltradas.reduce((acc, t) => acc + t.valor, 0))}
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
