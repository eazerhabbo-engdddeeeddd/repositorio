"use client";

import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/api";
import Loading from "@/app/loading";
import { Drawer } from "@/components/admin/Drawer";
import {
  ArrowLeft,
  Headphones,
  Clock,
  CheckCircle2,
  Loader2,
  Phone,
  Mail,
  User,
  MessageSquare,
  RotateCcw,
  Package,
  X,
  XCircle,
  CreditCard,
} from "lucide-react";

// ── Interfaces ──────────────────────────────────────────────
interface Ticket {
  id: string;
  titulo: string;
  mensagem: string;
  status: "ABERTA" | "FINALIZADA" | "ENCERRADA";
  resposta: string | null;
  respondidoEm: string | null;
  reaberturaMensagem: string | null;
  reaberturaEm: string | null;
  criadoEm: string;
  usuario: { id: string; nome: string; email: string; telefone: string | null; cpf: string };
}

interface InscricaoDetalhe {
  id: string;
  numero: number | null;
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
  tamanhoKit: string | null;
  valorInscricao: number;
  valorDesconto: number;
  valorTaxaServico: number;
  valorFinal: number;
  criadoEm: string;
  confirmadaEm: string | null;
  categoria: { id: string; nome: string; distancia: string };
  pagamentos?: Array<{ id: string; status: string; metodoPagamento: string }>;
  kit?: { id: string; nome: string } | null;
  itensKit?: Array<{
    itemKitId: string;
    tamanho: string | null;
    itemKit: { id: string; nome: string; isOpcional: boolean };
  }>;
}

// ── Helpers ──────────────────────────────────────────────────
function formatDate(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value / 100);
}

function formatCPF(cpf: string) {
  return cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
}

function formatFone(phone: string) {
  const d = phone.replace(/\D/g, "");
  if (d.length === 11) return d.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3");
  return d.replace(/(\d{2})(\d{4})(\d{4})/, "($1) $2-$3");
}

function calcularIdade(dataNascimento: string) {
  const hoje = new Date();
  const nasc = new Date(dataNascimento);
  let idade = hoje.getFullYear() - nasc.getFullYear();
  if (hoje.getMonth() < nasc.getMonth() || (hoje.getMonth() === nasc.getMonth() && hoje.getDate() < nasc.getDate())) idade--;
  return idade;
}

function formatMetodoPagamento(metodo: string) {
  const m: Record<string, string> = { PIX: "PIX", CARTAO_CREDITO: "Cartão de Crédito", CARTAO_DEBITO: "Cartão de Débito", BOLETO: "Boleto Bancário" };
  return m[metodo] ?? metodo;
}

function getStatusConfig(insc: InscricaoDetalhe) {
  const { status, pagamentos } = insc;
  const pag = pagamentos?.[0];
  if (status === "CONFIRMADA") return { label: "Confirmada", color: "text-emerald-700", bgColor: "bg-emerald-50", borderColor: "border-emerald-200" };
  if (status === "PENDENTE_PAGAMENTO") return { label: "Pendente", color: "text-yellow-700", bgColor: "bg-yellow-50", borderColor: "border-yellow-200" };
  if (status === "AGUARDANDO_CONFIRMACAO") return { label: "Aguardando", color: "text-blue-700", bgColor: "bg-blue-50", borderColor: "border-blue-200" };
  if (status === "REEMBOLSADA") return { label: "Reembolsada", color: "text-purple-700", bgColor: "bg-purple-50", borderColor: "border-purple-200" };
  if (status === "CANCELADA" || status === "EXPIRADA") {
    if (pag?.metodoPagamento === "PIX" && pag?.status === "EXPIRADO") return { label: "PIX Expirado", color: "text-orange-700", bgColor: "bg-orange-50", borderColor: "border-orange-200" };
    if (pag?.status === "RECUSADO") return { label: "Cartão Recusado", color: "text-red-700", bgColor: "bg-red-50", borderColor: "border-red-200" };
    return { label: "Cancelada", color: "text-red-700", bgColor: "bg-red-50", borderColor: "border-red-200" };
  }
  return { label: status, color: "text-slate-700", bgColor: "bg-slate-50", borderColor: "border-slate-200" };
}

// ── Componente ───────────────────────────────────────────────
export default function AdminSuportePage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;

  const [eventoNome, setEventoNome] = useState("");
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtro, setFiltro] = useState<"ABERTA" | "FINALIZADA" | "ENCERRADA">("ABERTA");
  const [ticketSelecionado, setTicketSelecionado] = useState<Ticket | null>(null);

  // Ações do drawer
  const [resposta, setResposta] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [finalizando, setFinalizando] = useState(false);
  const [encerrando, setEncerrando] = useState(false);
  const [toastMsg, setToastMsg] = useState("");

  // Modal inscrição
  const [inscricaoDetalhe, setInscricaoDetalhe] = useState<InscricaoDetalhe | null>(null);
  const [loadingInscricao, setLoadingInscricao] = useState(false);

  // Reembolso (dentro do modal de inscrição)
  const [modalReembolso, setModalReembolso] = useState<InscricaoDetalhe | null>(null);
  const [motivoReembolso, setMotivoReembolso] = useState("");
  const [reembolsando, setReembolsando] = useState(false);
  const [erroReembolso, setErroReembolso] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 3000);
  };

  const load = useCallback(async () => {
    try {
      const [statsRes, ticketsRes] = await Promise.all([
        apiFetch(`/eventos/admin/${id}/stats`).then((r) => r.json()),
        apiFetch(`/suporte/admin/evento/${id}`).then((r) => r.json()),
      ]);
      setEventoNome(statsRes.evento?.titulo ?? "");
      setTickets(Array.isArray(ticketsRes) ? ticketsRes : []);
    } catch {
      router.push(`/admin/eventos/${id}`);
    } finally {
      setLoading(false);
    }
  }, [id, router]);

  useEffect(() => { load(); }, [load]);

  const ticketsFiltrados = tickets.filter((t) => t.status === filtro);

  function abrirTicket(ticket: Ticket) {
    setTicketSelecionado(ticket);
    setResposta(ticket.resposta ?? "");
  }

  function fecharDrawer() {
    setTicketSelecionado(null);
    setResposta("");
  }

  async function responder() {
    if (!ticketSelecionado || !resposta.trim()) return;
    setSalvando(true);
    try {
      const res = await apiFetch(`/suporte/${ticketSelecionado.id}/responder`, {
        method: "PATCH",
        body: JSON.stringify({ resposta: resposta.trim() }),
      });
      if (!res.ok) throw new Error();
      const updated = await res.json();
      setTickets((prev) =>
        prev.map((t) => t.id === ticketSelecionado.id ? { ...t, resposta: updated.resposta, respondidoEm: updated.respondidoEm } : t)
      );
      setTicketSelecionado((prev) => prev ? { ...prev, resposta: updated.resposta, respondidoEm: updated.respondidoEm } : prev);
      showToast("Resposta enviada!");
    } catch {
      showToast("Erro ao enviar resposta.");
    } finally {
      setSalvando(false);
    }
  }

  async function finalizar() {
    if (!ticketSelecionado) return;
    setFinalizando(true);
    try {
      const res = await apiFetch(`/suporte/${ticketSelecionado.id}/finalizar`, { method: "PATCH" });
      if (!res.ok) throw new Error();
      setTickets((prev) =>
        prev.map((t) => t.id === ticketSelecionado.id ? { ...t, status: "FINALIZADA" } : t)
      );
      fecharDrawer();
      showToast("Ticket finalizado.");
    } catch {
      showToast("Erro ao finalizar.");
    } finally {
      setFinalizando(false);
    }
  }

  async function encerrar() {
    if (!ticketSelecionado) return;
    setEncerrando(true);
    try {
      const res = await apiFetch(`/suporte/${ticketSelecionado.id}/encerrar`, { method: "PATCH" });
      if (!res.ok) throw new Error();
      setTickets((prev) =>
        prev.map((t) => t.id === ticketSelecionado.id ? { ...t, status: "ENCERRADA" } : t)
      );
      fecharDrawer();
      showToast("Assunto encerrado.");
    } catch {
      showToast("Erro ao encerrar.");
    } finally {
      setEncerrando(false);
    }
  }

  async function verInscricao() {
    if (!ticketSelecionado) return;
    setLoadingInscricao(true);
    try {
      const cpf = ticketSelecionado.usuario.cpf.replace(/\D/g, "");
      const res = await apiFetch(`/inscricoes/evento/${id}?busca=${cpf}&limit=5`);
      const data = await res.json();
      const lista: InscricaoDetalhe[] = data.inscricoes ?? data ?? [];
      if (lista.length > 0) {
        setInscricaoDetalhe(lista[0]);
      } else {
        showToast("Inscrição não encontrada.");
      }
    } catch {
      showToast("Erro ao buscar inscrição.");
    } finally {
      setLoadingInscricao(false);
    }
  }

  async function confirmarReembolso() {
    if (!modalReembolso || !motivoReembolso.trim()) return;
    setErroReembolso(null);
    setReembolsando(true);
    try {
      const res = await apiFetch(`/admin/inscricoes/${modalReembolso.id}/reembolso`, {
        method: "PATCH",
        body: JSON.stringify({ motivo: motivoReembolso }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErroReembolso(data.error || "Erro ao processar reembolso.");
        return;
      }
      setModalReembolso(null);
      setMotivoReembolso("");
      setInscricaoDetalhe((prev) => prev ? { ...prev, status: "REEMBOLSADA" } : prev);
      showToast("Reembolso processado!");
    } catch {
      setErroReembolso("Erro de rede. Tente novamente.");
    } finally {
      setReembolsando(false);
    }
  }

  if (loading) return <Loading />;

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <Link href={`/admin/eventos/${id}`} className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 transition-colors">
            <ArrowLeft className="w-4 h-4" />
            {eventoNome || "Evento"}
          </Link>
        </div>

        <h1 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-2">
          <Headphones className="w-5 h-5 text-[#ed7424]" />
          Solicitações de Suporte
        </h1>

        {/* Filtro */}
        <div className="flex gap-2 mb-5 flex-wrap">
          <button
            onClick={() => setFiltro("ABERTA")}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${filtro === "ABERTA" ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"}`}
          >
            Abertas
            {tickets.filter((t) => t.status === "ABERTA").length > 0 && (
              <span className={`ml-2 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${filtro === "ABERTA" ? "bg-[#ed7424] text-white" : "bg-slate-100 text-slate-600"}`}>
                {tickets.filter((t) => t.status === "ABERTA").length}
              </span>
            )}
          </button>
          <button
            onClick={() => setFiltro("FINALIZADA")}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${filtro === "FINALIZADA" ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"}`}
          >
            Finalizadas
          </button>
          <button
            onClick={() => setFiltro("ENCERRADA")}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${filtro === "ENCERRADA" ? "bg-red-600 text-white" : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"}`}
          >
            Encerradas
          </button>
        </div>

        {/* Lista */}
        {ticketsFiltrados.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
            <MessageSquare className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-sm font-semibold text-slate-500">
              {filtro === "ABERTA" ? "Nenhuma solicitação aberta" : filtro === "ENCERRADA" ? "Nenhum assunto encerrado" : "Nenhuma solicitação finalizada"}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {ticketsFiltrados.map((ticket) => {
              const tel = ticket.usuario.telefone?.replace(/\D/g, "") ?? "";
              return (
                <div
                  key={ticket.id}
                  onClick={() => abrirTicket(ticket)}
                  className="bg-white rounded-2xl border border-slate-200 hover:border-[#ed7424] hover:shadow-sm p-5 cursor-pointer transition-all"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="font-semibold text-slate-900 text-sm">{ticket.usuario.nome}</span>
                        <span className="text-slate-300">·</span>
                        <span className="text-sm text-slate-500">{ticket.usuario.email}</span>
                      </div>
                      {ticket.usuario.telefone && (
                        <a
                          href={`https://wa.me/55${tel}?text=Ol%C3%A1%20${encodeURIComponent(ticket.usuario.nome.split(" ")[0])}%2C%20entramos%20em%20contato%20sobre%20sua%20solicita%C3%A7%C3%A3o%20de%20suporte.`}
                          target="_blank" rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1.5 text-xs text-emerald-600 hover:text-emerald-700 font-medium mb-2"
                        >
                          <Phone className="w-3 h-3" />
                          {formatFone(ticket.usuario.telefone)}
                        </a>
                      )}
                      <p className="text-sm font-semibold text-slate-800 truncate">{ticket.titulo}</p>
                      <p className="text-xs text-slate-400 mt-0.5">{formatDate(ticket.criadoEm)}</p>
                      {ticket.reaberturaMensagem && (
                        <span className="inline-flex items-center gap-1 mt-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-600 border border-amber-100">
                          <RotateCcw className="w-2.5 h-2.5" /> Acompanhamento enviado
                        </span>
                      )}
                    </div>
                    <div className="shrink-0">
                      {ticket.status === "ABERTA" ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700">
                          <Clock className="w-2.5 h-2.5" /> ABERTA
                        </span>
                      ) : ticket.status === "ENCERRADA" ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-50 text-red-600">
                          <XCircle className="w-2.5 h-2.5" /> ENCERRADA
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-500">
                          <CheckCircle2 className="w-2.5 h-2.5" /> FINALIZADA
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Toast */}
        {toastMsg && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[200] bg-slate-900 text-white text-sm font-semibold px-5 py-3 rounded-2xl shadow-lg">
            {toastMsg}
          </div>
        )}

        {/* Drawer de detalhe do ticket */}
        <Drawer isOpen={!!ticketSelecionado} onClose={fecharDrawer} title="Solicitação de Suporte">
          {ticketSelecionado && (
            <div className="space-y-5">
              {/* Dados do atleta */}
              <div className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 bg-slate-100 rounded-xl flex items-center justify-center shrink-0">
                      <User className="w-4 h-4 text-slate-500" />
                    </div>
                    <div>
                      <p className="font-bold text-slate-900 text-sm">{ticketSelecionado.usuario.nome}</p>
                      <p className="text-xs text-slate-400">CPF: {ticketSelecionado.usuario.cpf}</p>
                    </div>
                  </div>
                  {ticketSelecionado.status === "ABERTA" ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 shrink-0">
                      <Clock className="w-2.5 h-2.5" /> ABERTA
                    </span>
                  ) : ticketSelecionado.status === "ENCERRADA" ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-50 text-red-600 shrink-0">
                      <XCircle className="w-2.5 h-2.5" /> ENCERRADA
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-500 shrink-0">
                      <CheckCircle2 className="w-2.5 h-2.5" /> FINALIZADA
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                  <a href={`mailto:${ticketSelecionado.usuario.email}`} className="hover:text-slate-900 truncate">{ticketSelecionado.usuario.email}</a>
                </div>
                {ticketSelecionado.usuario.telefone && (
                  <div className="flex items-center gap-2 text-sm text-slate-600">
                    <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                    <a
                      href={`https://wa.me/55${ticketSelecionado.usuario.telefone.replace(/\D/g, "")}?text=Ol%C3%A1%20${encodeURIComponent(ticketSelecionado.usuario.nome.split(" ")[0])}%2C%20entramos%20em%20contato%20sobre%20sua%20solicita%C3%A7%C3%A3o%20de%20suporte.`}
                      target="_blank" rel="noopener noreferrer"
                      className="hover:text-emerald-600 font-medium"
                    >
                      {formatFone(ticketSelecionado.usuario.telefone)}
                    </a>
                  </div>
                )}
              </div>

              {/* Mensagem original */}
              <div>
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">{ticketSelecionado.titulo}</p>
                <div className="bg-slate-50 rounded-xl p-4">
                  <p className="text-sm text-slate-700 whitespace-pre-wrap">{ticketSelecionado.mensagem}</p>
                </div>
                <p className="text-xs text-slate-400 mt-1.5">{formatDate(ticketSelecionado.criadoEm)}</p>
              </div>

              {/* Resposta existente */}
              {ticketSelecionado.resposta && (
                <div className="bg-blue-50 border border-blue-100 rounded-xl p-4">
                  <p className="text-xs font-bold text-blue-500 uppercase tracking-wider mb-1">Sua resposta</p>
                  {ticketSelecionado.respondidoEm && (
                    <p className="text-xs text-blue-400 mb-2">{formatDate(ticketSelecionado.respondidoEm)}</p>
                  )}
                  <p className="text-sm text-slate-700 whitespace-pre-wrap">{ticketSelecionado.resposta}</p>
                </div>
              )}

              {/* Acompanhamento do atleta */}
              {ticketSelecionado.reaberturaMensagem && (
                <div className="bg-amber-50 border border-amber-100 rounded-xl p-4">
                  <div className="flex items-center gap-1.5 mb-1">
                    <RotateCcw className="w-3 h-3 text-amber-500" />
                    <p className="text-xs font-bold text-amber-600 uppercase tracking-wider">Acompanhamento do atleta</p>
                  </div>
                  {ticketSelecionado.reaberturaEm && (
                    <p className="text-xs text-amber-500 mb-2">{formatDate(ticketSelecionado.reaberturaEm)}</p>
                  )}
                  <p className="text-sm text-slate-700 whitespace-pre-wrap">{ticketSelecionado.reaberturaMensagem}</p>
                </div>
              )}

              {/* Campo de resposta */}
              {ticketSelecionado.status === "ABERTA" && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    {ticketSelecionado.resposta ? "Editar resposta" : "Responder"}
                  </label>
                  <textarea
                    value={resposta}
                    onChange={(e) => setResposta(e.target.value)}
                    placeholder="Escreva sua resposta ao atleta..."
                    rows={4}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#ed7424] focus:border-transparent resize-none bg-white"
                  />
                </div>
              )}

              {/* Ações */}
              <div className="flex flex-col gap-2 pt-2">
                <button
                  onClick={verInscricao}
                  disabled={loadingInscricao}
                  className="w-full px-4 py-2.5 text-sm font-semibold border border-slate-200 rounded-xl text-slate-700 hover:bg-slate-50 transition-colors text-left flex items-center gap-2 disabled:opacity-50"
                >
                  {loadingInscricao ? <Loader2 className="w-4 h-4 animate-spin text-slate-400" /> : <User className="w-4 h-4 text-slate-400" />}
                  Ver Inscrição
                </button>
                {ticketSelecionado.status === "ABERTA" && (
                  <>
                    <button
                      onClick={responder}
                      disabled={salvando || !resposta.trim()}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#ed7424] hover:bg-[#de5a1a] rounded-xl transition-colors disabled:opacity-40"
                    >
                      {salvando ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                      Responder
                    </button>
                    <button
                      onClick={finalizar}
                      disabled={finalizando}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 transition-colors disabled:opacity-40"
                    >
                      {finalizando ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                      Finalizar
                    </button>
                    <button
                      onClick={encerrar}
                      disabled={encerrando}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold border border-red-200 rounded-xl text-red-600 hover:bg-red-50 transition-colors disabled:opacity-40"
                    >
                      {encerrando ? <Loader2 className="w-4 h-4 animate-spin" /> : <XCircle className="w-4 h-4" />}
                      Assunto Encerrado
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </Drawer>

        {/* Modal Detalhes da Inscrição */}
        {inscricaoDetalhe && (
          <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-900/50" onClick={() => setInscricaoDetalhe(null)} />
            <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
              {/* Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0">
                <h2 className="text-xl font-bold text-slate-900">Detalhes da Inscrição</h2>
                <button onClick={() => setInscricaoDetalhe(null)} className="p-2 -mr-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-full transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Content */}
              <div className="flex-1 overflow-y-auto p-6 space-y-8">
                {/* Status */}
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-slate-500">Status Atual</span>
                  <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold uppercase tracking-wider rounded-md border ${getStatusConfig(inscricaoDetalhe).borderColor} ${getStatusConfig(inscricaoDetalhe).bgColor} ${getStatusConfig(inscricaoDetalhe).color}`}>
                    {getStatusConfig(inscricaoDetalhe).label}
                  </span>
                </div>

                {/* Atleta */}
                <div className="space-y-4 relative">
                  <div className="absolute -left-6 w-1 h-full bg-blue-500 rounded-r-md opacity-20" />
                  <h3 className="text-sm font-bold tracking-tight text-slate-900 uppercase">Atleta</h3>
                  <div className="grid grid-cols-2 gap-y-4 gap-x-2 text-sm">
                    <div className="col-span-2 sm:col-span-1">
                      <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Nome</span>
                      <span className="text-slate-900 font-semibold">{inscricaoDetalhe.nomeAtleta}</span>
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">CPF</span>
                      <span className="text-slate-900 font-medium font-mono">{formatCPF(inscricaoDetalhe.cpf)}</span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Email</span>
                      <span className="text-slate-900 font-medium">{inscricaoDetalhe.email}</span>
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Whatsapp</span>
                      <div className="flex items-center gap-2">
                        <span className="text-slate-900 font-medium font-mono">{formatFone(inscricaoDetalhe.telefone)}</span>
                        <a href={`https://wa.me/55${inscricaoDetalhe.telefone.replace(/\D/g, "")}`} target="_blank" rel="noopener noreferrer" className="text-green-500 hover:text-green-600 bg-green-50 p-1.5 rounded-md transition-colors">
                          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
                          </svg>
                        </a>
                      </div>
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Sexo</span>
                      <span className="text-slate-900 font-medium">{inscricaoDetalhe.sexo === "M" ? "Masculino" : "Feminino"}</span>
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Nascimento</span>
                      <span className="text-slate-900 font-medium font-mono">
                        {new Date(inscricaoDetalhe.dataNascimento).toLocaleDateString("pt-BR")}
                      </span>
                      {calcularIdade(inscricaoDetalhe.dataNascimento) >= 60 && (
                        <span className="ml-2 text-xs font-bold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">Idoso</span>
                      )}
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Localização</span>
                      <span className="text-slate-900 font-medium">{inscricaoDetalhe.cidade} / {inscricaoDetalhe.estado}</span>
                    </div>
                    {inscricaoDetalhe.equipe && (
                      <div className="col-span-2">
                        <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Equipe</span>
                        <span className="text-slate-900 font-medium">{inscricaoDetalhe.equipe}</span>
                      </div>
                    )}
                    {inscricaoDetalhe.pcd && (
                      <div className="col-span-2">
                        <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">PCD</span>
                        <span className="text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded">Sim</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="h-px w-full bg-slate-200/60" />

                {/* Evento & Ticket */}
                <div className="space-y-4 relative">
                  <div className="absolute -left-6 w-1 h-full bg-[#ed7424] rounded-r-md opacity-30" />
                  <h3 className="text-sm font-bold tracking-tight text-slate-900 uppercase">Evento & Ticket</h3>
                  <div className="grid grid-cols-2 gap-y-4 gap-x-2 text-sm">
                    <div className="col-span-2 sm:col-span-1">
                      <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Nº Inscrição</span>
                      <span className="text-slate-900 font-bold font-mono">#{inscricaoDetalhe.numero || "-"}</span>
                    </div>
                    <div className="col-span-2 sm:col-span-1">
                      <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Categoria</span>
                      <span className="text-slate-900 font-medium">{inscricaoDetalhe.categoria.nome} - {inscricaoDetalhe.categoria.distancia}</span>
                    </div>
                    {inscricaoDetalhe.tamanhoKit && !inscricaoDetalhe.kit && (
                      <div className="col-span-2 sm:col-span-1">
                        <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Tamanho Camisa</span>
                        <span className="text-slate-800 font-bold uppercase">{inscricaoDetalhe.tamanhoKit}</span>
                      </div>
                    )}
                    <div className="col-span-2 sm:col-span-1">
                      <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Criação</span>
                      <span className="text-slate-900 font-medium font-mono">{formatDateTime(inscricaoDetalhe.criadoEm)}</span>
                    </div>
                    {inscricaoDetalhe.confirmadaEm && (
                      <div className="col-span-2 sm:col-span-1">
                        <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Confirmação</span>
                        <span className="text-slate-900 font-medium font-mono">{formatDateTime(inscricaoDetalhe.confirmadaEm)}</span>
                      </div>
                    )}
                    {inscricaoDetalhe.pagamentos?.[0] && (
                      <div className="col-span-2 sm:col-span-1">
                        <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Pagamento via</span>
                        <span className="text-slate-900 font-medium">{formatMetodoPagamento(inscricaoDetalhe.pagamentos[0].metodoPagamento)}</span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Kit */}
                {inscricaoDetalhe.kit && (
                  <>
                    <div className="h-px w-full bg-slate-200/60" />
                    <div className="space-y-4 relative">
                      <div className="absolute -left-6 w-1 h-full bg-amber-500 rounded-r-md opacity-30" />
                      <h3 className="text-sm font-bold tracking-tight text-slate-900 uppercase flex items-center gap-2">
                        <Package className="w-4 h-4 text-amber-500" /> Kit
                      </h3>
                      <div className="space-y-2 text-sm">
                        <div>
                          <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Nome do Kit</span>
                          <span className="text-slate-900 font-semibold">{inscricaoDetalhe.kit.nome}</span>
                        </div>
                        {inscricaoDetalhe.tamanhoKit && (
                          <div>
                            <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-0.5">Tamanho</span>
                            <span className="text-slate-800 font-bold uppercase">{inscricaoDetalhe.tamanhoKit}</span>
                          </div>
                        )}
                        {(inscricaoDetalhe.itensKit ?? []).length > 0 && (
                          <div>
                            <span className="text-xs text-slate-400 font-medium uppercase tracking-wider block mb-1.5">Itens desta inscrição</span>
                            <ul className="space-y-1">
                              {(inscricaoDetalhe.itensKit ?? []).map(entry => (
                                <li key={entry.itemKitId} className="flex items-center gap-2 text-slate-700 text-sm">
                                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${entry.itemKit.isOpcional ? "bg-amber-400" : "bg-orange-500"}`} />
                                  <span>{entry.itemKit.nome}</span>
                                  {entry.tamanho && <span className="text-xs font-bold text-slate-500 uppercase">{entry.tamanho}</span>}
                                  {entry.itemKit.isOpcional && (
                                    <span className="text-[10px] font-semibold text-amber-600 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">Opcional</span>
                                  )}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </div>
                  </>
                )}

                <div className="h-px w-full bg-slate-200/60" />

                {/* Resumo Financeiro */}
                <div className="space-y-4">
                  <h3 className="text-sm font-bold tracking-tight text-slate-900 uppercase">Resumo Financeiro</h3>
                  <div className="bg-white rounded-xl border border-slate-200/60 shadow-sm p-4 space-y-3 font-mono text-sm">
                    <div className="flex justify-between items-center text-slate-500">
                      <span>Inscrição base</span>
                      <span className="text-slate-900">{formatCurrency(inscricaoDetalhe.valorInscricao)}</span>
                    </div>
                    {inscricaoDetalhe.valorDesconto > 0 && (
                      <div className="flex justify-between items-center text-emerald-600">
                        <span>Desconto aplicado</span>
                        <span>-{formatCurrency(inscricaoDetalhe.valorDesconto)}</span>
                      </div>
                    )}
                    {inscricaoDetalhe.valorTaxaServico > 0 && (
                      <div className="flex justify-between items-center text-slate-500">
                        <span>Taxa de serviço</span>
                        <span className="text-slate-700">{formatCurrency(inscricaoDetalhe.valorTaxaServico)}</span>
                      </div>
                    )}
                    <div className="border-t border-dashed border-slate-300 my-2 pt-3 flex justify-between items-center bg-slate-50 -mx-4 px-4 pb-2 rounded-b-lg">
                      <span className="text-slate-900 font-bold uppercase tracking-tight">Valor Final</span>
                      <span className="text-lg font-black text-[#ed7424]">{formatCurrency(inscricaoDetalhe.valorFinal)}</span>
                    </div>
                  </div>
                </div>

                {/* Ações */}
                <div className="pt-2 space-y-2">
                  {inscricaoDetalhe.status !== "CANCELADA" && inscricaoDetalhe.status !== "REEMBOLSADA" && (
                    <button
                      onClick={() => { setErroReembolso(null); setMotivoReembolso(""); setModalReembolso(inscricaoDetalhe); }}
                      className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-red-50 text-red-600 border border-red-200 font-semibold rounded-xl hover:bg-red-100 transition-all font-sans"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
                      </svg>
                      Reembolso
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal Reembolso */}
        {modalReembolso && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-900/50" onClick={() => { setModalReembolso(null); setErroReembolso(null); }} />
            <div className="relative bg-white rounded-2xl border border-slate-100 w-full max-w-md shadow-2xl p-6 space-y-5" onClick={(e) => e.stopPropagation()}>
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900">Confirmar Reembolso</h3>
                <button onClick={() => { setModalReembolso(null); setErroReembolso(null); }} className="p-1.5 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="bg-slate-50 rounded-xl p-4 text-sm text-slate-700">
                <p className="font-semibold">{modalReembolso.nomeAtleta}</p>
                <p className="text-slate-500 mt-0.5">Valor: <span className="font-bold text-slate-900">{formatCurrency(modalReembolso.valorFinal)}</span></p>
              </div>

              {erroReembolso && (
                <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-100 flex items-center gap-2">
                  <XCircle className="w-4 h-4 text-red-500 shrink-0" />
                  <p className="text-sm font-semibold text-red-600">{erroReembolso}</p>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Motivo do reembolso</label>
                <textarea
                  value={motivoReembolso}
                  onChange={(e) => setMotivoReembolso(e.target.value)}
                  placeholder="Descreva o motivo do reembolso..."
                  rows={3}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-red-400 focus:border-transparent resize-none"
                />
              </div>

              <div className="flex gap-3">
                <button
                  onClick={() => { setModalReembolso(null); setErroReembolso(null); }}
                  className="flex-1 px-4 py-2.5 text-sm font-semibold border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={confirmarReembolso}
                  disabled={reembolsando || !motivoReembolso.trim()}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-red-500 hover:bg-red-600 rounded-xl transition-colors disabled:opacity-40"
                >
                  {reembolsando ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  Confirmar Reembolso
                </button>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
