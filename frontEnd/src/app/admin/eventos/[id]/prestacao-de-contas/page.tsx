"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import {
  ArrowLeft, FileDown, Loader2,
  Users, TrendingUp, Wallet, CreditCard, Package,
} from "lucide-react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface EventoInfo {
  id: string;
  titulo: string;
  dataEvento: string | null;
  cidade: string | null;
  estado: string | null;
}

interface Resumo {
  totalInscritos: number;
  totalFaturadoBruto: number;
  totalFaturadoLiquido: number;
  totalTaxaGateway: number;
}

interface ItemKit {
  nome: string;
  isOpcional: boolean;
  preco: number | null;
  quantidade: number;
  receitaTotal: number;
}

interface Inscrito {
  numero: number | null;
  nomeAtleta: string;
  cpf: string;
  categoriaNome: string;
  valorFinal: number;
  metodoPagamento: string | null;
  confirmadaEm: string | null;
  isPdv: boolean;
}

interface RelatorioData {
  evento: EventoInfo;
  geradoEm: string;
  resumo: Resumo;
  itensKit: ItemKit[];
  inscritos: Inscrito[];
}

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

const METODO_LABEL: Record<string, string> = {
  PIX: "PIX",
  CARTAO_CREDITO: "Cartão Crédito",
  CARTAO_DEBITO: "Cartão Débito",
  BOLETO: "Boleto",
};

// ─── Pie chart ────────────────────────────────────────────────────────────────

const PIE_COLORS = [
  "#ed7424", "#3b82f6", "#10b981", "#f59e0b", "#8b5cf6",
  "#ec4899", "#06b6d4", "#84cc16", "#f97316", "#6366f1",
];

function drawPieChart(canvas: HTMLCanvasElement, items: ItemKit[]) {
  const ctx = canvas.getContext("2d");
  if (!ctx || items.length === 0) return;

  // offsetWidth is 0 when canvas is not in the DOM (offscreen/PDF generation)
  const inDom = canvas.offsetWidth > 0;
  const dpr = inDom ? (window.devicePixelRatio || 1) : 1;
  const size = inDom ? canvas.offsetWidth : canvas.width;
  if (size === 0) return;

  canvas.width = size * dpr;
  canvas.height = size * dpr;
  ctx.scale(dpr, dpr);

  const total = items.reduce((sum, item) => sum + item.quantidade, 0);
  if (total === 0) return;

  const cx = size / 2;
  const cy = size / 2;
  const radius = Math.min(cx, cy) * 0.78;
  let startAngle = -Math.PI / 2;

  items.forEach((item, i) => {
    const sliceAngle = (item.quantidade / total) * 2 * Math.PI;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, radius, startAngle, startAngle + sliceAngle);
    ctx.closePath();
    ctx.fillStyle = PIE_COLORS[i % PIE_COLORS.length];
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2.5;
    ctx.stroke();
    startAngle += sliceAngle;
  });

  // Donut hole
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.48, 0, 2 * Math.PI);
  ctx.fillStyle = "#fff";
  ctx.fill();

  // Center total text
  ctx.fillStyle = "#0f172a";
  ctx.font = `bold ${Math.round(size * 0.1)}px system-ui`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(total.toString(), cx, cy - size * 0.025);
  ctx.fillStyle = "#94a3b8";
  ctx.font = `${Math.round(size * 0.06)}px system-ui`;
  ctx.fillText("itens", cx, cy + size * 0.055);
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function PrestacaoDeContasPage() {
  const params = useParams<{ id: string }>();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const canvasDrawnRef = useRef(false);

  const [dados, setDados] = useState<RelatorioData | null>(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [gerandoPdf, setGerandoPdf] = useState(false);

  useEffect(() => {
    apiFetch(`/eventos/${params.id}/prestacao-de-contas`)
      .then(async (res) => {
        if (!res.ok) throw new Error("Não encontrado");
        return res.json();
      })
      .then((data: RelatorioData) => setDados(data))
      .catch(() => setErro("Não foi possível carregar o relatório."))
      .finally(() => setLoading(false));
  }, [params.id]);

  useEffect(() => {
    if (dados && canvasRef.current && !canvasDrawnRef.current) {
      canvasDrawnRef.current = true;
      // rAF ensures layout is done so offsetWidth is non-zero
      requestAnimationFrame(() => {
        if (canvasRef.current) drawPieChart(canvasRef.current, dados.itensKit);
      });
    }
  }, [dados]);

  async function gerarPdf() {
    if (!dados) return;
    setGerandoPdf(true);
    try {
      const { default: jsPDF } = await import("jspdf");
      const { default: autoTable } = await import("jspdf-autotable");

      const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      const pageW = doc.internal.pageSize.getWidth();
      const marginLeft = 14;
      const contentWidth = pageW - marginLeft * 2;
      const now = new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

      const BRAND: [number, number, number] = [237, 116, 36];
      const DARK: [number, number, number] = [15, 23, 42];
      const MUTED: [number, number, number] = [100, 116, 139];
      const BORDER: [number, number, number] = [226, 232, 240];

      // ── Cabeçalho ──────────────────────────────────────────────────────────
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
      doc.text("Relatório de Prestação de Contas", marginLeft, 27);

      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(...MUTED);
      doc.text(dados.evento.titulo, marginLeft, 33);

      const locParts: string[] = [];
      if (dados.evento.dataEvento) locParts.push(formatDate(dados.evento.dataEvento));
      const loc = [dados.evento.cidade, dados.evento.estado].filter(Boolean).join(", ");
      if (loc) locParts.push(loc);
      if (locParts.length > 0) doc.text(locParts.join(" · "), marginLeft, 38);

      doc.setDrawColor(...BORDER);
      doc.setLineWidth(0.3);
      doc.line(marginLeft, 42, pageW - marginLeft, 42);

      // ── KPI Cards ──────────────────────────────────────────────────────────
      const kpis = [
        {
          label: "INSCRIÇÕES CONFIRMADAS",
          valor: dados.resumo.totalInscritos.toLocaleString("pt-BR"),
          sub: "atletas confirmados",
        },
        {
          label: "FATURADO BRUTO",
          valor: formatBRL(dados.resumo.totalFaturadoBruto),
          sub: "total arrecadado",
        },
        {
          label: "FATURADO LÍQUIDO",
          valor: formatBRL(dados.resumo.totalFaturadoLiquido),
          sub: "após taxas gateway",
        },
        {
          label: "TAXA DE GATEWAY",
          valor: formatBRL(dados.resumo.totalTaxaGateway),
          sub: "retenção do gateway",
        },
      ];

      const kpiW = (contentWidth - 9) / 4;
      let kX = marginLeft;
      const kpiY = 48;
      const kpiH = 22;

      kpis.forEach((kpi) => {
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(...BORDER);
        doc.setLineWidth(0.3);
        doc.roundedRect(kX, kpiY, kpiW, kpiH, 1.5, 1.5, "FD");
        doc.setFillColor(...BRAND);
        doc.roundedRect(kX, kpiY, kpiW, 1.5, 1.5, 1.5, "F");
        doc.rect(kX, kpiY + 0.8, kpiW, 0.7, "F");

        doc.setFont("helvetica", "bold");
        doc.setFontSize(6.5);
        doc.setTextColor(...MUTED);
        doc.text(kpi.label, kX + 4, kpiY + 6.5);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(13);
        doc.setTextColor(...DARK);
        doc.text(kpi.valor, kX + 4, kpiY + 14);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(6.5);
        doc.setTextColor(...MUTED);
        doc.text(kpi.sub, kX + 4, kpiY + 19);

        kX += kpiW + 3;
      });

      let nextY = kpiY + kpiH + 10;

      // ── Itens do Kit ───────────────────────────────────────────────────────
      if (dados.itensKit.length > 0) {
        doc.setFont("helvetica", "bold");
        doc.setFontSize(11);
        doc.setTextColor(...DARK);
        doc.text("Itens do Kit", marginLeft, nextY);

        const kitRows = dados.itensKit.map((item) => [
          item.nome,
          item.isOpcional ? "Opcional" : "Incluso",
          item.quantidade.toString(),
          item.preco ? formatBRL(item.receitaTotal) : "—",
        ]);

        autoTable(doc, {
          startY: nextY + 4,
          head: [["Item", "Tipo", "Qtd.", "Receita"]],
          body: kitRows,
          theme: "plain",
          headStyles: {
            fillColor: 255,
            textColor: MUTED,
            fontStyle: "bold",
            fontSize: 7.5,
            lineWidth: { bottom: 0.5 },
            lineColor: BORDER,
          },
          bodyStyles: {
            fontSize: 8,
            textColor: [51, 65, 85],
            cellPadding: { top: 3, bottom: 3, left: 3, right: 3 },
          },
          columnStyles: {
            1: { halign: "center" },
            2: { halign: "center", fontStyle: "bold" },
            3: { halign: "right", fontStyle: "bold" },
          },
          alternateRowStyles: { fillColor: [248, 250, 252] },
          margin: { left: marginLeft, right: marginLeft },
          tableWidth: contentWidth * 0.48,
        });

        // Gráfico de pizza — coluna direita
        const rightColStart = marginLeft + contentWidth * 0.52;
        const rightColW = contentWidth * 0.48;
        const chartSize = 52; // mm

        // Título da coluna direita (alinhado ao título "Itens do Kit")
        doc.setFont("helvetica", "bold");
        doc.setFontSize(11);
        doc.setTextColor(...DARK);
        doc.text("Distribuição por Item", rightColStart, nextY);

        const chartStartY = nextY + 4;

        if (canvasRef.current) {
          const offscreen = document.createElement("canvas");
          offscreen.width = 300;
          offscreen.height = 300;
          drawPieChart(offscreen, dados.itensKit);
          const imgData = offscreen.toDataURL("image/png");
          // Centralizar horizontalmente na coluna direita
          const chartX = rightColStart + (rightColW - chartSize) / 2;
          doc.addImage(imgData, "PNG", chartX, chartStartY, chartSize, chartSize);
        }

        // Legenda abaixo do gráfico
        const legendItemH = 5.5;
        let legendY = chartStartY + chartSize + 5;
        dados.itensKit.forEach((item, i) => {
          const hex = PIE_COLORS[i % PIE_COLORS.length];
          const r = parseInt(hex.slice(1, 3), 16);
          const g = parseInt(hex.slice(3, 5), 16);
          const b = parseInt(hex.slice(5, 7), 16);

          doc.setFillColor(r, g, b);
          doc.roundedRect(rightColStart, legendY - 2.8, 3.5, 3.5, 0.5, 0.5, "F");

          doc.setFont("helvetica", "normal");
          doc.setFontSize(7.5);
          doc.setTextColor(...MUTED);
          doc.text(item.nome, rightColStart + 5.5, legendY);

          doc.setFont("helvetica", "bold");
          doc.setTextColor(...DARK);
          doc.text(item.quantidade.toString(), rightColStart + rightColW, legendY, { align: "right" });

          legendY += legendItemH;
        });

        const lastTable = (doc as any).lastAutoTable;
        const tableBottom = lastTable?.finalY ?? nextY + 30;
        const chartBottom = legendY + 4; // fim da legenda
        nextY = Math.max(tableBottom, chartBottom) + 10;
      }

      // ── Lista de inscritos ─────────────────────────────────────────────────
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(...DARK);
      doc.text("Lista Completa de Inscritos", marginLeft, nextY);

      const inscRows = dados.inscritos.map((i) => [
        i.numero?.toString() ?? "—",
        i.isPdv ? `${i.nomeAtleta} [PDV]` : i.nomeAtleta,
        i.cpf,
        i.categoriaNome,
        formatBRL(i.valorFinal),
        i.metodoPagamento
          ? (METODO_LABEL[i.metodoPagamento] ?? i.metodoPagamento)
          : "—",
        i.confirmadaEm ? formatDate(i.confirmadaEm) : "—",
      ]);

      autoTable(doc, {
        startY: nextY + 4,
        head: [["#", "Nome do Atleta", "CPF", "Categoria", "Valor Pago", "Método", "Confirmado em"]],
        body: inscRows,
        theme: "plain",
        headStyles: {
          fillColor: 255,
          textColor: MUTED,
          fontStyle: "bold",
          fontSize: 7.5,
          lineWidth: { bottom: 0.5 },
          lineColor: BORDER,
        },
        bodyStyles: {
          fontSize: 7.5,
          textColor: [51, 65, 85],
          cellPadding: { top: 3, bottom: 3, left: 3, right: 3 },
        },
        columnStyles: {
          0: { halign: "center", cellWidth: 12 },
          2: { halign: "center" },
          4: { halign: "right", fontStyle: "bold" },
          5: { halign: "center" },
          6: { halign: "center" },
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        margin: { left: marginLeft, right: marginLeft },
        foot: [
          [
            "",
            `Total: ${dados.inscritos.length} inscrito${dados.inscritos.length !== 1 ? "s" : ""}`,
            "",
            "",
            formatBRL(dados.resumo.totalFaturadoBruto),
            "",
            "",
          ],
        ],
        footStyles: {
          fillColor: 255,
          textColor: BRAND,
          fontStyle: "bold",
          fontSize: 8,
          lineWidth: { top: 0.5 },
          lineColor: BRAND,
        },
      });

      // ── Rodapé em todas as páginas ─────────────────────────────────────────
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
        doc.text(
          `ContaPassos — ${dados.evento.titulo} — Documento confidencial`,
          marginLeft,
          yPos + 1,
        );
        doc.text(`Página ${p} de ${pages}`, pageW - marginLeft, yPos + 1, {
          align: "right",
        });
      }

      const slug = dados.evento.titulo
        .toLowerCase()
        .replace(/\s+/g, "-")
        .replace(/[^\w-]/g, "")
        .slice(0, 40);
      doc.save(`prestacao-de-contas-${slug}-${new Date().toISOString().slice(0, 10)}.pdf`);
    } finally {
      setGerandoPdf(false);
    }
  }

  // ── Loading / Error ──────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <Loader2 className="w-8 h-8 animate-spin text-[#ed7424]" />
      </div>
    );
  }

  if (erro || !dados) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] gap-3">
        <p className="text-slate-500">{erro ?? "Erro ao carregar"}</p>
        <Link href="/admin/financeiro" className="text-sm text-[#ed7424] hover:underline">
          Voltar para Relatórios
        </Link>
      </div>
    );
  }

  const { evento, resumo, itensKit, inscritos, geradoEm } = dados;

  const locParts: string[] = [];
  if (evento.dataEvento) locParts.push(formatDate(evento.dataEvento));
  const loc = [evento.cidade, evento.estado].filter(Boolean).join(", ");
  if (loc) locParts.push(loc);

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">

      {/* ── Header ── */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href={`/admin/eventos/${evento.id}`}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors flex-shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-0.5 flex-wrap">
              <Link href="/admin/financeiro" className="hover:text-slate-600 transition-colors">
                Relatórios
              </Link>
              <span>/</span>
              <Link
                href={`/admin/eventos/${evento.id}`}
                className="hover:text-slate-600 transition-colors truncate max-w-[180px]"
              >
                {evento.titulo}
              </Link>
              <span>/</span>
              <span className="text-slate-600">Prestação de Contas</span>
            </div>
            <h2 className="text-2xl font-bold text-slate-900 truncate">{evento.titulo}</h2>
            <div className="flex items-center flex-wrap gap-x-3 gap-y-0.5 mt-1 text-sm text-slate-500">
              {locParts.length > 0 && <span>{locParts.join(" · ")}</span>}
              <span className="text-slate-300 hidden sm:inline">·</span>
              <span className="text-xs text-slate-400">Gerado em {formatDateTime(geradoEm)}</span>
            </div>
          </div>
        </div>

        <button
          onClick={gerarPdf}
          disabled={gerandoPdf}
          className="flex-shrink-0 inline-flex items-center gap-2 px-4 py-2.5 bg-slate-900 text-white text-sm font-semibold rounded-xl hover:bg-slate-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {gerandoPdf ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <FileDown className="w-4 h-4" />
          )}
          Gerar PDF
        </button>
      </div>

      {/* ── KPI Cards ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {(
          [
            {
              icon: Users,
              label: "Inscrições Confirmadas",
              valor: resumo.totalInscritos.toLocaleString("pt-BR"),
              sub: "atletas confirmados",
              iconColor: "text-blue-600",
              iconBg: "bg-blue-50",
            },
            {
              icon: TrendingUp,
              label: "Faturado Bruto",
              valor: formatBRL(resumo.totalFaturadoBruto),
              sub: "total arrecadado",
              iconColor: "text-emerald-600",
              iconBg: "bg-emerald-50",
            },
            {
              icon: Wallet,
              label: "Faturado Líquido",
              valor: formatBRL(resumo.totalFaturadoLiquido),
              sub: "após taxas",
              iconColor: "text-orange-600",
              iconBg: "bg-orange-50",
            },
            {
              icon: CreditCard,
              label: "Taxa de Gateway",
              valor: formatBRL(resumo.totalTaxaGateway),
              sub: "retenção do gateway",
              iconColor: "text-amber-600",
              iconBg: "bg-amber-50",
            },
          ] as const
        ).map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="flex items-start justify-between mb-3">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide leading-tight">
                  {card.label}
                </p>
                <div
                  className={`w-8 h-8 rounded-lg ${card.iconBg} flex items-center justify-center flex-shrink-0 ml-2`}
                >
                  <Icon className={`w-4 h-4 ${card.iconColor}`} />
                </div>
              </div>
              <p className="text-2xl font-bold text-slate-900">{card.valor}</p>
              <p className="text-xs text-slate-400 mt-1">{card.sub}</p>
            </div>
          );
        })}
      </div>

      {/* ── Itens do Kit + Pie Chart ── */}
      {itensKit.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

          {/* Tabela */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-slate-400" />
                <h3 className="text-sm font-semibold text-slate-700">Itens do Kit</h3>
              </div>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100">
                  <th className="text-left text-xs font-semibold text-slate-500 px-5 py-3">Item</th>
                  <th className="text-center text-xs font-semibold text-slate-500 px-3 py-3">Tipo</th>
                  <th className="text-center text-xs font-semibold text-slate-500 px-3 py-3">Qtd</th>
                  <th className="text-right text-xs font-semibold text-slate-500 px-5 py-3">Receita</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {/* Obrigatórios */}
                {itensKit.some((i) => !i.isOpcional) && (
                  <tr>
                    <td colSpan={4} className="px-5 py-2 bg-slate-50/80">
                      <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                        Obrigatórios
                      </span>
                    </td>
                  </tr>
                )}
                {itensKit
                  .filter((i) => !i.isOpcional)
                  .map((item, idx) => {
                    const colorIndex = itensKit.indexOf(item);
                    return (
                      <tr key={`ob-${idx}`} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-5 py-3 font-medium text-slate-800">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2 h-2 rounded-full flex-shrink-0"
                              style={{ backgroundColor: PIE_COLORS[colorIndex % PIE_COLORS.length] }}
                            />
                            {item.nome}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-center">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600">
                            Incluso
                          </span>
                        </td>
                        <td className="px-3 py-3 text-center font-bold text-slate-900">
                          {item.quantidade}
                        </td>
                        <td className="px-5 py-3 text-right text-slate-400">—</td>
                      </tr>
                    );
                  })}

                {/* Opcionais */}
                {itensKit.some((i) => i.isOpcional) && (
                  <tr>
                    <td colSpan={4} className="px-5 py-2 bg-slate-50/80">
                      <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                        Opcionais
                      </span>
                    </td>
                  </tr>
                )}
                {itensKit
                  .filter((i) => i.isOpcional)
                  .map((item, idx) => {
                    const colorIndex = itensKit.indexOf(item);
                    return (
                      <tr key={`op-${idx}`} className="hover:bg-slate-50/50 transition-colors">
                        <td className="px-5 py-3 font-medium text-slate-800">
                          <div className="flex items-center gap-2">
                            <span
                              className="w-2 h-2 rounded-full flex-shrink-0"
                              style={{ backgroundColor: PIE_COLORS[colorIndex % PIE_COLORS.length] }}
                            />
                            {item.nome}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-center">
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-orange-50 text-orange-600">
                            Opcional
                          </span>
                        </td>
                        <td className="px-3 py-3 text-center font-bold text-slate-900">
                          {item.quantidade}
                        </td>
                        <td className="px-5 py-3 text-right font-semibold text-slate-800">
                          {item.preco ? formatBRL(item.receitaTotal) : "—"}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
              {itensKit.some((i) => i.isOpcional && i.receitaTotal > 0) && (
                <tfoot>
                  <tr className="border-t-2 border-slate-200 bg-slate-50">
                    <td colSpan={3} className="px-5 py-3 text-right text-sm font-semibold text-slate-600">
                      Total itens pagos:
                    </td>
                    <td className="px-5 py-3 text-right font-bold text-[#ed7424]">
                      {formatBRL(itensKit.reduce((sum, i) => sum + i.receitaTotal, 0))}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>

          {/* Pie Chart */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col">
            <h3 className="text-sm font-semibold text-slate-700 mb-4">Distribuição por Item</h3>
            <div className="flex-1 flex items-center justify-center">
              <canvas
                ref={canvasRef}
                className="w-full max-w-[260px] aspect-square"
              />
            </div>
            <div className="mt-4 grid grid-cols-1 gap-1.5 max-h-48 overflow-y-auto">
              {itensKit.map((item, idx) => (
                <div key={idx} className="flex items-center gap-2 text-sm">
                  <span
                    className="w-3 h-3 rounded-sm flex-shrink-0"
                    style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                  />
                  <span className="text-slate-600 flex-1 truncate">{item.nome}</span>
                  <span className="font-semibold text-slate-900 tabular-nums">{item.quantidade}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Lista de Inscritos ── */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-slate-400" />
            <h3 className="text-sm font-semibold text-slate-700">
              Lista de Inscritos
            </h3>
            <span className="text-xs text-slate-400">
              {inscritos.length} confirmado{inscritos.length !== 1 ? "s" : ""}
            </span>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100">
                <th className="text-center text-xs font-semibold text-slate-500 px-4 py-3 w-12">#</th>
                <th className="text-left text-xs font-semibold text-slate-500 px-4 py-3">Nome</th>
                <th className="text-center text-xs font-semibold text-slate-500 px-4 py-3">CPF</th>
                <th className="text-left text-xs font-semibold text-slate-500 px-4 py-3">Categoria</th>
                <th className="text-right text-xs font-semibold text-slate-500 px-4 py-3">Valor Pago</th>
                <th className="text-center text-xs font-semibold text-slate-500 px-4 py-3">Método</th>
                <th className="text-center text-xs font-semibold text-slate-500 px-4 py-3">Confirmado em</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {inscritos.map((inscrito, idx) => (
                <tr key={idx} className="hover:bg-slate-50/50 transition-colors">
                  <td className="px-4 py-3 text-center text-slate-400 tabular-nums text-xs">
                    {inscrito.numero ?? "—"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-slate-800">{inscrito.nomeAtleta}</span>
                      {inscrito.isPdv && (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-500">
                          PDV
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-center text-slate-500 tabular-nums text-xs">
                    {inscrito.cpf}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{inscrito.categoriaNome}</td>
                  <td className="px-4 py-3 text-right font-semibold text-slate-900 tabular-nums">
                    {formatBRL(inscrito.valorFinal)}
                  </td>
                  <td className="px-4 py-3 text-center">
                    {inscrito.metodoPagamento ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600">
                        {METODO_LABEL[inscrito.metodoPagamento] ?? inscrito.metodoPagamento}
                      </span>
                    ) : (
                      <span className="text-slate-300">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-center text-slate-500 tabular-nums text-xs">
                    {inscrito.confirmadaEm ? formatDate(inscrito.confirmadaEm) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-slate-50">
                <td colSpan={4} className="px-4 py-3 text-right text-sm font-semibold text-slate-600">
                  {inscritos.length} inscrito{inscritos.length !== 1 ? "s" : ""}
                </td>
                <td className="px-4 py-3 text-right font-bold text-[#ed7424] tabular-nums">
                  {formatBRL(resumo.totalFaturadoBruto)}
                </td>
                <td colSpan={2} />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

    </div>
  );
}
