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

      // ── Faixa topo ────────────────────────────────────────────────────────────
      doc.setFillColor(15, 23, 42); // slate-950
      doc.rect(0, 0, pageW, 22, "F");

      // Acento esquerdo verde
      doc.setFillColor(16, 185, 129); // emerald-500
      doc.rect(0, 0, 4, 22, "F");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(14);
      doc.setTextColor(255, 255, 255);
      doc.text("ContaPassos", 10, 10);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(148, 163, 184); // slate-400
      doc.text("Relatório de Receita do Desenvolvedor", 10, 17);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(`Gerado em ${now}`, pageW - 14, 10, { align: "right" });
      doc.text(`Período: ${periodoStr}`, pageW - 14, 16, { align: "right" });

      // ── Linha info filtro ─────────────────────────────────────────────────────
      doc.setFillColor(241, 245, 249); // slate-100
      doc.rect(0, 22, pageW, 9, "F");
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.setTextColor(71, 85, 105); // slate-600
      doc.text(`Evento: ${nomeEvento}   |   Taxa do desenvolvedor: ${taxa.toFixed(1)}%   |   Inscrições pagas: ${calc.totalInscricoes}`, 10, 27.5);

      // ── Cards de resumo ───────────────────────────────────────────────────────
      const cards = [
        {
          label: "Total Faturado",
          valor: fmt(calc.totalFaturado),
          sub: `${calc.totalInscricoes} inscrições`,
          cor: [30, 41, 59] as [number, number, number],    // slate-800
          acento: [99, 102, 241] as [number, number, number], // indigo
        },
        {
          label: `Sua Parte (${taxa.toFixed(1)}%)`,
          valor: fmt(calc.valorDev),
          sub: "receita do desenvolvedor",
          cor: [6, 78, 59] as [number, number, number],     // emerald dark
          acento: [16, 185, 129] as [number, number, number], // emerald-500
        },
        {
          label: "Valor Líquido",
          valor: fmt(calc.valorLiquido),
          sub: "após taxa dev",
          cor: [30, 41, 59] as [number, number, number],
          acento: [148, 163, 184] as [number, number, number], // slate-400
        },
        {
          label: "Eventos no Período",
          valor: String(calc.eventos.length),
          sub: "com pagamentos aprovados",
          cor: [30, 41, 59] as [number, number, number],
          acento: [251, 146, 60] as [number, number, number], // orange
        },
      ];

      const cardW = (pageW - 20 - 9) / 4;
      const cardY = 34;
      cards.forEach((card, i) => {
        const x = 10 + i * (cardW + 3);
        doc.setFillColor(...card.cor);
        doc.roundedRect(x, cardY, cardW, 22, 2, 2, "F");
        // acento lateral
        doc.setFillColor(...card.acento);
        doc.roundedRect(x, cardY, 3, 22, 1, 1, "F");
        // label
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.5);
        doc.setTextColor(148, 163, 184);
        doc.text(card.label, x + 7, cardY + 7);
        // valor
        doc.setFont("helvetica", "bold");
        doc.setFontSize(i === 3 ? 16 : 11);
        doc.setTextColor(255, 255, 255);
        doc.text(card.valor, x + 7, cardY + 15);
        // sub
        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.5);
        doc.setTextColor(100, 116, 139);
        doc.text(card.sub, x + 7, cardY + 20.5);
      });

      // ── Título tabela ─────────────────────────────────────────────────────────
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.setTextColor(30, 41, 59);
      doc.text("BREAKDOWN POR EVENTO", 10, 62);

      // ── Tabela ────────────────────────────────────────────────────────────────
      const rows = calc.eventos.map((ev, idx) => [
        String(idx + 1),
        ev.titulo,
        String(ev.inscricoes),
        fmt(ev.faturado),
        fmt(ev.valorDev),
        fmt(ev.valorLiquido),
      ]);

      // Linha de totais
      rows.push([
        "",
        "TOTAL",
        String(calc.totalInscricoes),
        fmt(calc.totalFaturado),
        fmt(calc.valorDev),
        fmt(calc.valorLiquido),
      ]);

      autoTable(doc, {
        startY: 64,
        head: [["#", "Evento", "Inscrições", "Faturado", `Sua Parte (${taxa.toFixed(1)}%)`, "Líquido"]],
        body: rows,
        theme: "striped",
        headStyles: {
          fillColor: [15, 23, 42],
          textColor: [16, 185, 129],
          fontStyle: "bold",
          fontSize: 8,
          lineWidth: 0,
        },
        bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        columnStyles: {
          0: { halign: "center", cellWidth: 8 },
          2: { halign: "center" },
          3: { halign: "right" },
          4: { halign: "right", fontStyle: "bold", textColor: [5, 150, 105] },
          5: { halign: "right" },
        },
        margin: { left: 10, right: 10 },
        didParseCell: (hookData) => {
          // Linha de totais — destaque
          if (hookData.row.index === rows.length - 1) {
            hookData.cell.styles.fillColor = [15, 23, 42];
            hookData.cell.styles.textColor = [255, 255, 255];
            hookData.cell.styles.fontStyle = "bold";
          }
        },
      });

      // ── Rodapé ────────────────────────────────────────────────────────────────
      const pages = doc.getNumberOfPages();
      for (let p = 1; p <= pages; p++) {
        doc.setPage(p);
        doc.setFillColor(15, 23, 42);
        doc.rect(0, pageH - 8, pageW, 8, "F");
        doc.setFillColor(16, 185, 129);
        doc.rect(0, pageH - 8, 4, 8, "F");
        doc.setFontSize(6.5);
        doc.setTextColor(100, 116, 139);
        doc.text(`Página ${p} de ${pages}`, pageW - 10, pageH - 3, { align: "right" });
        doc.text("ContaPassos — Relatório confidencial", 10, pageH - 3);
      }

      doc.save(`relatorio-dev-${new Date().toISOString().slice(0, 10)}.pdf`);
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
