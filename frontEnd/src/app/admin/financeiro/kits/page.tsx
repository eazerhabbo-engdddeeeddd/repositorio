"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { ArrowLeft, ChevronDown, Loader2, FileDown, Package, List } from "lucide-react";

// ─── Tipos ───────────────────────────────────────────────────────────────────

interface Evento { id: string; titulo: string; }
interface KitOpcao { id: string; nome: string; }

interface TamanhoBreakdown {
  tamanho: string;
  vendidos: number;
  pendentes: number;
}

interface ItemKit {
  id: string;
  nome: string;
  isOpcional: boolean;
  pago: boolean;
  preco: number;
  quantidadeBase: number | null;
  quantidadeExtra: number;
  quantidadeTotal: number | null;
  quantidadeUsada: number;
  quantidadePendente: number;
  subtotal: number;
  tamanhoBreakdown: TamanhoBreakdown[];
}

interface KitRelatorio {
  id: string;
  nome: string;
  quantidadeTotal: number | null;
  vendidas: number;
  pendentes: number;
  restantes: number | null;
  itens: ItemKit[];
  valorArrecadado: number;
}

interface RelatorioData {
  evento: { id: string; titulo: string };
  kits: KitRelatorio[];
  totalGeral: { vendidas: number; pendentes: number; valorTotal: number };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatBRL(centavos: number) {
  return (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

// Tabela de itens detalhada (UI) — reutilizada por kit individual e combinado
function TabelaItensDetalhada({ kitNome, itens, mostrarColunaKit }: {
  kitNome?: string;
  itens: (ItemKit & { kitNome?: string })[];
  mostrarColunaKit?: boolean;
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-slate-50 border-b border-slate-100">
            {mostrarColunaKit && (
              <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Kit</th>
            )}
            <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Item</th>
            <th className="text-center px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Base</th>
            <th className="text-center px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Extras</th>
            <th className="text-center px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Total Prod.</th>
            <th className="text-center px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Qtd. Vendida</th>
            <th className="text-center px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Qtd. Pendente</th>
            <th className="text-center px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Saldo Rest.</th>
            <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Preço</th>
            <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Subtotal</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {itens.map((item, idx) => {
            const pendentes = item.quantidadePendente ?? 0;
            const saldo = item.quantidadeTotal != null
              ? Math.max(0, item.quantidadeTotal - item.quantidadeUsada - pendentes)
              : null;
            return (
              <tr key={item.id ?? idx} className="hover:bg-slate-50 transition-colors">
                {mostrarColunaKit && (
                  <td className="px-4 py-3 text-slate-400 text-xs whitespace-nowrap">{item.kitNome}</td>
                )}
                <td className="px-4 py-3 font-medium text-slate-800">
                  {item.nome}
                  {item.isOpcional && (
                    <span className="ml-2 text-[10px] font-semibold px-1.5 py-0.5 bg-amber-50 text-amber-700 rounded-full">OPCIONAL</span>
                  )}
                  {item.pago && (
                    <span className="ml-2 text-[10px] font-semibold px-1.5 py-0.5 bg-orange-50 text-[#ed7424] rounded-full">PAGO</span>
                  )}
                  {item.tamanhoBreakdown?.length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {item.tamanhoBreakdown.map(t => (
                        <span key={t.tamanho} className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 bg-slate-100 text-slate-600 rounded font-mono">
                          {t.tamanho}
                          <span className="text-emerald-600 font-semibold">{t.vendidos}</span>
                          {t.pendentes > 0 && <span className="text-amber-600 font-semibold">+{t.pendentes}p</span>}
                        </span>
                      ))}
                    </div>
                  )}
                </td>
                <td className="px-4 py-3 text-center text-slate-600">
                  {item.quantidadeBase ?? <span className="text-slate-400">∞</span>}
                </td>
                <td className="px-4 py-3 text-center">
                  {item.quantidadeExtra > 0
                    ? <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-violet-50 text-violet-700">+{item.quantidadeExtra}</span>
                    : <span className="text-slate-300">—</span>
                  }
                </td>
                <td className="px-4 py-3 text-center font-semibold text-slate-700">
                  {item.quantidadeTotal ?? <span className="text-slate-400">∞</span>}
                </td>
                <td className="px-4 py-3 text-center">
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
                    {item.quantidadeUsada}
                  </span>
                </td>
                <td className="px-4 py-3 text-center">
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${pendentes > 0 ? "bg-amber-50 text-amber-700" : "bg-slate-50 text-slate-400"}`}>
                    {pendentes}
                  </span>
                </td>
                <td className="px-4 py-3 text-center">
                  <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${saldo === 0 ? "bg-red-50 text-red-600" : "bg-slate-50 text-slate-600"}`}>
                    {saldo ?? "∞"}
                  </span>
                </td>
                <td className="px-4 py-3 text-right text-slate-500">
                  {item.pago ? formatBRL(item.preco) : <span className="text-slate-300">—</span>}
                </td>
                <td className="px-4 py-3 text-right font-semibold text-slate-900">
                  {item.pago ? formatBRL(item.subtotal) : <span className="text-slate-300">—</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ─── Componente principal ─────────────────────────────────────────────────────

export default function KitsRelatorioPage() {
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [kitsOpcoes, setKitsOpcoes] = useState<KitOpcao[]>([]);

  const [eventoAberto, setEventoAberto] = useState(false);
  const [kitAberto, setKitAberto] = useState(false);
  const eventoRef = useRef<HTMLDivElement>(null);
  const kitRef = useRef<HTMLDivElement>(null);

  const [eventoId, setEventoId] = useState("");
  const [kitId, setKitId] = useState("");

  const [dados, setDados] = useState<RelatorioData | null>(null);
  const [loading, setLoading] = useState(false);
  const [gerandoPdf, setGerandoPdf] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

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
      if (kitRef.current && !kitRef.current.contains(e.target as Node)) setKitAberto(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    if (!eventoId) { setKitsOpcoes([]); setKitId(""); return; }
    apiFetch(`/kits/evento/${eventoId}?minimal=true`).then(async (res) => {
      if (res.ok) {
        const data = await res.json();
        setKitsOpcoes((data.kits ?? []).map((k: any) => ({ id: k.id, nome: k.nome })));
      }
    });
    setKitId("");
    setDados(null);
  }, [eventoId]);

  // ─── Gerar relatório ────────────────────────────────────────────────────────

  async function gerarRelatorio() {
    if (!eventoId) { setErro("Selecione um evento para gerar o relatório."); return; }
    setLoading(true);
    setErro(null);
    try {
      const params = new URLSearchParams({ eventoId });
      if (kitId) params.set("kitId", kitId);
      const res = await apiFetch(`/kits/relatorio?${params}`);
      if (!res.ok) throw new Error();
      setDados(await res.json());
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
      const contentWidth = pageW - marginLeft * 2;

      // ── Cabeçalho ─────────────────────────────────────────────────────────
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
      doc.text("Relatório de Controle de Kits", marginLeft, 26);
      doc.setDrawColor(...BORDER);
      doc.setLineWidth(0.3);
      doc.line(marginLeft, 32, pageW - marginLeft, 32);

      // ── Meta-dados ────────────────────────────────────────────────────────
      const nomeKit = kitId ? (kitsOpcoes.find(k => k.id === kitId)?.nome ?? "—") : "Todos os Kits";
      doc.setFontSize(9);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(...DARK);
      doc.text("Evento:", marginLeft, 40);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(...MUTED);
      doc.text(dados.evento.titulo, marginLeft + 14, 40);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(...DARK);
      doc.text("Filtro:", marginLeft + 100, 40);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(...MUTED);
      doc.text(`Kit - ${nomeKit}`, marginLeft + 110, 40);

      // ── KPIs ──────────────────────────────────────────────────────────────
      const totalDefinido = dados.kits.reduce((acc, k) => acc + (k.quantidadeTotal ?? 0), 0);
      const kpis = [
        { label: "TOTAL DEFINIDO NA PLATAFORMA", valor: totalDefinido > 0 ? String(totalDefinido) : "Ilimitado" },
        { label: "KITS VENDIDOS / CONFIRMADOS", valor: String(dados.totalGeral.vendidas) },
        { label: "KITS PENDENTES (AGUARDANDO)", valor: String(dados.totalGeral.pendentes) },
        { label: "RECEITA DE ITENS PAGOS", valor: formatBRL(dados.totalGeral.valorTotal) },
      ];
      const kpiWidth = (contentWidth - 9) / 4;
      let cx = marginLeft;
      const kpiY = 48;
      kpis.forEach((kpi) => {
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(...BORDER);
        doc.setLineWidth(0.3);
        doc.roundedRect(cx, kpiY, kpiWidth, 20, 1.5, 1.5, "FD");
        doc.setFillColor(...BRAND);
        doc.roundedRect(cx, kpiY, kpiWidth, 1.5, 1.5, 1.5, "F");
        doc.rect(cx, kpiY + 0.8, kpiWidth, 0.7, "F");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(6.5);
        doc.setTextColor(...MUTED);
        doc.text(kpi.label, cx + 4, kpiY + 6.5);
        doc.setFontSize(14);
        doc.setTextColor(...DARK);
        doc.text(kpi.valor, cx + 4, kpiY + 15);
        cx += kpiWidth + 3;
      });

      let nextY = kpiY + 20 + 12;

      // ── Tabela 1: Resumo dos kits ─────────────────────────────────────────
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      doc.setTextColor(...DARK);
      doc.text("Distribuição e Status dos Kits", marginLeft, nextY);

      autoTable(doc, {
        startY: nextY + 4,
        head: [["Nome do Kit", "Total Disponível", "Qtd. Vendida", "Qtd. Pendente", "Saldo Restante"]],
        body: dados.kits.map(k => [
          k.nome,
          k.quantidadeTotal != null ? String(k.quantidadeTotal) : "Ilimitado",
          String(k.vendidas),
          String(k.pendentes),
          k.restantes != null ? String(k.restantes) : "—",
        ]),
        theme: "plain",
        headStyles: { fillColor: 255, textColor: MUTED, fontStyle: "bold", fontSize: 7.5, lineWidth: { bottom: 0.5 }, lineColor: BORDER },
        bodyStyles: { fontSize: 8.5, textColor: [51, 65, 85], cellPadding: { top: 3.5, bottom: 3.5, left: 3, right: 3 } },
        columnStyles: {
          1: { halign: "center" },
          2: { halign: "center", textColor: [16, 185, 129], fontStyle: "bold" },
          3: { halign: "center", textColor: [245, 158, 11] },
          4: { halign: "center", fontStyle: "bold" },
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        margin: { left: marginLeft, right: marginLeft },
      });

      // ── Tabelas detalhadas por kit ────────────────────────────────────────
      const cabecalhoDetalhe = ["Item", "Tipo", "Base", "Extras", "Total Prod.", "Qtd. Vendida", "Qtd. Pendente", "Saldo Rest.", "Preço", "Subtotal"];

      const gerarLinhasItens = (itens: ItemKit[]) =>
        itens.map(item => {
          const pendentes = item.quantidadePendente ?? 0;
          const saldo = item.quantidadeTotal != null
            ? String(Math.max(0, item.quantidadeTotal - item.quantidadeUsada - pendentes))
            : "∞";
          return [
            item.nome,
            item.isOpcional ? "Opcional" : "Incluso",
            item.quantidadeBase != null ? String(item.quantidadeBase) : "∞",
            item.quantidadeExtra > 0 ? `+${item.quantidadeExtra}` : "—",
            item.quantidadeTotal != null ? String(item.quantidadeTotal) : "∞",
            String(item.quantidadeUsada),
            String(item.quantidadePendente ?? 0),
            saldo,
            item.pago ? formatBRL(item.preco) : "—",
            item.pago ? formatBRL(item.subtotal) : "—",
          ];
        });

      // Seção por kit individualmente
      for (const kit of dados.kits) {
        const lastY = (doc as any).lastAutoTable?.finalY ?? nextY + 30;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(11);
        doc.setTextColor(...DARK);
        doc.text(`Relatório de Kit Detalhado — ${kit.nome}`, marginLeft, lastY + 12);

        autoTable(doc, {
          startY: lastY + 16,
          head: [cabecalhoDetalhe],
          body: gerarLinhasItens(kit.itens),
          theme: "plain",
          headStyles: { fillColor: 255, textColor: MUTED, fontStyle: "bold", fontSize: 7.5, lineWidth: { bottom: 0.5 }, lineColor: BORDER },
          bodyStyles: { fontSize: 8, textColor: [51, 65, 85], cellPadding: 3 },
          alternateRowStyles: { fillColor: [248, 250, 252] },
          columnStyles: {
            1: { halign: "center" },
            2: { halign: "center" },
            3: { halign: "center", textColor: [139, 92, 246] },
            4: { halign: "center", fontStyle: "bold" },
            5: { halign: "center", textColor: [16, 185, 129], fontStyle: "bold" },
            6: { halign: "center", textColor: [245, 158, 11] },
            7: { halign: "center", fontStyle: "bold" },
            8: { halign: "right" },
            9: { halign: "right", fontStyle: "bold" },
          },
          margin: { left: marginLeft, right: marginLeft },
        });
      }

      // Combinado (só quando há mais de 1 kit)
      if (dados.kits.length > 1) {
        const lastY = (doc as any).lastAutoTable?.finalY ?? nextY + 30;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(11);
        doc.setTextColor(...DARK);
        doc.text("Relatório de Kit Detalhado — Todos os Kits (Combinado)", marginLeft, lastY + 12);

        const todosItens = dados.kits.flatMap(k =>
          k.itens.map(item => {
            const pendentes = item.quantidadePendente ?? 0;
            const saldo = item.quantidadeTotal != null
              ? String(Math.max(0, item.quantidadeTotal - item.quantidadeUsada - pendentes))
              : "∞";
            return [
              k.nome,
              item.nome,
              item.isOpcional ? "Opcional" : "Incluso",
              item.quantidadeBase != null ? String(item.quantidadeBase) : "∞",
              item.quantidadeExtra > 0 ? `+${item.quantidadeExtra}` : "—",
              item.quantidadeTotal != null ? String(item.quantidadeTotal) : "∞",
              String(item.quantidadeUsada),
              String(pendentes),
              saldo,
              item.pago ? formatBRL(item.preco) : "—",
              item.pago ? formatBRL(item.subtotal) : "—",
            ];
          })
        );

        autoTable(doc, {
          startY: lastY + 16,
          head: [["Kit", "Item", "Tipo", "Base", "Extras", "Total Prod.", "Qtd. Vendida", "Qtd. Pendente", "Saldo Rest.", "Preço", "Subtotal"]],
          body: todosItens,
          theme: "plain",
          headStyles: { fillColor: 255, textColor: MUTED, fontStyle: "bold", fontSize: 7.5, lineWidth: { bottom: 0.5 }, lineColor: BORDER },
          bodyStyles: { fontSize: 8, textColor: [51, 65, 85], cellPadding: 3 },
          alternateRowStyles: { fillColor: [248, 250, 252] },
          columnStyles: {
            2: { halign: "center" },
            3: { halign: "center" },
            4: { halign: "center", textColor: [139, 92, 246] },
            5: { halign: "center", fontStyle: "bold" },
            6: { halign: "center", textColor: [16, 185, 129], fontStyle: "bold" },
            7: { halign: "center", textColor: [245, 158, 11] },
            8: { halign: "center", fontStyle: "bold" },
            9: { halign: "right" },
            10: { halign: "right", fontStyle: "bold" },
          },
          foot: [["", "", "", "", "", "", "", "", "Total Receita:", "", formatBRL(dados.totalGeral.valorTotal)]],
          footStyles: { fillColor: 255, textColor: BRAND, fontStyle: "bold", fontSize: 9, lineWidth: { top: 0.5 }, lineColor: BRAND },
          margin: { left: marginLeft, right: marginLeft },
        });
      }

      // ── Rodapé ────────────────────────────────────────────────────────────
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

      doc.save(`Relatorio_Kits_${dados.evento.titulo.replace(/[^a-zA-Z0-9]/g, "_").toUpperCase()}.pdf`);
    } finally {
      setGerandoPdf(false);
    }
  }

  // ─── Render ─────────────────────────────────────────────────────────────────

  const eventoSelecionado = eventos.find(e => e.id === eventoId);
  const kitSelecionado = kitsOpcoes.find(k => k.id === kitId);
  const totalDefinido = dados?.kits.reduce((acc, k) => acc + (k.quantidadeTotal ?? 0), 0) ?? 0;
  const multiplosKits = (dados?.kits.length ?? 0) > 1;

  // Itens combinados de todos os kits (para a seção combinada na UI)
  const itensCombinados = dados?.kits.flatMap(k =>
    k.itens.map(item => ({ ...item, kitNome: k.nome }))
  ) ?? [];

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
            <span className="text-slate-600">Kits</span>
          </div>
          <h2 className="text-2xl font-bold text-slate-900">Relatório de Kits</h2>
        </div>
      </div>

      {/* Filtros */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-slate-700">Filtros</h3>
        <div className="flex flex-wrap gap-2 sm:gap-3">

          {/* Evento */}
          <div className="flex flex-col gap-1 w-full sm:w-auto">
            <label className="text-xs text-slate-500 font-medium">Evento <span className="text-[#ed7424]">*</span></label>
            <div ref={eventoRef} className="relative">
              <button
                type="button"
                onClick={() => setEventoAberto(v => !v)}
                className={`flex items-center gap-2 pl-3 pr-3 py-2.5 bg-white border rounded-xl text-sm font-medium transition-all min-w-0 w-full sm:min-w-[240px] ${eventoAberto ? "border-[#ed7424] ring-1 ring-[#ed7424] text-[#ed7424]" : "border-slate-200 text-slate-700 hover:border-slate-300"}`}
              >
                <span className="flex-1 text-left truncate">{eventoSelecionado?.titulo ?? "Selecione um evento"}</span>
                <ChevronDown className={`w-4 h-4 flex-shrink-0 text-slate-400 transition-transform ${eventoAberto ? "rotate-180" : ""}`} />
              </button>
              {eventoAberto && (
                <div className="absolute left-0 top-full mt-2 w-80 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 overflow-hidden">
                  <div className="p-1.5 max-h-64 overflow-y-auto">
                    {eventos.map((ev, idx) => (
                      <div key={ev.id}>
                        {idx > 0 && <div className="mx-3 border-t border-slate-100" />}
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

          {/* Kit */}
          {eventoId && kitsOpcoes.length > 0 && (
            <div className="flex flex-col gap-1 w-full sm:w-auto">
              <label className="text-xs text-slate-500 font-medium">Kit</label>
              <div ref={kitRef} className="relative">
                <button
                  type="button"
                  onClick={() => setKitAberto(v => !v)}
                  className={`flex items-center gap-2 pl-3 pr-3 py-2.5 bg-white border rounded-xl text-sm font-medium transition-all min-w-0 w-full sm:min-w-[200px] ${kitAberto ? "border-[#ed7424] ring-1 ring-[#ed7424] text-[#ed7424]" : "border-slate-200 text-slate-700 hover:border-slate-300"}`}
                >
                  <span className="flex-1 text-left truncate">{kitSelecionado?.nome ?? "Todos os kits"}</span>
                  <ChevronDown className={`w-4 h-4 flex-shrink-0 text-slate-400 transition-transform ${kitAberto ? "rotate-180" : ""}`} />
                </button>
                {kitAberto && (
                  <div className="absolute left-0 top-full mt-2 w-64 bg-white border border-slate-200 rounded-2xl shadow-xl z-50 overflow-hidden">
                    <div className="p-1.5 max-h-48 overflow-y-auto">
                      <button
                        onClick={() => { setKitId(""); setKitAberto(false); }}
                        className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors text-left ${!kitId ? "bg-[#ed7424]/10 text-[#ed7424] font-semibold" : "text-slate-700 hover:bg-slate-50"}`}
                      >
                        {!kitId && <span className="w-1.5 h-1.5 rounded-full bg-[#ed7424] flex-shrink-0" />}
                        <span className={!kitId ? "" : "pl-3.5"}>Todos os kits</span>
                      </button>
                      {kitsOpcoes.map((k) => (
                        <div key={k.id}>
                          <div className="mx-3 border-t border-slate-100" />
                          <button
                            onClick={() => { setKitId(k.id); setKitAberto(false); }}
                            className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors text-left ${kitId === k.id ? "bg-[#ed7424]/10 text-[#ed7424] font-semibold" : "text-slate-700 hover:bg-slate-50"}`}
                          >
                            {kitId === k.id && <span className="w-1.5 h-1.5 rounded-full bg-[#ed7424] flex-shrink-0" />}
                            <span className={kitId === k.id ? "" : "pl-3.5"}>{k.nome}</span>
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
            disabled={loading || !eventoId}
            className="cursor-pointer inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold rounded-xl hover:brightness-90 transition-all disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Package className="w-4 h-4" />}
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
          {/* Cards de resumo */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Total Definido", valor: totalDefinido, sub: `${dados.kits.length} kit${dados.kits.length !== 1 ? "s" : ""}`, cor: "text-slate-600", bg: "bg-slate-50", borda: "border-slate-200" },
              { label: "Vendidos", valor: dados.totalGeral.vendidas, sub: "Confirmados", cor: "text-emerald-600", bg: "bg-emerald-50", borda: "border-emerald-100" },
              { label: "Pendentes", valor: dados.totalGeral.pendentes, sub: "Aguardando pagamento", cor: "text-amber-600", bg: "bg-amber-50", borda: "border-amber-100" },
              { label: "Valor Arrecadado", valor: null, money: dados.totalGeral.valorTotal, sub: "Itens pagos", cor: "text-[#ed7424]", bg: "bg-orange-50", borda: "border-orange-100" },
            ].map(({ label, valor, money, sub, cor, bg, borda }) => (
              <div key={label} className={`bg-white rounded-2xl border ${borda} p-4 shadow-sm`}>
                <p className="text-xs text-slate-500 font-medium mb-1">{label}</p>
                <p className={`text-2xl font-bold ${cor}`}>{money != null ? formatBRL(money) : valor}</p>
                <p className="text-xs text-slate-400 mt-0.5">{sub}</p>
              </div>
            ))}
          </div>

          {/* Tabela principal — resumo dos kits */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="flex items-center justify-between gap-4 p-4 border-b border-slate-100">
              <div>
                <h3 className="text-sm font-semibold text-slate-700">Controle de Kits</h3>
                <p className="text-xs text-slate-400 mt-0.5">{dados.kits.length} kit{dados.kits.length !== 1 ? "s" : ""} · {dados.evento.titulo}</p>
              </div>
              <button
                onClick={baixarPdf}
                disabled={gerandoPdf}
                className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 bg-slate-900 text-white text-sm font-semibold rounded-xl hover:bg-slate-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {gerandoPdf ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
                Baixar PDF
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100">
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Kit</th>
                    <th className="text-center px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Total</th>
                    <th className="text-center px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Vendidos</th>
                    <th className="text-center px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Pendentes</th>
                    <th className="text-center px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Restantes</th>
                    <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Ocupação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dados.kits.map(kit => {
                    const total = kit.quantidadeTotal ?? 0;
                    const pct = total > 0 ? Math.round((kit.vendidas / total) * 100) : 0;
                    return (
                      <tr key={kit.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-4 py-3.5 font-medium text-slate-800">{kit.nome}</td>
                        <td className="px-4 py-3.5 text-center text-slate-600 font-medium">{kit.quantidadeTotal ?? <span className="text-slate-400">∞</span>}</td>
                        <td className="px-4 py-3.5 text-center">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">{kit.vendidas}</span>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${kit.pendentes > 0 ? "bg-amber-50 text-amber-700" : "bg-slate-50 text-slate-500"}`}>{kit.pendentes}</span>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${kit.restantes === 0 ? "bg-red-50 text-red-600" : "bg-slate-50 text-slate-600"}`}>{kit.restantes ?? "∞"}</span>
                        </td>
                        <td className="px-4 py-3.5 min-w-0 sm:min-w-[160px]">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div className={`h-full rounded-full transition-all ${pct >= 90 ? "bg-red-500" : pct >= 70 ? "bg-amber-500" : "bg-emerald-500"}`} style={{ width: `${pct}%` }} />
                            </div>
                            <span className="text-xs font-semibold text-slate-500 w-9 text-right">{pct}%</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Relatório de Kit Detalhado — por kit individual */}
          {dados.kits.map(kit => (
            <div key={kit.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
              <div className="p-4 border-b border-slate-100 flex items-center gap-3">
                <div className="w-8 h-8 bg-slate-50 rounded-lg flex items-center justify-center">
                  <List className="w-4 h-4 text-slate-500" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-700">Relatório de Kit Detalhado — {kit.nome}</h3>
                  <p className="text-xs text-slate-400 mt-0.5">{kit.itens.length} item{kit.itens.length !== 1 ? "s" : ""} · {kit.vendidas} vendidos · {kit.pendentes} pendentes</p>
                </div>
              </div>
              <TabelaItensDetalhada itens={kit.itens} />
            </div>
          ))}

          {/* Relatório de Kit Detalhado — combinado (só quando múltiplos kits) */}
          {multiplosKits && (
            <div className="bg-white rounded-2xl border border-[#ed7424]/20 overflow-hidden shadow-sm">
              <div className="p-4 border-b border-[#ed7424]/10 flex items-center gap-3">
                <div className="w-8 h-8 bg-orange-50 rounded-lg flex items-center justify-center">
                  <Package className="w-4 h-4 text-[#ed7424]" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-700">Relatório de Kit Detalhado — Todos os Kits (Combinado)</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Visão consolidada de todos os {dados.kits.length} kits juntos</p>
                </div>
              </div>
              <TabelaItensDetalhada
                itens={itensCombinados.map(i => ({ ...i, id: `${i.kitNome}-${i.id}` }))}
                mostrarColunaKit
              />
              {/* Rodapé com total */}
              {dados.totalGeral.valorTotal > 0 && (
                <div className="border-t-2 border-slate-200 bg-slate-50 px-4 py-3 flex justify-between items-center">
                  <span className="text-sm font-semibold text-slate-600">Total Arrecadado (Itens Pagos)</span>
                  <span className="font-bold text-[#ed7424]">{formatBRL(dados.totalGeral.valorTotal)}</span>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
