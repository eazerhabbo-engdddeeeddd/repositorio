"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import { ArrowLeft, ChevronDown, Loader2, FileDown, Package, ShoppingBag } from "lucide-react";

// ─── Tipos ───────────────────────────────────────────────────────────────────

interface Evento { id: string; titulo: string; }
interface KitOpcao { id: string; nome: string; }

interface ItemPago {
  id: string;
  nome: string;
  preco: number;
  quantidadeUsada: number;
  subtotal: number;
}

interface KitRelatorio {
  id: string;
  nome: string;
  quantidadeTotal: number | null;
  vendidas: number;
  pendentes: number;
  restantes: number | null;
  itensPagos: ItemPago[];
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

// ─── Componente ──────────────────────────────────────────────────────────────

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

  // Carrega kits do evento selecionado
  useEffect(() => {
    if (!eventoId) { setKitsOpcoes([]); setKitId(""); return; }
    apiFetch(`/kits/evento/${eventoId}`).then(async (res) => {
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

      // ── Cabeçalho ────────────────────────────────────────────────────────────
      doc.setFillColor(237, 116, 36);
      doc.rect(0, 0, pageW, 18, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(13);
      doc.setTextColor(255, 255, 255);
      doc.text("ContaPassos — Relatório de Kits", 14, 11);
      doc.setFontSize(8);
      doc.setFont("helvetica", "normal");
      doc.text(`Gerado em ${now}`, pageW - 14, 11, { align: "right" });

      // ── Linha de filtros ─────────────────────────────────────────────────────
      doc.setTextColor(100, 100, 100);
      doc.setFontSize(8);
      const nomeKit = kitId ? (kitsOpcoes.find(k => k.id === kitId)?.nome ?? "—") : "Todos os kits";
      doc.text(`Evento: ${dados.evento.titulo}   |   Kit: ${nomeKit}`, 14, 24);

      // ── Cards de resumo ──────────────────────────────────────────────────────
      const totalDefinido = dados.kits.reduce((acc, k) => acc + (k.quantidadeTotal ?? 0), 0);
      const cards: { label: string; valor: string; cor: [number, number, number] }[] = [
        { label: "Total Definido", valor: String(totalDefinido), cor: [148, 163, 184] },
        { label: "Vendidos", valor: String(dados.totalGeral.vendidas), cor: [16, 185, 129] },
        { label: "Pendentes", valor: String(dados.totalGeral.pendentes), cor: [245, 158, 11] },
        { label: "Valor Arrecadado", valor: formatBRL(dados.totalGeral.valorTotal), cor: [237, 116, 36] },
      ];
      const cardW = (pageW - 28 - 9) / 4;
      cards.forEach((card, i) => {
        const x = 14 + i * (cardW + 3);
        const y = 28;
        doc.setFillColor(248, 250, 252);
        doc.roundedRect(x, y, cardW, 18, 2, 2, "F");
        doc.setFillColor(...card.cor);
        doc.roundedRect(x, y, 3, 18, 1, 1, "F");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(30, 30, 30);
        doc.text(card.label, x + 6, y + 6);
        doc.setFontSize(11);
        doc.text(card.valor, x + 6, y + 13);
      });

      // ── Tabela principal de kits ─────────────────────────────────────────────
      const rows = dados.kits.map(k => [
        k.nome,
        k.quantidadeTotal != null ? String(k.quantidadeTotal) : "Ilimitado",
        String(k.vendidas),
        String(k.pendentes),
        k.restantes != null ? String(k.restantes) : "—",
      ]);

      autoTable(doc, {
        startY: 50,
        head: [["Kit", "Total", "Vendidos", "Pendentes", "Restantes"]],
        body: rows,
        theme: "striped",
        headStyles: { fillColor: [237, 116, 36], textColor: 255, fontStyle: "bold", fontSize: 9 },
        bodyStyles: { fontSize: 8.5, textColor: [30, 30, 30] },
        alternateRowStyles: { fillColor: [249, 250, 251] },
        columnStyles: { 1: { halign: "center" }, 2: { halign: "center" }, 3: { halign: "center" }, 4: { halign: "center" } },
        margin: { left: 14, right: 14 },
      });

      // ── Tabela de itens pagos ────────────────────────────────────────────────
      const todosPagos = dados.kits.flatMap(k => k.itensPagos.map(item => ({ ...item, kitNome: k.nome })));
      if (todosPagos.length > 0) {
        const lastY = (doc as any).lastAutoTable?.finalY ?? 50;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);
        doc.setTextColor(30, 30, 30);
        doc.text("Itens Pagos Opcionais", 14, lastY + 10);

        autoTable(doc, {
          startY: lastY + 14,
          head: [["Kit", "Item", "Preço Unit.", "Qtd Vendida", "Subtotal"]],
          body: [
            ...todosPagos.map(item => [item.kitNome, item.nome, formatBRL(item.preco), String(item.quantidadeUsada), formatBRL(item.subtotal)]),
            ["", "Total Arrecadado", "", "", formatBRL(dados.totalGeral.valorTotal)],
          ],
          theme: "striped",
          headStyles: { fillColor: [30, 41, 59], textColor: 255, fontStyle: "bold", fontSize: 8 },
          bodyStyles: { fontSize: 8, textColor: [30, 30, 30] },
          alternateRowStyles: { fillColor: [249, 250, 251] },
          columnStyles: { 2: { halign: "right" }, 3: { halign: "center" }, 4: { halign: "right", fontStyle: "bold" } },
          margin: { left: 14, right: 14 },
        });
      }

      // ── Rodapé ───────────────────────────────────────────────────────────────
      const pages = doc.getNumberOfPages();
      for (let p = 1; p <= pages; p++) {
        doc.setPage(p);
        doc.setFontSize(7);
        doc.setTextColor(160, 160, 160);
        doc.text(`Página ${p} de ${pages}`, pageW - 14, doc.internal.pageSize.getHeight() - 5, { align: "right" });
        doc.text("ContaPassos — Relatório confidencial", 14, doc.internal.pageSize.getHeight() - 5);
      }

      doc.save(`relatorio-kits-${new Date().toISOString().slice(0, 10)}.pdf`);
    } finally {
      setGerandoPdf(false);
    }
  }

  // ─── Render ─────────────────────────────────────────────────────────────────

  const eventoSelecionado = eventos.find(e => e.id === eventoId);
  const kitSelecionado = kitsOpcoes.find(k => k.id === kitId);
  const temItensPagos = dados?.kits.some(k => k.itensPagos.length > 0) ?? false;
  const totalDefinido = dados?.kits.reduce((acc, k) => acc + (k.quantidadeTotal ?? 0), 0) ?? 0;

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
        <div className="flex flex-wrap gap-3">

          {/* Evento */}
          <div className="flex flex-col gap-1">
            <label className="text-xs text-slate-500 font-medium">
              Evento <span className="text-[#ed7424]">*</span>
            </label>
            <div ref={eventoRef} className="relative">
              <button
                type="button"
                onClick={() => setEventoAberto(v => !v)}
                className={`flex items-center gap-2 pl-3 pr-3 py-2.5 bg-white border rounded-xl text-sm font-medium transition-all min-w-[240px] ${eventoAberto ? "border-[#ed7424] ring-1 ring-[#ed7424] text-[#ed7424]" : "border-slate-200 text-slate-700 hover:border-slate-300"}`}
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
            <div className="flex flex-col gap-1">
              <label className="text-xs text-slate-500 font-medium">Kit</label>
              <div ref={kitRef} className="relative">
                <button
                  type="button"
                  onClick={() => setKitAberto(v => !v)}
                  className={`flex items-center gap-2 pl-3 pr-3 py-2.5 bg-white border rounded-xl text-sm font-medium transition-all min-w-[200px] ${kitAberto ? "border-[#ed7424] ring-1 ring-[#ed7424] text-[#ed7424]" : "border-slate-200 text-slate-700 hover:border-slate-300"}`}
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
              { label: "Valor Arrecadado", valor: null, money: dados.totalGeral.valorTotal, sub: "Itens pagos opcionais", cor: "text-[#ed7424]", bg: "bg-orange-50", borda: "border-orange-100" },
            ].map(({ label, valor, money, sub, cor, bg, borda }) => (
              <div key={label} className={`bg-white rounded-2xl border ${borda} p-4 shadow-sm`}>
                <p className="text-xs text-slate-500 font-medium mb-1">{label}</p>
                <p className={`text-2xl font-bold ${cor}`}>
                  {money != null ? formatBRL(money) : valor}
                </p>
                <p className="text-xs text-slate-400 mt-0.5">{sub}</p>
              </div>
            ))}
          </div>

          {/* Tabela principal */}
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
                        <td className="px-4 py-3.5 text-center text-slate-600 font-medium">
                          {kit.quantidadeTotal ?? <span className="text-slate-400">∞</span>}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
                            {kit.vendidas}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${kit.pendentes > 0 ? "bg-amber-50 text-amber-700" : "bg-slate-50 text-slate-500"}`}>
                            {kit.pendentes}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${kit.restantes === 0 ? "bg-red-50 text-red-600" : "bg-slate-50 text-slate-600"}`}>
                            {kit.restantes ?? "∞"}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 min-w-[160px]">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${pct >= 90 ? "bg-red-500" : pct >= 70 ? "bg-amber-500" : "bg-emerald-500"}`}
                                style={{ width: `${pct}%` }}
                              />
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

          {/* Itens pagos opcionais */}
          {temItensPagos && (
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
              <div className="p-4 border-b border-slate-100 flex items-center gap-3">
                <div className="w-8 h-8 bg-orange-50 rounded-lg flex items-center justify-center">
                  <ShoppingBag className="w-4 h-4 text-[#ed7424]" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-slate-700">Itens Pagos Opcionais</h3>
                  <p className="text-xs text-slate-400 mt-0.5">Produtos adicionais vendidos junto com os kits</p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100">
                      <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Kit</th>
                      <th className="text-left px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Item</th>
                      <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Preço Unit.</th>
                      <th className="text-center px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Qtd Vendida</th>
                      <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {dados.kits.flatMap(k =>
                      k.itensPagos.map(item => (
                        <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                          <td className="px-4 py-3 text-slate-400 text-xs">{k.nome}</td>
                          <td className="px-4 py-3 font-medium text-slate-800">{item.nome}</td>
                          <td className="px-4 py-3 text-right text-slate-600">{formatBRL(item.preco)}</td>
                          <td className="px-4 py-3 text-center text-slate-600">{item.quantidadeUsada}</td>
                          <td className="px-4 py-3 text-right font-semibold text-slate-900">{formatBRL(item.subtotal)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-200 bg-slate-50">
                      <td colSpan={4} className="px-4 py-3 text-sm font-semibold text-slate-600">Total Arrecadado</td>
                      <td className="px-4 py-3 text-right font-bold text-[#ed7424]">{formatBRL(dados.totalGeral.valorTotal)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
