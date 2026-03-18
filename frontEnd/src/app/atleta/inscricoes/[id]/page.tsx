"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { apiFetch } from "@/lib/api";
import Loading from "@/app/loading";
import {
  Calendar,
  MapPin,
  Clock,
  ArrowLeft,
  Loader2,
  Ticket,
  User,
  Mail,
  Phone,
  CreditCard,
  CheckCircle,
  XCircle,
  AlertCircle,
  Shirt,
  Trophy,
  Hash,
  FileText,
  Download,
  ExternalLink,
  PartyPopper,
  X,
  QrCode,
  Copy,
  Check,
  Package,
  Printer,
} from "lucide-react";

interface InscricaoDetalhes {
  id: string;
  numero: number;
  status: string;
  nomeAtleta: string;
  cpf: string;
  email: string;
  telefone: string;
  dataNascimento: string;
  sexo: string;
  cidade: string;
  estado: string;
  equipe: string | null;
  pcd: boolean;
  tipoPcd: string | null;
  tamanhoKit: string | null;
  kitRetirado: boolean;
  valorInscricao: number;
  valorDesconto: number;
  valorFinal: number;
  criadoEm: string;
  confirmadaEm: string | null;
  concluidaPeloAtleta: boolean;
  concluidaEm: string | null;
  tempoOficial: string | null;
  colocacaoGeral: number | null;
  colocacaoCategoria: number | null;
  evento: {
    id: string;
    titulo: string;
    slug: string;
    dataEvento: string;
    horarioLargada: string | null;
    localNome: string;
    endereco: string;
    cidade: string;
    estado: string;
    coordenadas: string | null;
    imagemCapa: string | null;
    localRetirada: string | null;
    dataRetiradaInicio: string | null;
    dataRetiradaFim: string | null;
    horarioRetirada: string | null;
    informacoesEntregaKit: string | null;
  };
  categoria: {
    id: string;
    nome: string;
    distancia: string;
    genero: string;
  };
  pagamento?: {
    id: string;
    status: string;
    metodoPagamento: string;
    pixQrCode: string | null;
    pixCopiaECola: string | null;
    boletoUrl: string | null;
  } | null;
  cupom?: {
    id: string;
    codigo: string;
    tipo: string;
    valor: number;
  } | null;
  kit?: {
    id: string;
    nome: string;
    descricao: string | null;
    itens: { id: string; nome: string; descricao: string | null; temTamanhos: boolean }[];
  } | null;
}

export default function DetalhesInscricaoPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [inscricao, setInscricao] = useState<InscricaoDetalhes | null>(null);
  const [loading, setLoading] = useState(true);
  const [concluindo, setConcluindo] = useState(false);
  const [showConcluirModal, setShowConcluirModal] = useState(false);
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);
  const [showPixModal, setShowPixModal] = useState(false);
  const [pixModalData, setPixModalData] = useState<{
    pixQrCodeBase64: string | null;
    pixCopiaECola: string | null;
    pixExpiresEm: string | null;
  } | null>(null);
  const [loadingPix, setLoadingPix] = useState(false);
  const [pixCopiado, setPixCopiado] = useState(false);
  const [tempoRestante, setTempoRestante] = useState<string | null>(null);

  const isNovaInscricao = searchParams.get("nova") === "true";

  useEffect(() => {
    if (params.id) {
      fetchInscricao();
    }
    // Show success message for new inscriptions
    if (isNovaInscricao) {
      setShowSuccessMessage(true);
    }
  }, [params.id, isNovaInscricao]);

  async function fetchInscricao() {
    try {
      const response = await apiFetch(`/inscricoes/${params.id}`);

      if (response.ok) {
        const data = await response.json();
        // Backend retorna pagamentos[] (array), normalizar para pagamento singular
        const raw = data.inscricao;
        setInscricao({
          ...raw,
          pagamento: raw.pagamentos?.[0] ?? null,
        });
      } else if (response.status === 404) {
        router.push("/atleta/inscricoes");
      }
    } catch (error) {
      console.error("Erro ao buscar inscrição:", error);
    } finally {
      setLoading(false);
    }
  }

  async function handleRealizarPagamento() {
    if (!inscricao?.pagamento?.id) return;
    setShowPixModal(true);
    setLoadingPix(true);
    try {
      const res = await apiFetch(`/pagamentos/${inscricao.pagamento.id}`);
      if (res.ok) {
        const data = await res.json();
        setPixModalData({
          pixQrCodeBase64: data.pagamento.pixQrCodeBase64 ?? null,
          pixCopiaECola: data.pagamento.pixCopiaECola ?? null,
          pixExpiresEm: data.pagamento.pixExpiresEm ?? null,
        });
      }
    } catch {
      // silencia erro de rede
    } finally {
      setLoadingPix(false);
    }
  }

  async function copiarCodigoPix() {
    if (!pixModalData?.pixCopiaECola) return;
    await navigator.clipboard.writeText(pixModalData.pixCopiaECola);
    setPixCopiado(true);
    setTimeout(() => setPixCopiado(false), 3000);
  }

  useEffect(() => {
    if (!pixModalData?.pixExpiresEm) return;

    function calcular() {
      const diff = new Date(pixModalData!.pixExpiresEm!).getTime() - Date.now();
      if (diff <= 0) {
        setTempoRestante("Expirado");
        return false;
      }
      const min = Math.floor(diff / 60000);
      const seg = Math.floor((diff % 60000) / 1000);
      setTempoRestante(`${min}:${seg.toString().padStart(2, "0")}`);
      return true;
    }

    if (!calcular()) return;
    const interval = setInterval(() => {
      if (!calcular()) clearInterval(interval);
    }, 1000);

    return () => clearInterval(interval);
  }, [pixModalData?.pixExpiresEm]);

  async function handleConcluir() {
    setShowConcluirModal(false);
    setConcluindo(true);
    try {
      const response = await apiFetch(`/inscricoes/${params.id}/concluir`, { method: "PATCH" });
      if (response.ok) {
        setInscricao((prev) => prev ? { ...prev, concluidaPeloAtleta: true } : prev);
      } else {
        const data = await response.json();
        alert(data.error || "Erro ao marcar corrida como concluída");
      }
    } catch {
      alert("Erro ao marcar corrida como concluída");
    } finally {
      setConcluindo(false);
    }
  }

  function formatDate(dateString: string) {
    const date = new Date(dateString);
    return {
      completa: date.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" }),
      diaSemana: date.toLocaleDateString("pt-BR", { weekday: "long" }),
      hora: date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }),
    };
  }

  function formatCurrency(value: number) {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value / 100);
  }

  function formatCPF(cpf: string) {
    return cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  }

  function formatPhone(phone: string) {
    if (phone.length === 11) {
      return phone.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3");
    }
    return phone.replace(/(\d{2})(\d{4})(\d{4})/, "($1) $2-$3");
  }

  function getStatusConfig(status: string) {
    switch (status) {
      case "CONFIRMADA":
        return {
          label: "Inscrição Confirmada",
          description: "Sua inscrição foi confirmada. Compareça ao evento com documento com foto.",
          color: "bg-emerald-50 border-emerald-200",
          textColor: "text-emerald-700",
          icon: CheckCircle,
          iconColor: "text-emerald-500",
        };
      case "PENDENTE_PAGAMENTO":
        return {
          label: "Aguardando Pagamento",
          description: "Realize o pagamento para confirmar sua inscrição.",
          color: "bg-yellow-50 border-yellow-200",
          textColor: "text-yellow-700",
          icon: CreditCard,
          iconColor: "text-yellow-500",
        };
      case "AGUARDANDO_CONFIRMACAO":
        return {
          label: "Aguardando Confirmação",
          description: "Pagamento recebido. Aguarde a confirmação da organização.",
          color: "bg-blue-50 border-blue-200",
          textColor: "text-blue-700",
          icon: AlertCircle,
          iconColor: "text-blue-500",
        };
      case "CANCELADA":
        return {
          label: "Inscrição Cancelada",
          description: "Esta inscrição foi cancelada.",
          color: "bg-red-50 border-red-200",
          textColor: "text-red-700",
          icon: XCircle,
          iconColor: "text-red-500",
        };
      default:
        return {
          label: status,
          description: "",
          color: "bg-gray-50 border-gray-200",
          textColor: "text-gray-700",
          icon: AlertCircle,
          iconColor: "text-gray-500",
        };
    }
  }

  if (loading) return <Loading />;

  if (!inscricao) {
    return (
      <div className="text-center py-12">
        <Ticket className="w-12 h-12 text-slate-300 mx-auto mb-3" />
        <h3 className="text-lg font-medium text-slate-900 mb-1">Inscrição não encontrada</h3>
        <Link href="/atleta/inscricoes" className="text-[#ed7424] hover:text-[#de5a1a] font-semibold">
          Voltar para minhas inscrições
        </Link>
      </div>
    );
  }

  const statusConfig = getStatusConfig(inscricao.status);
  const StatusIcon = statusConfig.icon;
  const dateInfo = formatDate(inscricao.evento.dataEvento);
  const isPast = new Date(inscricao.evento.dataEvento) < new Date();

  function calcularDisponibilidadeConcluir(dataEvento: string, horarioLargada: string | null): boolean {
    if (!horarioLargada) return true;
    const base = new Date(dataEvento);
    const [h, m] = horarioLargada.split(':').map(Number);
    // horarioLargada é no fuso de Brasília (UTC-3) → converte para UTC somando 3h
    const largadaUtc = Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate(), h + 3, m);
    const unlockUtc = largadaUtc + 3 * 60 * 60 * 1000;
    return Date.now() >= unlockUtc;
  }

  const podeConcluir = calcularDisponibilidadeConcluir(
    inscricao.evento.dataEvento,
    inscricao.evento.horarioLargada
  );

  function handlePrintComprovante() {
    if (!inscricao) return;
    const fmt = (v: number) =>
      v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    const fmtDate = (s: string) =>
      new Date(s).toLocaleDateString("pt-BR", { timeZone: "UTC", day: "2-digit", month: "long", year: "numeric" });
    const fmtDateTime = (s: string) =>
      new Date(s).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

    const statusLabel = (() => {
      switch (inscricao.status) {
        case "CONFIRMADA": return "Confirmada";
        case "PENDENTE_PAGAMENTO": return "Aguardando Pagamento";
        case "AGUARDANDO_CONFIRMACAO": return "Aguardando Confirmação";
        case "CANCELADA": return "Cancelada";
        default: return inscricao.status;
      }
    })();

    const kitSection = inscricao.kit ? `
      <tr><td colspan="2" class="section">KIT</td></tr>
      <tr><td>Kit selecionado</td><td>${inscricao.kit.nome}</td></tr>
      ${inscricao.tamanhoKit ? `<tr><td>Tamanho</td><td>${inscricao.tamanhoKit.toUpperCase()}</td></tr>` : ""}
      ${inscricao.kit.itens.map(i => `<tr><td colspan="2" class="item">• ${i.nome}</td></tr>`).join("")}
    ` : inscricao.tamanhoKit ? `
      <tr><td colspan="2" class="section">KIT</td></tr>
      <tr><td>Tamanho da camisa</td><td>${inscricao.tamanhoKit.toUpperCase()}</td></tr>
    ` : "";

    const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8"/>
  <title>Comprovante de Inscrição #${inscricao.numero}</title>
  <style>
    @page { size: A4; margin: 20mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: Arial, sans-serif; font-size: 13px; color: #1e293b; background: #fff; }
    .header { text-align: center; margin-bottom: 24px; }
    .logo { font-size: 22px; font-weight: 900; color: #ed7424; letter-spacing: -0.5px; }
    .subtitle { font-size: 12px; color: #64748b; margin-top: 2px; }
    .titulo { font-size: 18px; font-weight: bold; margin-top: 16px; color: #0f172a; }
    .numero { font-size: 13px; color: #64748b; margin-top: 4px; }
    .status-badge {
      display: inline-block;
      margin-top: 10px;
      padding: 4px 14px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: bold;
      background: ${inscricao.status === "CONFIRMADA" ? "#dcfce7" : inscricao.status === "CANCELADA" ? "#fee2e2" : "#fef9c3"};
      color: ${inscricao.status === "CONFIRMADA" ? "#166534" : inscricao.status === "CANCELADA" ? "#991b1b" : "#854d0e"};
    }
    .divider { border: none; border-top: 1px solid #e2e8f0; margin: 16px 0; }
    table { width: 100%; border-collapse: collapse; }
    td { padding: 6px 4px; vertical-align: top; }
    td:first-child { color: #64748b; width: 40%; }
    td:last-child { font-weight: 600; color: #0f172a; }
    tr.section td { font-size: 10px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.08em; color: #94a3b8; padding-top: 16px; padding-bottom: 4px; border-bottom: 1px solid #f1f5f9; }
    tr.item td { font-size: 12px; color: #475569; font-weight: normal; }
    .total-row td { font-size: 15px; font-weight: 900; color: #ed7424; border-top: 2px solid #e2e8f0; padding-top: 10px; }
    .footer { margin-top: 32px; text-align: center; font-size: 11px; color: #94a3b8; }
    .footer strong { color: #64748b; }
  </style>
</head>
<body>
  <div class="header">
    <div class="logo">CONTA PASSOS</div>
    <div class="subtitle">contapassos.com.br</div>
    <div class="titulo">${inscricao.evento.titulo}</div>
    <div class="numero">Comprovante de Inscrição</div>
    <div class="status-badge">${statusLabel}</div>
  </div>

  <table>
    <tr><td colspan="2" class="section">EVENTO</td></tr>
    <tr><td>Data</td><td>${fmtDate(inscricao.evento.dataEvento)}</td></tr>
    ${inscricao.evento.horarioLargada ? `<tr><td>Largada</td><td>${inscricao.evento.horarioLargada}</td></tr>` : ""}
    <tr><td>Local</td><td>${inscricao.evento.localNome} — ${inscricao.evento.cidade}/${inscricao.evento.estado}</td></tr>

    <tr><td colspan="2" class="section">INSCRIÇÃO</td></tr>
    <tr><td>Nº Inscrição</td><td>#${inscricao.numero}</td></tr>
    <tr><td>Categoria</td><td>${inscricao.categoria.nome} — ${inscricao.categoria.distancia}</td></tr>
    <tr><td>Gênero</td><td>${inscricao.categoria.genero}</td></tr>
    <tr><td>Inscrito em</td><td>${fmtDateTime(inscricao.criadoEm)}</td></tr>
    ${inscricao.confirmadaEm ? `<tr><td>Confirmado em</td><td>${fmtDateTime(inscricao.confirmadaEm)}</td></tr>` : ""}

    <tr><td colspan="2" class="section">ATLETA</td></tr>
    <tr><td>Nome</td><td>${inscricao.nomeAtleta}</td></tr>
    <tr><td>CPF</td><td>${formatCPF(inscricao.cpf)}</td></tr>
    <tr><td>Email</td><td>${inscricao.email}</td></tr>
    <tr><td>Telefone</td><td>${formatPhone(inscricao.telefone)}</td></tr>
    <tr><td>Cidade/UF</td><td>${inscricao.cidade}/${inscricao.estado}</td></tr>
    ${inscricao.equipe ? `<tr><td>Equipe</td><td>${inscricao.equipe}</td></tr>` : ""}

    ${kitSection}

    <tr><td colspan="2" class="section">FINANCEIRO</td></tr>
    <tr><td>Valor original</td><td>${fmt(inscricao.valorInscricao)}</td></tr>
    ${inscricao.valorDesconto > 0 ? `<tr><td>Desconto</td><td>-${fmt(inscricao.valorDesconto)}</td></tr>` : ""}
    <tr class="total-row"><td>Total pago</td><td>${fmt(inscricao.valorFinal)}</td></tr>
  </table>

  <div class="footer">
    <p>Documento gerado em ${new Date().toLocaleString("pt-BR")}</p>
    <p style="margin-top:4px;">Apresente este comprovante juntamente com documento com foto no dia do evento.</p>
    <p style="margin-top:8px;"><strong>contapassos.com.br</strong></p>
  </div>
</body>
</html>`;

    const win = window.open("", "_blank", "width=800,height=900");
    if (!win) return;
    win.document.write(html);
    win.document.close();
    win.focus();
    setTimeout(() => { win.print(); }, 400);
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 border-b border-slate-100 pb-6 mb-2">
        <Link
          href="/atleta/inscricoes"
          className="hidden sm:flex p-2 -ml-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors mt-1"
        >
          <ArrowLeft className="w-6 h-6" />
        </Link>
        <div>
          <div className="flex items-center gap-2 mb-1 sm:hidden">
            <Link
              href="/atleta/inscricoes"
              className="p-1 -ml-1 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <span className="text-sm font-bold text-slate-500 uppercase tracking-widest">Inscrição #{inscricao.numero}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">Detalhes da Inscrição</h1>
          <p className="hidden sm:block text-base text-slate-500 mt-1">Inscrição #{inscricao.numero}</p>
        </div>
      </div>

      {/* Success Message for New Inscriptions */}
      {showSuccessMessage && (
        <div className="rounded-2xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-green-50 p-6 relative">
          <button
            onClick={() => setShowSuccessMessage(false)}
            className="absolute top-4 right-4 p-1 text-emerald-400 hover:text-emerald-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-100 flex items-center justify-center">
              <PartyPopper className="w-6 h-6 text-emerald-500" />
            </div>
            <div className="flex-1">
              <h2 className="text-lg font-bold text-emerald-700">Inscrição Realizada com Sucesso!</h2>
              <p className="text-sm mt-1 text-emerald-600">
                Sua inscrição foi registrada. Realize o pagamento para garantir sua vaga no evento.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Status Banner */}
      <div className={`flex items-center gap-4 p-5 rounded-2xl bg-white border border-slate-200 shadow-sm`}>
        <div className={`w-1 self-stretch rounded-full flex-shrink-0 ${inscricao.status === "CONFIRMADA" ? "bg-emerald-400" :
            inscricao.status === "PENDENTE_PAGAMENTO" ? "bg-amber-400" :
              inscricao.status === "AGUARDANDO_CONFIRMACAO" ? "bg-blue-400" :
                inscricao.status === "CANCELADA" ? "bg-red-400" : "bg-slate-300"
          }`} />
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${inscricao.status === "CONFIRMADA" ? "bg-emerald-50" :
            inscricao.status === "PENDENTE_PAGAMENTO" ? "bg-amber-50" :
              inscricao.status === "AGUARDANDO_CONFIRMACAO" ? "bg-blue-50" :
                inscricao.status === "CANCELADA" ? "bg-red-50" : "bg-slate-50"
          }`}>
          <StatusIcon className={`w-5 h-5 ${statusConfig.iconColor}`} />
        </div>
        <div className="flex-1 min-w-0">
          <p className={`font-bold text-base ${statusConfig.textColor}`}>{statusConfig.label}</p>
          <p className="text-sm text-slate-500 mt-0.5 leading-snug">{statusConfig.description}</p>
        </div>
      </div>

      {/* Botão de pagamento logo abaixo do banner */}
      {inscricao.status === "PENDENTE_PAGAMENTO" && (
        <button
          onClick={handleRealizarPagamento}
          className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-4 bg-slate-900 hover:bg-slate-800 text-white text-base font-bold rounded-xl shadow-md shadow-slate-900/10 transition-all"
        >
          <CreditCard className="w-5 h-5" />
          Realizar Pagamento via PIX
        </button>
      )}

      {/* Evento Info */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 flex items-center gap-4">
          <div className="w-11 h-11 bg-slate-100 rounded-lg flex items-center justify-center">
            <Calendar className="w-5 h-5 text-slate-600" />
          </div>
          <div>
            <h2 className="font-bold text-slate-900 text-base">Evento</h2>
            <p className="text-sm text-slate-500">Informações da corrida</p>
          </div>
        </div>
        <div className="p-6">
          <div className="flex flex-col md:flex-row gap-6">
            {/* Badge de Data */}
            <div className={`flex-shrink-0 w-20 h-20 rounded-2xl flex flex-col items-center justify-center text-center border-2 ${isPast
                ? "bg-slate-50 border-slate-200"
                : "bg-white border-[#ed7424]/30 shadow-sm shadow-[#ed7424]/10"
              }`}>
              <span className={`text-xs font-bold uppercase tracking-widest mb-0.5 ${isPast ? "text-slate-400" : "text-[#de5a1a]/80"
                }`}>
                {new Date(inscricao.evento.dataEvento).toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}
              </span>
              <span className={`text-4xl font-black leading-none ${isPast ? "text-slate-500" : "text-[#ed7424]"
                }`}>
                {new Date(inscricao.evento.dataEvento).getDate().toString().padStart(2, "0")}
              </span>
            </div>
            <div className="flex-1">
              <h4 className="text-2xl font-black text-slate-900 mb-4">{inscricao.evento.titulo}</h4>
              <div className="space-y-3 text-base text-slate-600 font-medium">
                <div className="flex items-center gap-3">
                  <Calendar className="w-5 h-5 text-slate-400" />
                  <span className="capitalize">{dateInfo.diaSemana}, {dateInfo.completa}</span>
                </div>
                {inscricao.evento.horarioLargada && (
                  <div className="flex items-center gap-3">
                    <Clock className="w-5 h-5 text-slate-400" />
                    <span>Largada às {inscricao.evento.horarioLargada}</span>
                  </div>
                )}
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-slate-400 flex-shrink-0 mt-0.5" />
                  <div className="flex flex-col gap-1">
                    <span className="leading-relaxed">{inscricao.evento.localNome} - {inscricao.evento.endereco}, {inscricao.evento.cidade}/{inscricao.evento.estado}</span>
                    {inscricao.evento.coordenadas && (
                      <a
                        href={inscricao.evento.coordenadas.startsWith("http") ? inscricao.evento.coordenadas : `https://${inscricao.evento.coordenadas}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-bold text-[#ed7424] hover:text-[#de5a1a] transition-colors w-fit"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        Ver no Mapa
                      </a>
                    )}
                  </div>
                </div>
              </div>
              <Link
                href={`/eventos/${inscricao.evento.slug}`}
                className="inline-flex items-center gap-1.5 mt-5 text-sm font-bold text-[#ed7424] hover:text-[#de5a1a] transition-colors"
              >
                Ver página do evento
                <ExternalLink className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Categoria e Lote */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-100 flex items-center gap-4">
            <div className="w-11 h-11 bg-slate-100 rounded-lg flex items-center justify-center">
              <Shirt className="w-5 h-5 text-slate-600" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-base">Categoria</h2>
              <p className="text-sm text-slate-500">Modalidade escolhida</p>
            </div>
          </div>
          <div className="p-6 space-y-4 text-base">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Modalidade</span>
              <span className="font-semibold text-slate-900 text-right">{inscricao.categoria.nome}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Distância</span>
              <span className="font-semibold text-slate-900 text-right">{inscricao.categoria.distancia}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Gênero</span>
              <span className="font-semibold text-slate-900 text-right">{inscricao.categoria.genero}</span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-100 flex items-center gap-4">
            <div className="w-11 h-11 bg-slate-100 rounded-lg flex items-center justify-center">
              <CreditCard className="w-5 h-5 text-slate-600" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-base">Pagamento</h2>
              <p className="text-sm text-slate-500">Resumo financeiro</p>
            </div>
          </div>
          <div className="p-6 space-y-4 text-base">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Valor original</span>
              <span className="font-semibold text-slate-900">{formatCurrency(inscricao.valorInscricao)}</span>
            </div>
            {inscricao.valorDesconto > 0 && (
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Desconto</span>
                <span className="font-semibold text-emerald-600">-{formatCurrency(inscricao.valorDesconto)}</span>
              </div>
            )}
            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <span className="text-slate-700 font-semibold">Total pago</span>
              <span className="text-2xl font-black text-slate-900">{formatCurrency(inscricao.valorFinal)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Kit */}
      {inscricao.kit && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-100 flex items-center gap-4">
            <div className="w-11 h-11 bg-slate-100 rounded-lg flex items-center justify-center">
              <Package className="w-5 h-5 text-slate-600" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900 text-base">Kit</h2>
              <p className="text-sm text-slate-500">Itens incluídos na sua inscrição</p>
            </div>
          </div>
          <div className="p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 text-base">Kit selecionado</span>
              <span className="font-semibold text-slate-900 text-right">{inscricao.kit.nome}</span>
            </div>
            {inscricao.tamanhoKit && (
              <div className="flex items-center justify-between">
                <span className="text-slate-500 text-base">Tamanho</span>
                <span className="font-semibold text-slate-900">{inscricao.tamanhoKit}</span>
              </div>
            )}
            {inscricao.kit.itens.length > 0 && (
              <div className="pt-3 border-t border-slate-100">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Itens do kit</p>
                <ul className="space-y-2">
                  {inscricao.kit.itens.map((item) => (
                    <li key={item.id} className="flex items-center gap-2 text-sm text-slate-700">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#ed7424] flex-shrink-0" />
                      <span className="font-medium">{item.nome}</span>
                      {item.descricao && <span className="text-slate-400">— {item.descricao}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {(inscricao.evento.localRetirada || inscricao.evento.dataRetiradaInicio || inscricao.evento.horarioRetirada || inscricao.evento.informacoesEntregaKit) && (
              <div className="pt-3 border-t border-slate-100">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">Retirada do Kit</p>
                <div className="space-y-2">
                  {inscricao.evento.localRetirada && (
                    <div className="flex items-start gap-2 text-sm text-slate-700">
                      <MapPin className="w-4 h-4 text-[#ed7424] shrink-0 mt-0.5" />
                      <span>{inscricao.evento.localRetirada}</span>
                    </div>
                  )}
                  {(inscricao.evento.dataRetiradaInicio || inscricao.evento.dataRetiradaFim) && (
                    <div className="flex items-start gap-2 text-sm text-slate-700">
                      <Calendar className="w-4 h-4 text-[#ed7424] shrink-0 mt-0.5" />
                      <span>
                        {inscricao.evento.dataRetiradaInicio && new Date(inscricao.evento.dataRetiradaInicio).toLocaleDateString("pt-BR", { timeZone: "UTC", day: "2-digit", month: "long", year: "numeric" })}
                        {inscricao.evento.dataRetiradaInicio && inscricao.evento.dataRetiradaFim && " até "}
                        {inscricao.evento.dataRetiradaFim && new Date(inscricao.evento.dataRetiradaFim).toLocaleDateString("pt-BR", { timeZone: "UTC", day: "2-digit", month: "long", year: "numeric" })}
                      </span>
                    </div>
                  )}
                  {inscricao.evento.horarioRetirada && (
                    <div className="flex items-start gap-2 text-sm text-slate-700">
                      <Clock className="w-4 h-4 text-[#ed7424] shrink-0 mt-0.5" />
                      <span>{inscricao.evento.horarioRetirada}</span>
                    </div>
                  )}
                  {inscricao.evento.informacoesEntregaKit && (
                    <div className="flex items-start gap-2 text-sm text-slate-700">
                      <AlertCircle className="w-4 h-4 text-[#ed7424] shrink-0 mt-0.5" />
                      <span className="whitespace-pre-line">{inscricao.evento.informacoesEntregaKit}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Dados do Atleta */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 flex items-center gap-4">
          <div className="w-11 h-11 bg-slate-100 rounded-lg flex items-center justify-center">
            <User className="w-5 h-5 text-slate-600" />
          </div>
          <div>
            <h2 className="font-bold text-slate-900 text-base">Dados do Atleta</h2>
            <p className="text-sm text-slate-500">Informações do inscrito</p>
          </div>
        </div>
        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6">
          <div className="space-y-1">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <User className="w-3.5 h-3.5" /> Nome
            </p>
            <p className="text-base font-semibold text-slate-900">{inscricao.nomeAtleta}</p>
          </div>
          <div className="space-y-1">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Hash className="w-3.5 h-3.5" /> CPF
            </p>
            <p className="text-base font-semibold text-slate-900">{formatCPF(inscricao.cpf)}</p>
          </div>
          <div className="space-y-1">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5" /> Email
            </p>
            <p className="text-base font-semibold text-slate-900 truncate" title={inscricao.email}>{inscricao.email}</p>
          </div>
          <div className="space-y-1">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5" /> Telefone
            </p>
            <p className="text-base font-semibold text-slate-900">{formatPhone(inscricao.telefone)}</p>
          </div>
          <div className="space-y-1">
            <p className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5" /> Cidade/UF
            </p>
            <p className="text-base font-semibold text-slate-900">{inscricao.cidade}/{inscricao.estado}</p>
          </div>
          {!inscricao.kit && inscricao.tamanhoKit && (
            <div className="space-y-1">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Shirt className="w-3.5 h-3.5" /> Tamanho do Kit
              </p>
              <p className="text-base font-semibold text-slate-900">{inscricao.tamanhoKit}</p>
            </div>
          )}
          {inscricao.equipe && (
            <div className="space-y-1 md:col-span-3">
              <p className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5" /> Equipe
              </p>
              <p className="text-base font-semibold text-slate-900">{inscricao.equipe}</p>
            </div>
          )}
        </div>
      </div>

      {/* Resultados (se houver) */}
      {inscricao.status === "CONFIRMADA" && isPast && (inscricao.tempoOficial || inscricao.colocacaoGeral) && (
        <div className="bg-gradient-to-r from-amber-50 to-yellow-50 rounded-2xl border border-amber-200 p-6">
          <h3 className="text-lg font-bold text-amber-900 mb-4 flex items-center gap-2">
            <Trophy className="w-5 h-5" />
            Resultados
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {inscricao.tempoOficial && (
              <div className="bg-white/50 rounded-xl p-4 text-center">
                <p className="text-xs text-amber-600 mb-1">Tempo Oficial</p>
                <p className="text-2xl font-bold text-amber-900">{inscricao.tempoOficial}</p>
              </div>
            )}
            {inscricao.colocacaoGeral && (
              <div className="bg-white/50 rounded-xl p-4 text-center">
                <p className="text-xs text-amber-600 mb-1">Colocação Geral</p>
                <p className="text-2xl font-bold text-amber-900">{inscricao.colocacaoGeral}º</p>
              </div>
            )}
            {inscricao.colocacaoCategoria && (
              <div className="bg-white/50 rounded-xl p-4 text-center">
                <p className="text-xs text-amber-600 mb-1">Colocação Categoria</p>
                <p className="text-2xl font-bold text-amber-900">{inscricao.colocacaoCategoria}º</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Ações */}
      <div className="space-y-3 pt-4">
        <div className="flex flex-col sm:flex-row gap-2 sm:gap-3">
          <Link
            href="/atleta/inscricoes"
            className="flex-1 inline-flex items-center justify-center gap-2.5 px-6 py-4 bg-white border border-slate-200 text-slate-700 text-base font-bold rounded-xl hover:bg-slate-50 transition-colors shadow-sm order-2 sm:order-1"
          >
            <ArrowLeft className="w-5 h-5" />
            Voltar às inscrições
          </Link>

          {inscricao.status === "CONFIRMADA" && (
            inscricao.concluidaPeloAtleta ? (
              <div className="flex-1 inline-flex items-center justify-center gap-2.5 px-6 py-4 bg-emerald-50 border border-emerald-200 text-emerald-700 text-base font-bold rounded-xl shadow-sm order-1 sm:order-2">
                <CheckCircle className="w-5 h-5" />
                Corrida concluída
              </div>
            ) : (
              <button
                onClick={() => setShowConcluirModal(true)}
                disabled={!podeConcluir || concluindo}
                className={`flex-1 inline-flex items-center justify-center gap-2.5 px-6 py-4 order-1 sm:order-2 ${!podeConcluir
                  ? "bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed"
                  : "bg-slate-900 hover:bg-slate-800 text-white shadow-md shadow-slate-900/10"
                  } text-base font-bold rounded-xl transition-all`}
              >
                {concluindo ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Trophy className="w-5 h-5" />
                )}
                Marcar como concluída
              </button>
            )
          )}
        </div>

        <button
          onClick={handlePrintComprovante}
          className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-3.5 bg-white border border-slate-200 text-slate-600 text-base font-semibold rounded-xl hover:bg-slate-50 transition-colors shadow-sm"
        >
          <Printer className="w-5 h-5" />
          Ver / Imprimir Comprovante
        </button>
      </div>
      {/* Modal Confirmar Conclusão */}
      {showConcluirModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowConcluirModal(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6">
            <div className="flex flex-col items-center text-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-[#ed7424]/15 to-[#ed7424]/5 flex items-center justify-center">
                <Trophy className="w-8 h-8 text-[#ed7424]" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 mb-1">Marcar como concluída?</h3>
                <p className="text-sm text-slate-500 leading-relaxed">
                  Confirme que você participou desta corrida. Essa ação não pode ser desfeita.
                </p>
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setShowConcluirModal(false)}
                className="flex-1 px-4 py-2.5 bg-slate-100 text-slate-700 font-semibold rounded-xl hover:bg-slate-200 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleConcluir}
                className="flex-1 px-4 py-2.5 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold rounded-xl hover:opacity-90 transition-opacity"
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal PIX */}
      {showPixModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={() => setShowPixModal(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-lg font-bold text-slate-900">Pagamento PIX</h3>
              <button
                onClick={() => setShowPixModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {loadingPix ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-[#ed7424]" />
              </div>
            ) : (
              <div className="space-y-4">
                <div className="p-6 bg-slate-50 rounded-xl text-center">
                  {pixModalData?.pixQrCodeBase64 ? (
                    <img
                      src={`data:image/png;base64,${pixModalData.pixQrCodeBase64}`}
                      alt="QR Code PIX"
                      className="w-48 h-48 mx-auto mb-4 rounded-lg"
                    />
                  ) : (
                    <div className="w-48 h-48 mx-auto mb-4 bg-slate-200 rounded-lg flex items-center justify-center">
                      <QrCode className="w-16 h-16 text-slate-400" />
                    </div>
                  )}
                  <p className="text-sm text-slate-600 mb-2">
                    Escaneie o QR Code acima ou copie o código PIX abaixo
                  </p>
                  {tempoRestante && (
                    <p className="text-sm mb-4">
                      Expira em{" "}
                      <span className={`font-semibold ${tempoRestante === "Expirado" ? "text-red-500" : "text-orange-500"}`}>
                        {tempoRestante}
                      </span>
                    </p>
                  )}
                  {pixModalData?.pixCopiaECola && (
                    <div className="relative">
                      <input
                        type="text"
                        readOnly
                        value={pixModalData.pixCopiaECola}
                        className="w-full px-4 py-3 pr-24 bg-white border border-slate-200 rounded-xl text-slate-700 text-sm"
                      />
                      <button
                        onClick={copiarCodigoPix}
                        className="absolute right-2 top-1/2 -translate-y-1/2 px-4 py-1.5 bg-[#ed7424] text-white text-sm font-medium rounded-lg hover:bg-[#de5a1a] transition-colors flex items-center gap-1"
                      >
                        {pixCopiado ? (
                          <><Check className="w-4 h-4" />Copiado!</>
                        ) : (
                          <><Copy className="w-4 h-4" />Copiar</>
                        )}
                      </button>
                    </div>
                  )}
                </div>

                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-3">
                  <Loader2 className="w-5 h-5 text-emerald-600 animate-spin flex-shrink-0 mt-0.5" />
                  <div>
                    <p className="text-emerald-800 font-medium">Aguardando pagamento...</p>
                    <p className="text-emerald-600 text-sm">
                      Após o pagamento, sua inscrição será confirmada automaticamente.
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
