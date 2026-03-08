"use client";
import { useEffect, useState, useMemo } from "react";
import { apiFetch } from "@/lib/api";

type FinanceiroData = {
  periodo: { inicio: string; fim: string };
  percentualDev: number;
  resumo: { totalFaturado: number; totalInscricoes: number; valorDev: number; valorLiquido: number };
  eventos: Array<{ id: string; titulo: string; faturado: number; inscricoes: number; valorDev: number; valorLiquido: number }>;
  todosEventos: Array<{ id: string; titulo: string }>;
};

function fmt(centavos: number) {
  return (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function defaultInicio() {
  const d = new Date();
  d.setDate(d.getDate() - 30);
  return d.toISOString().slice(0, 10);
}

function defaultFim() {
  return new Date().toISOString().slice(0, 10);
}

export default function DevRelatorioPage() {
  const [data, setData] = useState<FinanceiroData | null>(null);
  const [loading, setLoading] = useState(true);
  const [inicio, setInicio] = useState(defaultInicio());
  const [fim, setFim] = useState(defaultFim());
  const [eventoId, setEventoId] = useState("");
  const [taxaInput, setTaxaInput] = useState("4");
  const [gerandoPdf, setGerandoPdf] = useState(false);

  const taxa = useMemo(() => {
    const v = parseFloat(taxaInput.replace(",", "."));
    return isNaN(v) || v < 0 ? 0 : v > 100 ? 100 : v;
  }, [taxaInput]);

  // Recalcula valores com a taxa editável
  const calc = useMemo(() => {
    if (!data) return null;
    const fator = taxa / 100;
    const totalFaturado = data.resumo.totalFaturado;
    const valorDev = totalFaturado * fator;
    const valorLiquido = totalFaturado - valorDev;
    const eventos = data.eventos.map((ev) => ({
      ...ev,
      valorDev: ev.faturado * fator,
      valorLiquido: ev.faturado * (1 - fator),
    }));
    return { totalFaturado, valorDev, valorLiquido, totalInscricoes: data.resumo.totalInscricoes, eventos };
  }, [data, taxa]);

  const load = (i = inicio, f = fim, ev = eventoId) => {
    setLoading(true);
    const params = new URLSearchParams({ inicio: i, fim: f });
    if (ev) params.set("eventoId", ev);
    apiFetch(`/dev/financeiro?${params}`)
      .then((r: any) => r.json())
      .then((d: FinanceiroData) => {
        setData(d);
        setTaxaInput(String((d.percentualDev * 100).toFixed(0)));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  // ─── Gerar PDF ───────────────────────────────────────────────────────────────
  async function baixarPdf() {
    if (!data || !calc) return;
    setGerandoPdf(true);
    try {
      const { default: jsPDF } = await import("jspdf");
      const { default: autoTable } = await import("jspdf-autotable");

      const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      const now = new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
      const periodoStr = `${new Date(data.periodo.inicio).toLocaleDateString("pt-BR")} a ${new Date(data.periodo.fim).toLocaleDateString("pt-BR")}`;
      const nomeEvento = eventoId ? (data.todosEventos.find((e) => e.id === eventoId)?.titulo ?? "—") : "Todos os eventos";

      // ─── DEFINIÇÕES E CORES (UI Premium) ────────────────────────────────────
      const BRAND_COLOR: [number, number, number] = [237, 116, 36];      // #ed7424
      const TEXT_DARK: [number, number, number] = [15, 23, 42];          // slate-900
      const TEXT_MUTED: [number, number, number] = [100, 116, 139];      // slate-500
      const BORDER_COLOR: [number, number, number] = [226, 232, 240];    // slate-200
      const SUCCESS_COLOR: [number, number, number] = [16, 185, 129];    // emerald-500

      const marginLeft = 14;
      const contentWidth = pageW - (marginLeft * 2);

      // ─── CABEÇALHO CLEAN & MINIMALISTA ───────────────────────────────────────
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9);
      doc.setTextColor(...BRAND_COLOR);
      doc.text("CONTA PASSOS", marginLeft, 18);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(...TEXT_MUTED);
      doc.text(`Gerado em: ${now}`, pageW - marginLeft, 18, { align: "right" });

      doc.setFont("helvetica", "bold");
      doc.setFontSize(18);
      doc.setTextColor(...TEXT_DARK);
      doc.text("Relatório de Receita do Desenvolvedor", marginLeft, 26);

      doc.setDrawColor(...BORDER_COLOR);
      doc.setLineWidth(0.3);
      doc.line(marginLeft, 32, pageW - marginLeft, 32);

      // ─── META-DADOS DO FILTRO ──────────────────────────────────────────────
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

      // Bloco 3: Taxa Dev e Inscrições
      doc.setFont("helvetica", "bold");
      doc.setTextColor(...TEXT_DARK);
      doc.text("Taxa Dev:", marginLeft + 155, 40);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(...TEXT_MUTED);
      doc.text(`${taxa.toFixed(1)}%`, marginLeft + 172, 40);

      doc.setFont("helvetica", "bold");
      doc.setTextColor(...TEXT_DARK);
      doc.text("Inscrições Pagas:", marginLeft + 200, 40);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(...TEXT_MUTED);
      doc.text(String(calc.totalInscricoes), marginLeft + 228, 40);

      // ─── CARDS DE KPI (Estilo Dashboard SaaS) ──────────────────────────────
      const kpis = [
        { label: "TOTAL FATURADO", valor: fmt(calc.totalFaturado), acento: [...BRAND_COLOR] as [number, number, number] },
        { label: `SUA PARTE (${taxa.toFixed(1)}%)`, valor: fmt(calc.valorDev), acento: [...SUCCESS_COLOR] as [number, number, number] },
        { label: "VALOR LÍQUIDO", valor: fmt(calc.valorLiquido), acento: [148, 163, 184] as [number, number, number] },
        { label: "EVENTOS COM VENDAS", valor: String(calc.eventos.length), acento: [251, 146, 60] as [number, number, number] },
      ];

      const kpiWidth = (contentWidth - (3 * 4)) / 4;
      let currentX = marginLeft;
      const kpiY = 48;
      const kpiHeight = 18;

      kpis.forEach((kpi) => {
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(...BORDER_COLOR);
        doc.setLineWidth(0.3);
        doc.roundedRect(currentX, kpiY, kpiWidth, kpiHeight, 1.5, 1.5, "FD");

        doc.setFillColor(...kpi.acento);
        doc.roundedRect(currentX, kpiY, kpiWidth, 1.5, 1.5, 1.5, "F");
        doc.rect(currentX, kpiY + 0.8, kpiWidth, 0.7, "F");

        doc.setFont("helvetica", "bold");
        doc.setFontSize(6.5);
        doc.setTextColor(...TEXT_MUTED);
        doc.text(kpi.label, currentX + 4, kpiY + 6.5);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(14);
        doc.setTextColor(...TEXT_DARK);
        doc.text(kpi.valor, currentX + 4, kpiY + 14);

        currentX += kpiWidth + 4;
      });

      let nextY = kpiY + kpiHeight + 12;

      // ─── TABELA DE BREAKDOWN ───────────────────────────────────────────────
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(...TEXT_DARK);
      doc.text("Detalhamento de Receita por Evento", marginLeft, nextY);

      const rows = calc.eventos.map((ev, idx) => [
        String(idx + 1),
        ev.titulo.substring(0, 45),
        String(ev.inscricoes),
        fmt(ev.faturado),
        fmt(ev.valorDev),
        fmt(ev.valorLiquido),
      ]);

      const footRow = [
        "", "TOTAL GERAL", String(calc.totalInscricoes), fmt(calc.totalFaturado), fmt(calc.valorDev), fmt(calc.valorLiquido)
      ];

      autoTable(doc, {
        startY: nextY + 4,
        head: [["#", "Nome do Evento", "Inscrições", "Faturamento Bruto", `Sua Parte (${taxa.toFixed(1)}%)`, "Líquido Evento"]],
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
          0: { halign: "center", cellWidth: 8 },
          2: { halign: "center", fontStyle: "bold" },
          3: { halign: "right" },
          4: { halign: "right", fontStyle: "bold", textColor: SUCCESS_COLOR },
          5: { halign: "right" }
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        margin: { left: marginLeft, right: marginLeft },
        foot: [footRow],
        footStyles: {
          fillColor: 255,
          textColor: BRAND_COLOR,
          fontStyle: "bold",
          fontSize: 8.5,
          lineWidth: { top: 0.5 },
          lineColor: BRAND_COLOR
        },
        willDrawCell: (hookData: any) => {
          if (hookData.section === 'foot') {
            if (hookData.column.index === 0 || hookData.column.index === 1 || hookData.column.index === 2) {
              hookData.cell.styles.halign = hookData.column.index === 2 ? 'center' : 'left';
            } else {
              hookData.cell.styles.halign = 'right';
              if (hookData.column.index === 4) {
                hookData.cell.styles.textColor = SUCCESS_COLOR;
              }
            }
          }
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
        doc.text("ContaPassos — Documento gerado eletronicamente e de uso exclusivo administrativo.", marginLeft, yPos + 1);
        doc.text(`Página ${p} de ${pages}`, pageW - marginLeft, yPos + 1, { align: "right" });
      }

      doc.save(`Relatorio_Receita_DEV_${new Date().toISOString().slice(0, 10)}.pdf`);
    } finally {
      setGerandoPdf(false);
    }
  }

  return (
    <div className="p-8 space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-100">Relatório</h1>
          {data && (
            <p className="text-xs text-slate-500 mt-0.5">
              {new Date(data.periodo.inicio).toLocaleDateString("pt-BR")} →{" "}
              {new Date(data.periodo.fim).toLocaleDateString("pt-BR")}
            </p>
          )}
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => load()}
            className="text-xs text-slate-500 hover:text-slate-300 transition-colors"
          >
            ↻ Refresh
          </button>
          <button
            onClick={baixarPdf}
            disabled={!data || gerandoPdf}
            className="flex items-center gap-2 px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:cursor-not-allowed text-white text-sm rounded transition-colors"
          >
            {gerandoPdf ? (
              <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin inline-block" />
            ) : (
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
              </svg>
            )}
            {gerandoPdf ? "Gerando…" : "Baixar PDF"}
          </button>
        </div>
      </div>

      {/* Filtros + Taxa */}
      <div className="bg-slate-900 border border-slate-800 rounded-lg p-4 flex flex-wrap gap-4 items-end">
        <div className="flex flex-col gap-1">
          <label className="text-xs text-slate-500 uppercase tracking-wider">De</label>
          <input
            type="date"
            value={inicio}
            onChange={(e) => setInicio(e.target.value)}
            className="bg-slate-800 border border-slate-700 text-slate-200 text-sm rounded px-3 py-1.5 focus:outline-none focus:border-emerald-500"
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-slate-500 uppercase tracking-wider">Até</label>
          <input
            type="date"
            value={fim}
            onChange={(e) => setFim(e.target.value)}
            className="bg-slate-800 border border-slate-700 text-slate-200 text-sm rounded px-3 py-1.5 focus:outline-none focus:border-emerald-500"
          />
        </div>
        <div className="flex flex-col gap-1 min-w-[200px]">
          <label className="text-xs text-slate-500 uppercase tracking-wider">Evento</label>
          <select
            value={eventoId}
            onChange={(e) => setEventoId(e.target.value)}
            className="bg-slate-800 border border-slate-700 text-slate-200 text-sm rounded px-3 py-1.5 focus:outline-none focus:border-emerald-500"
          >
            <option value="">Todos os eventos</option>
            {data?.todosEventos.map((ev) => (
              <option key={ev.id} value={ev.id}>{ev.titulo}</option>
            ))}
          </select>
        </div>

        {/* Taxa editável */}
        <div className="flex flex-col gap-1">
          <label className="text-xs text-emerald-400/80 uppercase tracking-wider">Taxa Dev (%)</label>
          <div className="flex items-center gap-1">
            <input
              type="number"
              min="0"
              max="100"
              step="0.5"
              value={taxaInput}
              onChange={(e) => setTaxaInput(e.target.value)}
              className="w-20 bg-slate-800 border border-emerald-500/40 text-emerald-400 text-sm font-mono rounded px-3 py-1.5 focus:outline-none focus:border-emerald-500"
            />
            <span className="text-slate-500 text-sm">%</span>
          </div>
        </div>

        <button
          onClick={() => load(inicio, fim, eventoId)}
          className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-sm rounded transition-colors"
        >
          Filtrar
        </button>
      </div>

      {loading && (
        <div className="flex items-center justify-center h-48">
          <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {!loading && calc && (
        <>
          {/* Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-lg p-4">
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Total Faturado</p>
              <p className="text-2xl font-bold font-mono text-slate-100">{fmt(calc.totalFaturado)}</p>
            </div>
            <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-4">
              <p className="text-xs text-emerald-400/70 uppercase tracking-wider mb-1">
                Sua Parte ({taxa.toFixed(1)}%)
              </p>
              <p className="text-2xl font-bold font-mono text-emerald-400">{fmt(calc.valorDev)}</p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-lg p-4">
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Valor Líquido</p>
              <p className="text-2xl font-bold font-mono text-slate-300">{fmt(calc.valorLiquido)}</p>
            </div>
            <div className="bg-slate-900 border border-slate-800 rounded-lg p-4">
              <p className="text-xs text-slate-500 uppercase tracking-wider mb-1">Inscrições Pagas</p>
              <p className="text-2xl font-bold font-mono text-slate-100">{calc.totalInscricoes}</p>
            </div>
          </div>

          {/* Tabela breakdown */}
          <div>
            <h2 className="text-xs text-slate-500 uppercase tracking-wider mb-3">Breakdown por Evento</h2>
            {calc.eventos.length === 0 ? (
              <div className="bg-slate-900 border border-slate-800 rounded-lg p-8 text-center text-slate-600 text-sm">
                Nenhum pagamento aprovado no período.
              </div>
            ) : (
              <div className="bg-slate-900 border border-slate-800 rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-500 text-xs uppercase tracking-wider">
                      <th className="text-left px-4 py-3">Evento</th>
                      <th className="text-right px-4 py-3">Inscrições</th>
                      <th className="text-right px-4 py-3">Faturado</th>
                      <th className="text-right px-4 py-3 text-emerald-400/70">
                        Sua Parte ({taxa.toFixed(1)}%)
                      </th>
                      <th className="text-right px-4 py-3">Líquido</th>
                    </tr>
                  </thead>
                  <tbody>
                    {calc.eventos.map((ev) => (
                      <tr key={ev.id} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                        <td className="px-4 py-3 text-slate-200 text-xs max-w-[240px] truncate">{ev.titulo}</td>
                        <td className="px-4 py-3 text-right font-mono text-slate-400 text-xs">{ev.inscricoes}</td>
                        <td className="px-4 py-3 text-right font-mono text-slate-200 text-xs">{fmt(ev.faturado)}</td>
                        <td className="px-4 py-3 text-right font-mono text-emerald-400 text-xs font-bold">{fmt(ev.valorDev)}</td>
                        <td className="px-4 py-3 text-right font-mono text-slate-400 text-xs">{fmt(ev.valorLiquido)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-slate-700 bg-slate-800/50 text-xs font-bold">
                      <td className="px-4 py-3 text-slate-400 uppercase tracking-wider">Total</td>
                      <td className="px-4 py-3 text-right font-mono text-slate-300">{calc.totalInscricoes}</td>
                      <td className="px-4 py-3 text-right font-mono text-slate-100">{fmt(calc.totalFaturado)}</td>
                      <td className="px-4 py-3 text-right font-mono text-emerald-400">{fmt(calc.valorDev)}</td>
                      <td className="px-4 py-3 text-right font-mono text-slate-300">{fmt(calc.valorLiquido)}</td>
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
