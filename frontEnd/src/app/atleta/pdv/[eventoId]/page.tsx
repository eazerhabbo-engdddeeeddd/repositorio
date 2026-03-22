"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft, Plus, X, Loader2, CheckCircle, AlertCircle,
  Clock, CalendarDays, MapPin, ShoppingCart, UserPlus, ChevronDown,
  Mail, Phone, User, FileDown, Hash, Printer, MoreVertical,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useCpfLookup } from "@/hooks/useCpfLookup";

// ─── Tipos ───────────────────────────────────────────────────────────────────

interface Categoria {
  id: string;
  nome: string;
  distancia: string;
  genero: string;
}

interface TamanhoItem {
  id: string;
  nome: string;
  ordem: number;
}

interface ItemKit {
  id: string;
  nome: string;
  descricao: string | null;
  temTamanhos: boolean;
  preco: number | null;
  isOpcional: boolean;
  tamanhos: TamanhoItem[];
}

interface Kit {
  id: string;
  nome: string;
  itens: ItemKit[];
}

interface Evento {
  id: string;
  titulo: string;
  dataEvento: string;
  cidade: string;
  estado: string;
  categorias: Categoria[];
  possuiKit: boolean;
  tamanhosDisponiveis: string[];
  kits: Kit[];
}

interface Inscricao {
  id: string;
  numero: number | null;
  nomeAtleta: string;
  cpf: string;
  email: string;
  telefone: string;
  sexo: string;
  dataNascimento: string;
  cidade: string;
  estado: string;
  tamanhoKit: string | null;
  status: string;
  criadoEm: string;
  categoria: { id: string; nome: string; distancia: string; genero: string };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function mascaraCpf(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 11);
  return d
    .replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4")
    .replace(/(\d{3})(\d{3})(\d{3})/, "$1.$2.$3")
    .replace(/(\d{3})(\d{3})/, "$1.$2")
    .replace(/(\d{3})/, "$1");
}

function mascaraTel(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length === 11) return d.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3");
  return d.replace(/(\d{2})(\d{4})(\d{0,4})/, "($1) $2-$3");
}

const STATUS_CONFIG: Record<string, { label: string; cls: string; icon: React.ElementType }> = {
  CONFIRMADA:         { label: "Confirmada", cls: "bg-emerald-100 text-emerald-700", icon: CheckCircle },
  CANCELADA:          { label: "Cancelada",  cls: "bg-red-100 text-red-700",         icon: AlertCircle },
  EXPIRADA:           { label: "Expirada",   cls: "bg-slate-100 text-slate-500",     icon: Clock },
  RESERVADA:          { label: "Reservada",  cls: "bg-yellow-100 text-yellow-700",   icon: Clock },
  PENDENTE_PAGAMENTO: { label: "Pendente",   cls: "bg-orange-100 text-orange-700",   icon: Clock },
};

const UFS = [
  "AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG",
  "PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO",
];

const FORM_VAZIO = {
  categoriaId: "", nomeAtleta: "", cpf: "", email: "", telefone: "",
  dataNascimento: "", sexo: "", cidade: "", estado: "",
};

// ─── Modal detalhes do atleta inscrito ────────────────────────────────────────

function ModalDetalheAtleta({ insc, onClose }: { insc: Inscricao; onClose: () => void }) {
  const cfg = STATUS_CONFIG[insc.status] ?? { label: insc.status, cls: "bg-slate-100 text-slate-600", icon: Clock };
  const Icon = cfg.icon;

  function formatarData(iso: string) {
    return new Date(iso).toLocaleDateString("pt-BR", {
      timeZone: "UTC", day: "2-digit", month: "short", year: "numeric",
    });
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-start justify-between mb-5">
          <div>
            <h3 className="text-lg font-bold text-slate-900">{insc.nomeAtleta}</h3>
            <p className="text-xs text-slate-400 mt-0.5 font-mono">
              #{insc.numero !== null ? String(insc.numero).padStart(4, "0") : "—"}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Dados de contato */}
        <div className="space-y-2 mb-5">
          <div className="flex items-center gap-3 px-3 py-2.5 bg-slate-50 rounded-xl text-sm">
            <User className="w-4 h-4 text-slate-400 shrink-0" />
            <span className="text-slate-600">{mascaraCpf(insc.cpf)}</span>
          </div>
          <div className="flex items-center gap-3 px-3 py-2.5 bg-slate-50 rounded-xl text-sm">
            <Mail className="w-4 h-4 text-slate-400 shrink-0" />
            <span className="text-slate-600 truncate">{insc.email}</span>
          </div>
          {insc.telefone && (
            <div className="flex items-center gap-3 px-3 py-2.5 bg-slate-50 rounded-xl text-sm">
              <Phone className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="text-slate-600">{mascaraTel(insc.telefone)}</span>
            </div>
          )}
          <div className="flex items-center gap-3 px-3 py-2.5 bg-slate-50 rounded-xl text-sm">
            <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
            <span className="text-slate-600">{insc.cidade} - {insc.estado}</span>
          </div>
          <div className="flex items-center gap-3 px-3 py-2.5 bg-slate-50 rounded-xl text-sm">
            <CalendarDays className="w-4 h-4 text-slate-400 shrink-0" />
            <span className="text-slate-600">Inscrito em {formatarData(insc.criadoEm)}</span>
          </div>
        </div>

        {/* Dados da inscrição */}
        <div className="border-t border-slate-100 pt-4 space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-400">Categoria</span>
            <span className="font-medium text-slate-800">
              {insc.categoria.nome} · {insc.categoria.distancia}
            </span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-400">Sexo</span>
            <span className="font-medium text-slate-800">
              {insc.sexo === "M" ? "Masculino" : insc.sexo === "F" ? "Feminino" : insc.sexo}
            </span>
          </div>
          {insc.tamanhoKit && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-400">Kit</span>
              <span className="font-medium text-slate-800">{insc.tamanhoKit}</span>
            </div>
          )}
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-400">Status</span>
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ${cfg.cls}`}>
              <Icon className="w-3 h-3" />
              {cfg.label}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Modal sucesso de inscrição ───────────────────────────────────────────────

interface InscricaoCriada {
  numero: number | null;
  nomeAtleta: string;
  cpf: string;
  email: string;
  telefone: string;
  sexo: string;
  dataNascimento: string;
  cidade: string;
  estado: string;
  tamanhoKit: string | null;
  status: string;
  criadoEm: string;
  categoria: { nome: string; distancia: string };
}

function ModalSucessoInscricao({ inscricao, onClose, onPrint }: { inscricao: InscricaoCriada; onClose: () => void; onPrint: () => void }) {
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden animate-in fade-in zoom-in-95 duration-200">

        {/* Cabeçalho verde */}
        <div className="bg-gradient-to-br from-emerald-400 to-emerald-600 px-6 pt-8 pb-7 text-center">
          <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-9 h-9 text-white" />
          </div>
          <h3 className="text-white text-xl font-bold tracking-tight">Inscrição realizada!</h3>
          <p className="text-emerald-100 text-sm mt-1">Atleta registrado com sucesso</p>
        </div>

        {/* Número de peito */}
        <div className="px-6 py-5 flex flex-col items-center border-b border-slate-100">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 uppercase tracking-widest mb-2">
            <Hash className="w-3.5 h-3.5" />
            Número de peito
          </span>
          <p className="text-6xl font-black text-[#ed7424] tabular-nums leading-none">
            {inscricao.numero !== null ? String(inscricao.numero).padStart(4, "0") : "—"}
          </p>
        </div>

        {/* Detalhes */}
        <div className="px-6 py-4 space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-400">Atleta</span>
            <span className="font-semibold text-slate-800 text-right max-w-[60%] truncate">{inscricao.nomeAtleta}</span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-400">Categoria</span>
            <span className="font-medium text-slate-700">{inscricao.categoria.nome} · {inscricao.categoria.distancia}</span>
          </div>
          {inscricao.tamanhoKit && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-400">Kit</span>
              <span className="font-medium text-slate-700">{inscricao.tamanhoKit}</span>
            </div>
          )}
        </div>

        {/* Botões */}
        <div className="px-6 pb-6 pt-1 space-y-2">
          <button
            onClick={onPrint}
            className="w-full py-3 bg-slate-100 text-slate-700 font-semibold rounded-xl hover:bg-slate-200 transition-colors flex items-center justify-center gap-2"
          >
            <Printer className="w-4 h-4" />
            Imprimir Comprovante
          </button>
          <button
            onClick={onClose}
            className="w-full py-3 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold rounded-xl hover:opacity-90 transition-opacity shadow-lg shadow-orange-500/25"
          >
            Concluir
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Componente Principal ─────────────────────────────────────────────────────

export default function AtletaPdvEventoPage() {
  const params = useParams();
  const eventoId = params.eventoId as string;

  const [evento, setEvento] = useState<Evento | null>(null);
  const [inscricoes, setInscricoes] = useState<Inscricao[]>([]);
  const [loading, setLoading] = useState(true);

  // Modal detalhe atleta
  const [inscricaoSelecionada, setInscricaoSelecionada] = useState<Inscricao | null>(null);

  // Modal sucesso
  const [inscricaoCriada, setInscricaoCriada] = useState<InscricaoCriada | null>(null);

  // Menu 3 pontinhos
  const [menuAberto, setMenuAberto] = useState<string | null>(null);

  // PDF
  const [gerandoPdf, setGerandoPdf] = useState(false);

  // Modal nova inscrição
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(FORM_VAZIO);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const { buscarPorCpf, cpfStatus, resetCpfStatus } = useCpfLookup();
  const CPF_STATUS_BADGE: Record<string, string> = {
    buscando: "text-slate-500 bg-slate-50 border border-slate-200",
    encontrado: "text-emerald-700 bg-emerald-50 border border-emerald-200",
    nao_encontrado: "text-slate-500 bg-slate-50 border border-slate-200",
  };
  const CPF_STATUS_TEXT: Record<string, string> = {
    buscando: "Buscando dados...",
    encontrado: "Preenchido automaticamente",
    nao_encontrado: "CPF não encontrado — preencha manualmente",
  };

  // Kit
  const [kitSelecionadoId, setKitSelecionadoId] = useState("");
  const [kitSelecoes, setKitSelecoes] = useState<Record<string, string>>({});
  const [extrasSelecao, setExtrasSelecao] = useState<Record<string, boolean>>({});
  const [kitAberto, setKitAberto] = useState(false);
  const kitRef = useRef<HTMLDivElement>(null);

  // Categoria dropdown
  const [categoriaCriarAberta, setCategoriaCriarAberta] = useState(false);
  const categoriaCriarRef = useRef<HTMLDivElement>(null);

  // ─── Click outside ──────────────────────────────────────────────────────────

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (categoriaCriarRef.current && !categoriaCriarRef.current.contains(e.target as Node)) {
        setCategoriaCriarAberta(false);
      }
      if (kitRef.current && !kitRef.current.contains(e.target as Node)) {
        setKitAberto(false);
      }
      // Só fecha o menu se o clique foi FORA do container do menu
      if (!(e.target as Element).closest?.("[data-menu-row]")) {
        setMenuAberto(null);
      }
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // ─── Fetch ─────────────────────────────────────────────────────────────────

  async function fetchDados() {
    try {
      const res = await apiFetch(`/colaboradores-pdv/me/eventos/${eventoId}/inscricoes`);
      if (res.ok) {
        const data = await res.json();
        setEvento(data.evento);
        setInscricoes(data.inscricoes);
      }
    } catch {
      // silencia
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchDados();
  }, [eventoId]);

  // ─── Comprovante (HTML → nova aba) ─────────────────────────────────────────

  function printComprovante(insc: InscricaoCriada | Inscricao) {
    if (!evento) return;

    const fmtDate = (s: string) => {
      if (!s) return "—";
      return new Date(s).toLocaleDateString("pt-BR");
    };
    const fmtDateTime = (s: string) => {
      if (!s) return "—";
      return new Date(s).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
    };
    const fmtCpf = (v: string) =>
      (v ?? "").replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
    const fmtTel = (v: string) => {
      const d = v ?? "";
      return d.length === 11
        ? d.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3")
        : d.replace(/(\d{2})(\d{4})(\d{4})/, "($1) $2-$3");
    };

    const numero = insc.numero !== null ? String(insc.numero).padStart(4, "0") : "—";
    const statusLabel = (insc.status ?? "CONFIRMADA").toUpperCase().replace(/_/g, " ");
    const genero = insc.sexo === "M" ? "Masculino" : "Feminino";

    const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8"/>
<title>Comprovante #${numero}</title>
<style>
  @page { size: 80mm auto; margin: 3mm 4mm; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Courier New', Courier, monospace; font-size: 10.5px; color: #000 !important; background: #fff; width: 72mm; }
  a, a:any-link { color: #000 !important; text-decoration: none !important; pointer-events: none; }
  .c { text-align: center; }
  .b { font-weight: 700; }
  .sm { font-size: 9px; color: #555; }
  .num { font-size: 30px; font-weight: 900; letter-spacing: -1px; line-height: 1.1; }
  .dash { border-top: 1px dashed #aaa; margin: 5px 0; }
  .line { border-top: 1px solid #ddd; margin: 4px 0; }
  p { margin: 1.5px 0; line-height: 1.35; }
  .sec { margin: 3px 0; }
</style>
</head>
<body>
  <div class="sec c">
    <p class="b" style="font-size:13px;letter-spacing:.5px;">CONTA PASSOS</p>
    <p style="font-size:10px;">${evento.titulo}</p>
    <p class="sm">${fmtDate(evento.dataEvento)} &nbsp;|&nbsp; ${evento.cidade} / ${evento.estado}</p>
  </div>
  <div class="dash"></div>
  <div class="sec c">
    <p class="num">#${numero}</p>
    <p class="sm" style="margin-top:2px;">${statusLabel}</p>
  </div>
  <div class="dash"></div>
  <div class="sec">
    <p class="sm b" style="margin-bottom:2px;">ATLETA</p>
    <p class="b" style="font-size:12px;">${insc.nomeAtleta}</p>
    <p>CPF&#58; ${fmtCpf(insc.cpf)}</p>
    <p style="font-size:9px;">${insc.email}</p>
    ${insc.telefone ? `<p>Tel&#58; ${fmtTel(insc.telefone)}</p>` : ""}
    <p>${genero} &mdash; Nasc&#46; ${fmtDate(insc.dataNascimento)}</p>
    <p>${insc.cidade} &ndash; ${insc.estado}</p>
  </div>
  <div class="line"></div>
  <div class="sec">
    <p class="sm b" style="margin-bottom:2px;">CATEGORIA</p>
    <p class="b" style="font-size:12px;">${insc.categoria.nome} &mdash; ${insc.categoria.distancia}</p>
  </div>
  ${insc.tamanhoKit ? `
  <div class="line"></div>
  <div class="sec">
    <p class="sm b" style="margin-bottom:2px;">KIT</p>
    <p class="b" style="font-size:12px;">${insc.tamanhoKit.toUpperCase()}</p>
  </div>` : ""}
  <div class="dash"></div>
  <p class="sm">Inscrito em&#58; ${fmtDateTime(insc.criadoEm)}</p>
  <div class="dash"></div>
  <p class="c sm" style="margin-top:3px;">contapassos.com.br</p>
  <script>window.onload=function(){setTimeout(function(){window.print();},500);};<\/script>
</body>
</html>`;

    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const win = window.open(url, "_blank");
    setTimeout(() => URL.revokeObjectURL(url), 15000);
    if (!win) {
      const a = document.createElement("a");
      a.href = url; a.target = "_blank"; a.rel = "noopener";
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
    }
  }

  // ─── Relatório PDF ──────────────────────────────────────────────────────────

  async function gerarRelatorioPdf() {
    if (!evento || inscricoes.length === 0) return;
    setGerandoPdf(true);
    try {
      const { default: jsPDF } = await import("jspdf");
      const { default: autoTable } = await import("jspdf-autotable");

      const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      const pageW = doc.internal.pageSize.getWidth();
      const now = new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

      const dataEvento = new Date(evento.dataEvento).toLocaleDateString("pt-BR", {
        timeZone: "UTC", day: "2-digit", month: "long", year: "numeric",
      });

      // ── Cabeçalho ────────────────────────────────────────────────────────────
      doc.setFillColor(237, 116, 36);
      doc.rect(0, 0, pageW, 18, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(13);
      doc.setTextColor(255, 255, 255);
      doc.text("ContaPassos — Relatório de Inscrições PDV", 14, 11);
      doc.setFontSize(8);
      doc.setFont("helvetica", "normal");
      doc.text(`Gerado em ${now}`, pageW - 14, 11, { align: "right" });

      // ── Info do evento ───────────────────────────────────────────────────────
      doc.setTextColor(60, 60, 60);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.text(evento.titulo, 14, 26);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(100, 100, 100);
      doc.text(`${dataEvento}   ·   ${evento.cidade} - ${evento.estado}`, 14, 32);

      // ── Cards de resumo ──────────────────────────────────────────────────────
      const confirmadas = inscricoes.filter((i) => i.status === "CONFIRMADA").length;
      const outras = inscricoes.length - confirmadas;
      const cards: { label: string; qtd: number; cor: [number, number, number] }[] = [
        { label: "Total",       qtd: inscricoes.length, cor: [71, 85, 105] },
        { label: "Confirmadas", qtd: confirmadas,       cor: [16, 185, 129] },
        { label: "Outras",      qtd: outras,            cor: [237, 116, 36] },
      ];
      const cardW = (pageW - 28 - 6) / 3;
      cards.forEach((card, i) => {
        const x = 14 + i * (cardW + 3);
        const y = 37;
        doc.setFillColor(248, 250, 252);
        doc.roundedRect(x, y, cardW, 14, 2, 2, "F");
        doc.setFillColor(...card.cor);
        doc.roundedRect(x, y, 3, 14, 1, 1, "F");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9);
        doc.setTextColor(30, 30, 30);
        doc.text(card.label, x + 6, y + 5.5);
        doc.setFontSize(12);
        doc.text(String(card.qtd), x + 6, y + 11);
        doc.setFont("helvetica", "normal");
      });

      // ── Tabela ───────────────────────────────────────────────────────────────
      const statusLabel: Record<string, string> = {
        CONFIRMADA: "Confirmada", PENDENTE: "Pendente",
        CANCELADA: "Cancelada",  EXPIRADA: "Expirada",
      };

      const rows = inscricoes.map((i) => [
        i.numero !== null ? `#${String(i.numero).padStart(4, "0")}` : "—",
        i.nomeAtleta,
        mascaraCpf(i.cpf),
        i.email,
        `${i.categoria.nome} · ${i.categoria.distancia}`,
        i.sexo === "M" ? "Masc." : i.sexo === "F" ? "Fem." : i.sexo,
        i.tamanhoKit ?? "—",
        statusLabel[i.status] ?? i.status,
        new Date(i.criadoEm).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }),
      ]);

      autoTable(doc, {
        startY: 54,
        head: [["#", "Atleta", "CPF", "Email", "Categoria", "Sexo", "Kit", "Status", "Data"]],
        body: rows,
        theme: "striped",
        headStyles: { fillColor: [237, 116, 36], textColor: 255, fontStyle: "bold", fontSize: 7.5 },
        bodyStyles: { fontSize: 7, textColor: [30, 30, 30] },
        alternateRowStyles: { fillColor: [249, 250, 251] },
        margin: { left: 14, right: 14 },
        columnStyles: {
          0: { cellWidth: 14 },
          2: { cellWidth: 24 },
          5: { cellWidth: 12 },
          6: { cellWidth: 14 },
          7: { cellWidth: 20 },
          8: { cellWidth: 16 },
        },
      });

      // ── Rodapé ───────────────────────────────────────────────────────────────
      const pages = doc.getNumberOfPages();
      for (let p = 1; p <= pages; p++) {
        doc.setPage(p);
        doc.setFontSize(7);
        doc.setTextColor(160, 160, 160);
        const ph = doc.internal.pageSize.getHeight();
        doc.text(`Página ${p} de ${pages}`, pageW - 14, ph - 5, { align: "right" });
        doc.text("ContaPassos — Relatório confidencial", 14, ph - 5);
      }

      const slug = evento.titulo.toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
      doc.save(`relatorio-pdv-${slug}-${new Date().toISOString().slice(0, 10)}.pdf`);
    } finally {
      setGerandoPdf(false);
    }
  }

  // ─── Criar Inscrição ────────────────────────────────────────────────────────

  function abrirModal() {
    setForm(FORM_VAZIO);
    setKitSelecionadoId("");
    setKitSelecoes({});
    setExtrasSelecao({});
    setKitAberto(false);
    setCategoriaCriarAberta(false);
    setErro(null);
    setShowModal(true);
  }

  function fecharModal() {
    setShowModal(false);
    resetCpfStatus();
    setKitSelecionadoId("");
    setKitSelecoes({});
    setExtrasSelecao({});
  }

  async function salvarInscricao() {
    if (!form.categoriaId || !form.nomeAtleta || !form.cpf || !form.email ||
        !form.telefone || !form.dataNascimento || !form.sexo || !form.cidade || !form.estado) {
      setErro("Preencha todos os campos obrigatórios.");
      return;
    }

    setSalvando(true);
    setErro(null);

    try {
      // Montar extras do kit selecionado
      const extras: { itemId: string; tamanho?: string }[] = [];
      if (kitSelecionadoId && evento?.kits) {
        const kitSel = evento.kits.find((k) => k.id === kitSelecionadoId);
        if (kitSel) {
          for (const item of kitSel.itens) {
            if (extrasSelecao[item.id] === true) {
              extras.push({ itemId: item.id, tamanho: kitSelecoes[item.id] || undefined });
            }
          }
        }
      }

      const res = await apiFetch("/inscricoes/colaborador-create", {
        method: "POST",
        body: JSON.stringify({
          eventoId,
          categoriaId: form.categoriaId,
          kitId: kitSelecionadoId || undefined,
          nomeAtleta: form.nomeAtleta,
          cpf: form.cpf.replace(/\D/g, ""),
          email: form.email,
          telefone: form.telefone.replace(/\D/g, ""),
          dataNascimento: form.dataNascimento,
          sexo: form.sexo,
          cidade: form.cidade,
          estado: form.estado,
          extras: extras.length > 0 ? extras : [],
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        const msg =
          data.code === "CPF_DUPLICADO" ? "CPF já cadastrado com outro e-mail." :
          data.code === "INSCRICAO_DUPLICADA" ? "Atleta já inscrito nesta categoria." :
          data.error ?? "Erro ao criar inscrição.";
        setErro(msg);
        return;
      }

      fecharModal();
      setInscricaoCriada({
        numero: data.inscricao.numero ?? null,
        nomeAtleta: form.nomeAtleta,
        cpf: form.cpf.replace(/\D/g, ""),
        email: form.email,
        telefone: form.telefone.replace(/\D/g, ""),
        sexo: form.sexo,
        dataNascimento: form.dataNascimento,
        cidade: form.cidade,
        estado: form.estado,
        tamanhoKit: data.inscricao.tamanhoKit ?? null,
        status: data.inscricao.status ?? "CONFIRMADA",
        criadoEm: data.inscricao.criadoEm ?? new Date().toISOString(),
        categoria: data.inscricao.categoria,
      });
      await fetchDados();
    } catch {
      setErro("Erro de conexão. Tente novamente.");
    } finally {
      setSalvando(false);
    }
  }

  function parseKm(d: string): number {
    return parseFloat(d.replace(',', '.').replace(/[^\d.]/g, '')) || 0;
  }

  const categoriasVisiveis = (evento?.categorias ?? [])
    .filter((c) => parseKm(c.distancia) !== 21)
    .sort((a, b) => {
      const diff = parseKm(a.distancia) - parseKm(b.distancia);
      if (diff !== 0) return diff;
      return a.nome.localeCompare(b.nome, 'pt-BR');
    });
  const kitsEvento = evento?.kits ?? [];

  // ─── Render ────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-[#ed7424]" />
      </div>
    );
  }

  if (!evento) {
    return (
      <div className="text-center py-20 text-slate-400">
        <p>Evento não encontrado ou acesso não autorizado.</p>
        <Link href="/atleta/pdv" className="text-[#ed7424] underline mt-2 block">
          Voltar
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
        <div className="flex items-start gap-4 flex-1 min-w-0">
          <Link
            href="/atleta/pdv"
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors mt-0.5 shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div className="flex-1 min-w-0">
            <h2 className="text-xl font-bold text-slate-900 line-clamp-2">{evento.titulo}</h2>
            <div className="flex flex-wrap gap-2 sm:gap-3 mt-1 text-sm text-slate-400">
              <span className="flex items-center gap-1.5">
                <CalendarDays className="w-3.5 h-3.5" />
                {new Date(evento.dataEvento).toLocaleDateString("pt-BR", { timeZone: "UTC", day: "2-digit", month: "long", year: "numeric" })}
              </span>
              <span className="flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" />
                {evento.cidade} - {evento.estado}
              </span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0 pl-11 sm:pl-0">
          <button
            onClick={gerarRelatorioPdf}
            disabled={gerandoPdf || inscricoes.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-slate-200 text-slate-700 text-sm font-semibold rounded-xl hover:bg-slate-50 transition-colors disabled:opacity-50"
          >
            {gerandoPdf ? (
              <><Loader2 className="w-4 h-4 animate-spin" />Gerando...</>
            ) : (
              <><FileDown className="w-4 h-4" />Gerar Relatório</>
            )}
          </button>
          <button
            onClick={abrirModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white text-sm font-semibold rounded-xl hover:opacity-90 transition-opacity shadow-lg shadow-orange-500/25"
          >
            <Plus className="w-4 h-4" />
            Nova Inscrição
          </button>
        </div>
      </div>

      {/* Lista de inscrições */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        {inscricoes.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <ShoppingCart className="w-12 h-12 text-slate-200 mb-3" />
            <p className="text-slate-500 font-medium">Nenhuma inscrição ainda</p>
            <p className="text-slate-400 text-sm mt-1">Clique em &quot;Nova Inscrição&quot; para começar.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="text-left py-3.5 px-4 text-xs font-semibold text-slate-500 uppercase tracking-wide">#</th>
                  <th className="text-left py-3.5 px-4 text-xs font-semibold text-slate-500 uppercase tracking-wide">Atleta</th>
                  <th className="text-left py-3.5 px-4 text-xs font-semibold text-slate-500 uppercase tracking-wide">Categoria</th>
                  <th className="text-left py-3.5 px-4 text-xs font-semibold text-slate-500 uppercase tracking-wide">Status</th>
                  <th className="text-left py-3.5 px-4 text-xs font-semibold text-slate-500 uppercase tracking-wide">Data</th>
                  <th className="py-3.5 px-4 w-10"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {inscricoes.map((ins) => {
                  const cfg = STATUS_CONFIG[ins.status] ?? { label: ins.status, cls: "bg-slate-100 text-slate-600", icon: Clock };
                  const Icon = cfg.icon;
                  return (
                    <tr key={ins.id} onClick={() => setInscricaoSelecionada(ins)} className="hover:bg-slate-50/50 transition-colors cursor-pointer">
                      <td className="py-3.5 px-4 font-mono text-sm text-slate-500">{ins.numero ?? "—"}</td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-slate-900 text-sm">{ins.nomeAtleta}</p>
                        <p className="text-xs text-slate-400">{ins.email}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="text-sm text-slate-900">{ins.categoria.nome}</p>
                        <p className="text-xs text-slate-400">{ins.categoria.distancia}</p>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-full ${cfg.cls}`}>
                          <Icon className="w-3 h-3" />
                          {cfg.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-400">
                        {new Date(ins.criadoEm).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}
                      </td>
                      <td className="py-3.5 px-4" data-menu-row onClick={e => e.stopPropagation()}>
                        <div className="relative">
                          <button
                            onClick={() => setMenuAberto(menuAberto === ins.id ? null : ins.id)}
                            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>
                          {menuAberto === ins.id && (
                            <div className="absolute right-0 top-full mt-1 w-48 bg-white rounded-xl border border-slate-200 shadow-lg z-50 overflow-hidden">
                              <button
                                onClick={() => { printComprovante(ins); setMenuAberto(null); }}
                                className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 transition-colors"
                              >
                                <Printer className="w-4 h-4 text-slate-400" />
                                Imprimir Comprovante
                              </button>
                            </div>
                          )}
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

      {/* ─── Modal Detalhe Atleta ────────────────────────────────────────────── */}
      {inscricaoSelecionada && (
        <ModalDetalheAtleta
          insc={inscricaoSelecionada}
          onClose={() => setInscricaoSelecionada(null)}
        />
      )}

      {/* ─── Modal Sucesso Inscrição ──────────────────────────────────────────── */}
      {inscricaoCriada && (
        <ModalSucessoInscricao
          inscricao={inscricaoCriada}
          onClose={() => setInscricaoCriada(null)}
          onPrint={() => printComprovante(inscricaoCriada)}
        />
      )}

      {/* ─── Modal Nova Inscrição ─────────────────────────────────────────────── */}
      {showModal && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
          onClick={() => !salvando && fecharModal()}
        >
          <div
            className="bg-white rounded-2xl border border-slate-100 w-full max-w-2xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header sticky */}
            <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <UserPlus className="w-5 h-5 text-[#ed7424]" />
                <h2 className="text-xl font-bold text-slate-900">Criar Inscrição Manual</h2>
              </div>
              <button
                onClick={fecharModal}
                disabled={salvando}
                className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {erro && (
                <div className="flex items-center gap-3 px-4 py-3 bg-red-50 text-red-700 rounded-xl border border-red-100 text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {erro}
                </div>
              )}

              {/* Categoria */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Categoria</label>
                <div ref={categoriaCriarRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setCategoriaCriarAberta((v) => !v)}
                    className={`w-full flex items-center gap-2 px-4 py-2.5 bg-white border rounded-xl text-sm font-medium transition-all ${
                      categoriaCriarAberta
                        ? "border-[#ed7424] ring-1 ring-[#ed7424] text-[#ed7424]"
                        : form.categoriaId
                        ? "border-[#ed7424]/50 text-slate-700"
                        : "border-slate-200 text-slate-700 hover:border-slate-300"
                    }`}
                  >
                    <span className="flex-1 text-left truncate">
                      {form.categoriaId
                        ? categoriasVisiveis.find((c) => c.id === form.categoriaId)?.nome ?? "Selecione uma categoria"
                        : "Selecione uma categoria"}
                    </span>
                    <ChevronDown className={`w-4 h-4 flex-shrink-0 text-slate-400 transition-transform ${categoriaCriarAberta ? "rotate-180" : ""}`} />
                  </button>
                  {categoriaCriarAberta && (
                    <div className="absolute left-0 top-full mt-2 w-full bg-white border border-slate-200 rounded-2xl shadow-xl shadow-slate-200/60 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                      <div className="p-1.5">
                        {categoriasVisiveis.map((cat, idx) => (
                          <div key={cat.id}>
                            {idx > 0 && <div className="mx-3 border-t border-slate-100" />}
                            <button
                              type="button"
                              onClick={() => { setForm((f) => ({ ...f, categoriaId: cat.id })); setCategoriaCriarAberta(false); }}
                              className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors text-left ${
                                form.categoriaId === cat.id
                                  ? "bg-[#ed7424]/10 text-[#ed7424] font-semibold"
                                  : "text-slate-700 hover:bg-slate-50"
                              }`}
                            >
                              {form.categoriaId === cat.id && (
                                <span className="w-1.5 h-1.5 rounded-full bg-[#ed7424] flex-shrink-0" />
                              )}
                              <span className={form.categoriaId === cat.id ? "" : "pl-3.5"}>{cat.nome}</span>
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Kit */}
              {kitsEvento.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Kit <span className="text-slate-400 font-normal text-xs">(opcional)</span>
                  </label>
                  <div ref={kitRef} className="relative">
                    <button
                      type="button"
                      onClick={() => setKitAberto((v) => !v)}
                      className={`w-full flex items-center gap-2 px-4 py-2.5 bg-white border rounded-xl text-sm font-medium transition-all ${
                        kitAberto
                          ? "border-[#ed7424] ring-1 ring-[#ed7424] text-[#ed7424]"
                          : kitSelecionadoId
                          ? "border-[#ed7424]/50 text-slate-700"
                          : "border-slate-200 text-slate-700 hover:border-slate-300"
                      }`}
                    >
                      <span className="flex-1 text-left truncate">
                        {kitSelecionadoId
                          ? kitsEvento.find((k) => k.id === kitSelecionadoId)?.nome
                          : "Selecione um kit (opcional)"}
                      </span>
                      <ChevronDown className={`w-4 h-4 flex-shrink-0 text-slate-400 transition-transform ${kitAberto ? "rotate-180" : ""}`} />
                    </button>
                    {kitAberto && (
                      <div className="absolute left-0 top-full mt-2 w-full bg-white border border-slate-200 rounded-2xl shadow-xl shadow-slate-200/60 z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                        <div className="p-1.5">
                          <button
                            type="button"
                            onClick={() => { setKitSelecionadoId(""); setKitSelecoes({}); setExtrasSelecao({}); setKitAberto(false); }}
                            className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors text-left ${
                              !kitSelecionadoId ? "bg-[#ed7424]/10 text-[#ed7424] font-semibold" : "text-slate-700 hover:bg-slate-50"
                            }`}
                          >
                            {!kitSelecionadoId
                              ? <span className="w-1.5 h-1.5 rounded-full bg-[#ed7424] flex-shrink-0" />
                              : <span className="w-1.5 h-1.5 flex-shrink-0" />}
                            <span className="pl-2">Nenhum kit</span>
                          </button>
                          {kitsEvento.map((kit) => (
                            <div key={kit.id}>
                              <div className="mx-3 border-t border-slate-100" />
                              <button
                                type="button"
                                onClick={() => { setKitSelecionadoId(kit.id); setKitSelecoes({}); setExtrasSelecao(Object.fromEntries(kit.itens.map(i => [i.id, true]))); setKitAberto(false); }}
                                className={`w-full flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm transition-colors text-left ${
                                  kitSelecionadoId === kit.id ? "bg-[#ed7424]/10 text-[#ed7424] font-semibold" : "text-slate-700 hover:bg-slate-50"
                                }`}
                              >
                                {kitSelecionadoId === kit.id
                                  ? <span className="w-1.5 h-1.5 rounded-full bg-[#ed7424] flex-shrink-0" />
                                  : <span className="w-1.5 h-1.5 flex-shrink-0" />}
                                <span className="pl-2">{kit.nome}</span>
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Itens do kit selecionado */}
                  {kitSelecionadoId && (() => {
                    const kit = kitsEvento.find((k) => k.id === kitSelecionadoId)!;
                    return (
                      <div className="mt-2 rounded-xl border border-slate-200 overflow-hidden">
                        {kit.itens.map((item, idx) => {
                          const checked = extrasSelecao[item.id] ?? true;
                          const obrigatorio = !item.isOpcional;
                          return (
                            <div
                              key={item.id}
                              className={`px-4 py-3 transition-colors ${
                                checked ? "bg-white" : "bg-slate-50"
                              } ${idx > 0 ? "border-t border-slate-100" : ""}`}
                            >
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <button
                                    type="button"
                                    disabled={obrigatorio}
                                    onClick={() => { if (!obrigatorio) setExtrasSelecao((s) => ({ ...s, [item.id]: !checked })); }}
                                    className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                                      obrigatorio ? "cursor-not-allowed opacity-70" : "cursor-pointer"
                                    } ${checked ? "bg-[#ed7424]" : "bg-slate-300"}`}
                                  >
                                    <span className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform ${
                                      checked ? "translate-x-4" : "translate-x-0.5"
                                    }`} />
                                  </button>
                                  <span className={`text-sm font-medium truncate transition-colors ${
                                    checked ? "text-slate-800" : "text-slate-400"
                                  }`}>{item.nome}</span>
                                </div>
                                {obrigatorio && (
                                  <span className="text-xs px-2 py-0.5 bg-blue-50 text-blue-600 rounded-full font-medium shrink-0">incluído</span>
                                )}
                                {item.isOpcional && (!item.preco || item.preco === 0) && (
                                  <span className="text-xs px-2 py-0.5 bg-emerald-50 text-emerald-600 rounded-full font-medium shrink-0">gratuito</span>
                                )}
                                {item.isOpcional && item.preco != null && item.preco > 0 && (
                                  <span className="text-xs px-2 py-0.5 bg-amber-50 text-amber-700 rounded-full font-medium shrink-0">
                                    {(item.preco / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                                  </span>
                                )}
                              </div>
                              {checked && item.temTamanhos && (
                                <div className="flex flex-wrap gap-1.5 mt-2.5 ml-11">
                                  {item.tamanhos.map((t) => (
                                    <button
                                      key={t.id}
                                      type="button"
                                      onClick={() => setKitSelecoes((s) => ({ ...s, [item.id]: t.nome }))}
                                      className={`h-8 min-w-[2rem] px-2 rounded-lg text-xs font-semibold border transition-all ${
                                        kitSelecoes[item.id] === t.nome
                                          ? "border-[#ed7424] bg-[#ed7424]/10 text-[#ed7424]"
                                          : "border-slate-200 text-slate-500 hover:border-slate-300 bg-white"
                                      }`}
                                    >{t.nome}</button>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Nome + CPF */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Nome completo</label>
                  <input
                    type="text"
                    value={form.nomeAtleta}
                    onChange={(e) => setForm((f) => ({ ...f, nomeAtleta: e.target.value }))}
                    placeholder="Nome do atleta"
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">CPF</label>
                  <input
                    type="text"
                    value={form.cpf}
                    onChange={(e) => {
                      const masked = mascaraCpf(e.target.value);
                      setForm((f) => ({ ...f, cpf: masked }));
                      const digits = masked.replace(/\D/g, "");
                      if (digits.length < 11) { resetCpfStatus(); }
                      if (digits.length === 11) {
                        buscarPorCpf(digits).then((dados) => {
                          if (dados) setForm((f) => ({
                            ...f,
                            nomeAtleta: dados.nome ?? f.nomeAtleta,
                            dataNascimento: dados.dataNascimento ?? f.dataNascimento,
                            sexo: dados.sexo ?? f.sexo,
                          }));
                        });
                      }
                    }}
                    placeholder="000.000.000-00"
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                  />
                  {cpfStatus !== "idle" && (
                    <div className={`mt-2 flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg ${CPF_STATUS_BADGE[cpfStatus] ?? ""}`}>
                      {cpfStatus === "buscando" && <Loader2 className="w-3 h-3 animate-spin shrink-0" />}
                      <span>{CPF_STATUS_TEXT[cpfStatus]}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Email + Telefone */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">E-mail</label>
                  <input
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                    placeholder="atleta@email.com"
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Telefone</label>
                  <input
                    type="text"
                    value={form.telefone}
                    onChange={(e) => setForm((f) => ({ ...f, telefone: mascaraTel(e.target.value) }))}
                    placeholder="(00) 00000-0000"
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>
              </div>

              {/* Data nascimento + Sexo */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Data de nascimento</label>
                  <input
                    type="date"
                    value={form.dataNascimento}
                    onChange={(e) => setForm((f) => ({ ...f, dataNascimento: e.target.value }))}
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Sexo</label>
                  <select
                    value={form.sexo}
                    onChange={(e) => setForm((f) => ({ ...f, sexo: e.target.value }))}
                    className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424]"
                  >
                    <option value="">Selecione</option>
                    <option value="M">Masculino</option>
                    <option value="F">Feminino</option>
                  </select>
                </div>
              </div>

              {/* Cidade + Estado */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Cidade</label>
                  <input
                    type="text"
                    value={form.cidade}
                    onChange={(e) => setForm((f) => ({ ...f, cidade: e.target.value }))}
                    placeholder="Cidade"
                    className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Estado</label>
                  <select
                    value={form.estado}
                    onChange={(e) => setForm((f) => ({ ...f, estado: e.target.value }))}
                    className="w-full px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424]"
                  >
                    <option value="">Selecione</option>
                    {UFS.map((uf) => (
                      <option key={uf} value={uf}>{uf}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Aviso */}
              <div className="flex items-start gap-3 px-4 py-3 bg-amber-50 rounded-xl border border-amber-100 text-sm text-amber-800">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                <span>A inscrição será criada com status <strong>Confirmada</strong> e valor <strong>R$ 0,00</strong>. O número do peito será gerado automaticamente.</span>
              </div>

              {/* Botões */}
              <div className="flex gap-3 pt-2 border-t border-slate-100">
                <button
                  onClick={fecharModal}
                  disabled={salvando}
                  className="flex-1 px-4 py-3 bg-slate-100 text-slate-700 font-semibold rounded-xl hover:bg-slate-200 transition-colors disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  onClick={salvarInscricao}
                  disabled={salvando}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 bg-[#ed7424] text-white font-semibold rounded-xl hover:bg-[#de5a1a] transition-colors disabled:opacity-60"
                >
                  {salvando ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Criando...
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-4 h-4" />
                      Criar inscrição
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
