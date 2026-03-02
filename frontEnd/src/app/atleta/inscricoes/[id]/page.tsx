"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { apiFetch } from "@/lib/api";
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
    imagemCapa: string | null;
  };
  categoria: {
    id: string;
    nome: string;
    distancia: string;
    genero: string;
  };
  lote: {
    id: string;
    nome: string;
    valor: number;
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
}

export default function DetalhesInscricaoPage() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const [inscricao, setInscricao] = useState<InscricaoDetalhes | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelando, setCancelando] = useState(false);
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

  async function handleCancelar() {
    if (!confirm("Tem certeza que deseja cancelar esta inscrição?")) return;

    setCancelando(true);
    try {
      const response = await apiFetch(`/inscricoes/${params.id}/cancelar`, {
        method: "PUT",
      });

      if (response.ok) {
        alert("Inscrição cancelada com sucesso");
        fetchInscricao();
      } else {
        const data = await response.json();
        alert(data.error || "Erro ao cancelar inscrição");
      }
    } catch (error) {
      alert("Erro ao cancelar inscrição");
    } finally {
      setCancelando(false);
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

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-[#ed7424]" />
      </div>
    );
  }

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

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link
          href="/atleta/inscricoes"
          className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Detalhes da Inscrição</h1>
          <p className="text-slate-500">Inscrição #{inscricao.numero}</p>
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
      <div className={`rounded-2xl border p-6 ${statusConfig.color}`}>
        <div className="flex items-start gap-4">
          <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${statusConfig.color}`}>
            <StatusIcon className={`w-6 h-6 ${statusConfig.iconColor}`} />
          </div>
          <div className="flex-1">
            <h2 className={`text-lg font-bold ${statusConfig.textColor}`}>{statusConfig.label}</h2>
            <p className={`text-sm mt-1 ${statusConfig.textColor} opacity-80`}>{statusConfig.description}</p>
          </div>
        </div>
      </div>

      {/* Botão de pagamento logo abaixo do banner */}
      {inscricao.status === "PENDENTE_PAGAMENTO" && (
        <button
          onClick={handleRealizarPagamento}
          className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold rounded-xl hover:opacity-90 transition-opacity"
        >
          <CreditCard className="w-5 h-5" />
          Realizar Pagamento
        </button>
      )}

      {/* Evento Info */}
      <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden">
        <div className="p-6 border-b border-slate-100">
          <h3 className="text-lg font-bold text-slate-900">Evento</h3>
        </div>
        <div className="p-6">
          <div className="flex flex-col md:flex-row gap-6">
            <div className={`flex-shrink-0 w-24 h-24 rounded-xl flex flex-col items-center justify-center ${isPast ? "bg-slate-200" : "bg-gradient-to-br from-[#ed7424] to-[#de5a1a]"}`}>
              <span className={`text-3xl font-extrabold ${isPast ? "text-slate-500" : "text-white"}`}>
                {new Date(inscricao.evento.dataEvento).getDate().toString().padStart(2, "0")}
              </span>
              <span className={`text-sm font-bold uppercase ${isPast ? "text-slate-400" : "text-white/90"}`}>
                {new Date(inscricao.evento.dataEvento).toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}
              </span>
            </div>
            <div className="flex-1">
              <h4 className="text-xl font-bold text-slate-900 mb-3">{inscricao.evento.titulo}</h4>
              <div className="space-y-2 text-sm text-slate-600">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-slate-400" />
                  <span className="capitalize">{dateInfo.diaSemana}, {dateInfo.completa}</span>
                </div>
                {inscricao.evento.horarioLargada && (
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-slate-400" />
                    <span>Largada às {inscricao.evento.horarioLargada}</span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-slate-400" />
                  <span>{inscricao.evento.localNome} - {inscricao.evento.endereco}, {inscricao.evento.cidade}/{inscricao.evento.estado}</span>
                </div>
              </div>
              <Link
                href={`/eventos/${inscricao.evento.slug}`}
                className="inline-flex items-center gap-1 mt-4 text-sm font-semibold text-[#ed7424] hover:text-[#de5a1a] transition-colors"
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
        <div className="bg-white rounded-2xl border border-slate-100 p-6">
          <h3 className="text-lg font-bold text-slate-900 mb-4">Categoria</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Modalidade</span>
              <span className="font-semibold text-slate-900">{inscricao.categoria.nome}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Distância</span>
              <span className="font-semibold text-slate-900">{inscricao.categoria.distancia}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Gênero</span>
              <span className="font-semibold text-slate-900">{inscricao.categoria.genero}</span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 p-6">
          <h3 className="text-lg font-bold text-slate-900 mb-4">Pagamento</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Lote</span>
              <span className="font-semibold text-slate-900">{inscricao.lote.nome}</span>
            </div>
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
              <span className="text-slate-700 font-medium">Total pago</span>
              <span className="text-xl font-bold text-slate-900">{formatCurrency(inscricao.valorFinal)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Dados do Atleta */}
      <div className="bg-white rounded-2xl border border-slate-100 p-6">
        <h3 className="text-lg font-bold text-slate-900 mb-4">Dados do Atleta</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex items-center gap-3">
            <User className="w-5 h-5 text-slate-400" />
            <div>
              <p className="text-xs text-slate-400">Nome</p>
              <p className="font-medium text-slate-900">{inscricao.nomeAtleta}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Hash className="w-5 h-5 text-slate-400" />
            <div>
              <p className="text-xs text-slate-400">CPF</p>
              <p className="font-medium text-slate-900">{formatCPF(inscricao.cpf)}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Mail className="w-5 h-5 text-slate-400" />
            <div>
              <p className="text-xs text-slate-400">Email</p>
              <p className="font-medium text-slate-900">{inscricao.email}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Phone className="w-5 h-5 text-slate-400" />
            <div>
              <p className="text-xs text-slate-400">Telefone</p>
              <p className="font-medium text-slate-900">{formatPhone(inscricao.telefone)}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <MapPin className="w-5 h-5 text-slate-400" />
            <div>
              <p className="text-xs text-slate-400">Cidade</p>
              <p className="font-medium text-slate-900">{inscricao.cidade}/{inscricao.estado}</p>
            </div>
          </div>
          {inscricao.tamanhoKit && (
            <div className="flex items-center gap-3">
              <Shirt className="w-5 h-5 text-slate-400" />
              <div>
                <p className="text-xs text-slate-400">Tamanho do Kit</p>
                <p className="font-medium text-slate-900">{inscricao.tamanhoKit}</p>
              </div>
            </div>
          )}
          {inscricao.equipe && (
            <div className="flex items-center gap-3">
              <Trophy className="w-5 h-5 text-slate-400" />
              <div>
                <p className="text-xs text-slate-400">Equipe</p>
                <p className="font-medium text-slate-900">{inscricao.equipe}</p>
              </div>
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
      <div className="flex flex-col sm:flex-row gap-4">
        {(inscricao.status === "PENDENTE_PAGAMENTO" || inscricao.status === "AGUARDANDO_CONFIRMACAO") && (
          <button
            onClick={handleCancelar}
            disabled={cancelando}
            className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 bg-white border border-red-200 text-red-600 font-semibold rounded-xl hover:bg-red-50 transition-colors disabled:opacity-50"
          >
            {cancelando ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <XCircle className="w-5 h-5" />
            )}
            {inscricao.status === "PENDENTE_PAGAMENTO" ? "Cancelar Pagamento" : "Cancelar Inscrição"}
          </button>
        )}

        {inscricao.status === "CONFIRMADA" && (
          inscricao.concluidaPeloAtleta ? (
            <div className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 bg-emerald-50 border border-emerald-200 text-emerald-700 font-semibold rounded-xl">
              <CheckCircle className="w-5 h-5" />
              Corrida concluída
            </div>
          ) : (
            <div className="flex-1 flex flex-col gap-1.5">
              <button
                onClick={() => setShowConcluirModal(true)}
                disabled={!podeConcluir || concluindo}
                className={`inline-flex items-center justify-center gap-2 px-6 py-3 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold rounded-xl transition-opacity ${
                  !podeConcluir ? "opacity-40 cursor-not-allowed" : "hover:opacity-90"
                }`}
              >
                {concluindo ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Trophy className="w-5 h-5" />
                )}
                Marcar como concluída
              </button>
              {!podeConcluir && inscricao.evento.horarioLargada && (() => {
                const base = new Date(inscricao.evento.dataEvento);
                const [h, m] = inscricao.evento.horarioLargada.split(':').map(Number);
                // unlock em UTC; exibe no fuso de Brasília (UTC-3)
                const unlockUtc = Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate(), h + 3, m)
                  + 3 * 60 * 60 * 1000;
                const unlockBrasilia = new Date(unlockUtc - 3 * 60 * 60 * 1000); // UTC → UTC-3
                return (
                  <p className="text-xs text-center text-slate-400">
                    Disponível após as {String(unlockBrasilia.getUTCHours()).padStart(2, '0')}:{String(unlockBrasilia.getUTCMinutes()).padStart(2, '0')} (3h após a largada)
                  </p>
                );
              })()}
            </div>
          )
        )}

        <Link
          href="/atleta/inscricoes"
          className="flex-1 inline-flex items-center justify-center gap-2 px-6 py-3 bg-slate-100 text-slate-700 font-semibold rounded-xl hover:bg-slate-200 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
          Voltar
        </Link>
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
