"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { apiFetch } from "@/lib/api";
import Loading from "@/app/loading";
import { PlusCircle, X, Loader2, MessageCircle, CheckCircle2, Clock, ChevronRight, ChevronDown, XCircle, RotateCcw } from "lucide-react";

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
  evento: { id: string; titulo: string };
}

interface Inscricao {
  id: string;
  evento: { id: string; titulo: string };
  categoria: { nome: string; distancia: string };
  status: string;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", {
    day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

export default function AtletaSuportePage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalAberto, setModalAberto] = useState(false);
  const [ticketDetalhe, setTicketDetalhe] = useState<Ticket | null>(null);

  // Form state nova solicitação
  const [inscricoes, setInscricoes] = useState<Inscricao[]>([]);
  const [eventoIdSelecionado, setEventoIdSelecionado] = useState("");
  const [eventoSelectAberto, setEventoSelectAberto] = useState(false);
  const selectRef = useRef<HTMLDivElement>(null);
  const [titulo, setTitulo] = useState("");
  const [mensagem, setMensagem] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (selectRef.current && !selectRef.current.contains(event.target as Node)) {
        setEventoSelectAberto(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Reabertura
  const [mostraReabertura, setMostraReabertura] = useState(false);
  const [msgReabertura, setMsgReabertura] = useState("");
  const [reabrindo, setReabrindo] = useState(false);
  const [erroReabertura, setErroReabertura] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await apiFetch("/suporte/minhas");
      const data = await res.json();
      setTickets(Array.isArray(data) ? data : []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  function abrirDetalhe(ticket: Ticket) {
    setTicketDetalhe(ticket);
    setMostraReabertura(false);
    setMsgReabertura("");
    setErroReabertura("");
  }

  async function abrirModal() {
    setErro("");
    setEventoIdSelecionado("");
    setEventoSelectAberto(false);
    setTitulo("");
    setMensagem("");
    setModalAberto(true);

    if (inscricoes.length === 0) {
      try {
        const res = await apiFetch("/inscricoes/usuario/minhas");
        const data = await res.json();
        const lista: Inscricao[] = data.inscricoes ?? [];
        const seen = new Set<string>();
        const unicos = lista.filter((i) => {
          if (seen.has(i.evento.id)) return false;
          seen.add(i.evento.id);
          return true;
        });
        setInscricoes(unicos);
      } catch { /* mantém vazio */ }
    }
  }

  async function enviar() {
    setErro("");
    if (!eventoIdSelecionado) { setErro("Selecione o evento."); return; }
    if (titulo.trim().length < 3) { setErro("Título muito curto."); return; }
    if (mensagem.trim().length < 10) { setErro("Mensagem muito curta."); return; }

    setEnviando(true);
    try {
      const res = await apiFetch("/suporte", {
        method: "POST",
        body: JSON.stringify({ eventoId: eventoIdSelecionado, titulo: titulo.trim(), mensagem: mensagem.trim() }),
      });
      if (!res.ok) throw new Error();
      setModalAberto(false);
      await load();
    } catch {
      setErro("Erro ao enviar solicitação. Tente novamente.");
    } finally {
      setEnviando(false);
    }
  }

  async function reabrir() {
    if (!ticketDetalhe || msgReabertura.trim().length < 10) {
      setErroReabertura("Descreva melhor o problema (mínimo 10 caracteres).");
      return;
    }
    setErroReabertura("");
    setReabrindo(true);
    try {
      const res = await apiFetch(`/suporte/${ticketDetalhe.id}/reabrir`, {
        method: "PATCH",
        body: JSON.stringify({ mensagem: msgReabertura.trim() }),
      });
      if (!res.ok) throw new Error();
      const updated = await res.json();
      const updatedTicket: Ticket = {
        ...ticketDetalhe,
        status: updated.status,
        reaberturaMensagem: updated.reaberturaMensagem,
        reaberturaEm: updated.reaberturaEm,
      };
      setTickets((prev) => prev.map((t) => t.id === ticketDetalhe.id ? updatedTicket : t));
      setTicketDetalhe(updatedTicket);
      setMostraReabertura(false);
      setMsgReabertura("");
    } catch {
      setErroReabertura("Erro ao reabrir. Tente novamente.");
    } finally {
      setReabrindo(false);
    }
  }

  if (loading) return <Loading />;

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-xl font-bold text-slate-900">Suporte</h1>
            <p className="text-sm text-slate-500 mt-0.5">Envie solicitações para a organização dos eventos</p>
          </div>
          <button
            onClick={abrirModal}
            className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-700 text-white text-sm font-semibold rounded-xl transition-colors"
          >
            <PlusCircle className="w-4 h-4" />
            Nova Solicitação
          </button>
        </div>

        {/* Lista de tickets */}
        {tickets.length === 0 ? (
          <div className="bg-white/50 backdrop-blur-md rounded-3xl border border-dashed border-slate-300 p-16 flex flex-col items-center justify-center text-center shadow-sm">
            <div className="w-20 h-20 bg-slate-100 rounded-full flex items-center justify-center mb-6 shadow-inner">
              <MessageCircle className="w-10 h-10 text-slate-300" />
            </div>
            <h3 className="text-lg font-bold text-slate-700 mb-2">Sem solicitações no momento</h3>
            <p className="text-sm text-slate-500 max-w-sm leading-relaxed">
              Você ainda não enviou dúvidas ou mensagens para a organização. Se precisar de ajuda com seu evento, é só clicar no botão acima.
            </p>
          </div>
        ) : (
          <div className="grid gap-3">
            {tickets.map((ticket) => (
              <button
                key={ticket.id}
                onClick={() => abrirDetalhe(ticket)}
                className="w-full text-left bg-white rounded-2xl border border-slate-200 hover:border-[#ed7424] hover:shadow-md hover:-translate-y-0.5 p-5 transition-all duration-300 group flex items-center justify-between gap-4"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2.5 mb-2">
                    {ticket.status === "ABERTA" ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-orange-50 text-[#ed7424] border border-orange-100">
                        <Clock className="w-3 h-3" /> Aberta
                      </span>
                    ) : ticket.status === "ENCERRADA" ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-red-50 text-red-500 border border-red-100">
                        <XCircle className="w-3 h-3" /> Encerrada
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-50 text-slate-500 border border-slate-200">
                        <CheckCircle2 className="w-3 h-3" /> Finalizada
                      </span>
                    )}
                    {ticket.resposta && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-600 border border-emerald-100">
                        Respondida
                      </span>
                    )}
                  </div>
                  <h3 className="font-bold text-slate-900 text-base truncate pr-4 group-hover:text-[#ed7424] transition-colors">{ticket.titulo}</h3>
                  <p className="text-xs font-medium text-slate-500 mt-1 flex items-center gap-1.5">
                    {ticket.evento.titulo} <span className="w-1 h-1 rounded-full bg-slate-300" /> {formatDate(ticket.criadoEm)}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-full bg-slate-50 group-hover:bg-orange-50 flex items-center justify-center shrink-0 transition-colors duration-300 border border-transparent group-hover:border-orange-100">
                  <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-[#ed7424]" />
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Modal Nova Solicitação */}
        {modalAberto && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6">
            <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity" onClick={() => setModalAberto(false)} />
            <div className="relative bg-white rounded-3xl shadow-2xl shadow-slate-900/10 w-full max-w-lg overflow-hidden flex flex-col max-h-full">
              <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100 bg-white">
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900 tracking-tight">Nova Solicitação</h3>
                  <p className="text-xs font-medium text-slate-500 mt-0.5">Conte-nos como podemos ajudar você hoje</p>
                </div>
                <button onClick={() => setModalAberto(false)} className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-slate-100 text-slate-400 transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-6 space-y-6 overflow-y-auto">
                <div>
                  <label className="block text-[11px] font-extrabold text-slate-500 uppercase tracking-widest mb-2">Sobre qual evento?</label>
                  <div className="relative" ref={selectRef}>
                    <button
                      type="button"
                      onClick={() => setEventoSelectAberto(!eventoSelectAberto)}
                      className={`w-full text-left px-4 py-3.5 rounded-xl border text-sm transition-all flex items-center justify-between group ${
                        eventoSelectAberto
                          ? "border-[#ed7424] bg-white ring-2 ring-[#ed7424]/20"
                          : "border-slate-200 bg-slate-50/50 hover:bg-white focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#ed7424]/20 focus:border-[#ed7424]"
                      }`}
                    >
                      <span className={`font-semibold ${!eventoIdSelecionado ? "text-slate-400 font-normal" : "text-slate-800"}`}>
                        {eventoIdSelecionado 
                          ? inscricoes.find(i => i.evento.id === eventoIdSelecionado)?.evento.titulo 
                          : "Selecione o evento em questão..."}
                      </span>
                      <ChevronDown className={`w-5 h-5 text-slate-400 transition-transform duration-200 ${eventoSelectAberto ? "rotate-180" : ""}`} />
                    </button>
                    
                    {eventoSelectAberto && (
                      <div className="absolute z-10 w-full mt-2 bg-white border border-slate-100 rounded-xl shadow-xl overflow-hidden py-1 animate-in fade-in slide-in-from-top-2 duration-200">
                        {inscricoes.length === 0 ? (
                          <div className="px-4 py-3 text-sm text-slate-500 text-center">
                            Nenhum evento encontrado
                          </div>
                        ) : (
                          inscricoes.map((i) => (
                            <button
                              key={i.evento.id}
                              type="button"
                              onClick={() => {
                                setEventoIdSelecionado(i.evento.id);
                                setEventoSelectAberto(false);
                                setErro("");
                              }}
                              className={`w-full text-left px-4 py-2.5 text-sm transition-colors hover:bg-orange-50 hover:text-[#ed7424] ${
                                eventoIdSelecionado === i.evento.id 
                                  ? "bg-orange-50 text-[#ed7424] font-bold" 
                                  : "text-slate-700 font-medium"
                              }`}
                            >
                              {i.evento.titulo}
                            </button>
                          ))
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold text-slate-500 uppercase tracking-widest mb-2">Assunto Principal</label>
                  <input
                    type="text"
                    value={titulo}
                    onChange={(e) => setTitulo(e.target.value)}
                    placeholder="Ex: Troca de tamanho de camiseta"
                    maxLength={100}
                    className="w-full px-4 py-3.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-800 bg-slate-50/50 hover:bg-white focus:bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#ed7424]/20 focus:border-[#ed7424] transition-all"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-extrabold text-slate-500 uppercase tracking-widest mb-2">Mensagem Detalhada</label>
                  <textarea
                    value={mensagem}
                    onChange={(e) => setMensagem(e.target.value)}
                    placeholder="Escreva aqui tudo o que a organização precisa saber para resolver seu problema..."
                    rows={5}
                    maxLength={3000}
                    className="w-full px-4 py-3.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-800 bg-slate-50/50 hover:bg-white focus:bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#ed7424]/20 focus:border-[#ed7424] transition-all resize-none"
                  />
                </div>
                {erro && (
                  <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-100 flex items-center gap-3">
                    <XCircle className="w-5 h-5 text-red-500 shrink-0" />
                    <p className="text-sm font-semibold text-red-600">{erro}</p>
                  </div>
                )}
              </div>

              <div className="flex gap-3 px-6 py-5 border-t border-slate-100 bg-slate-50/50">
                <button onClick={() => setModalAberto(false)} className="flex-1 px-4 py-3 text-sm font-bold border border-slate-200 hover:border-slate-300 rounded-xl text-slate-600 bg-white hover:bg-slate-50 transition-all shadow-sm">
                  Cancelar
                </button>
                <button
                  onClick={enviar}
                  disabled={enviando}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-bold text-white bg-[#ed7424] hover:bg-[#de5a1a] rounded-xl transition-all shadow-sm hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {enviando ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                  Confirmar Envio
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Modal Detalhe do Ticket */}
        {ticketDetalhe && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity" onClick={() => setTicketDetalhe(null)} />
            <div className="relative bg-white rounded-3xl shadow-2xl shadow-slate-900/10 w-full max-w-lg max-h-[90vh] overflow-hidden flex flex-col">
              <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100 bg-white">
                <div className="flex items-center gap-2.5">
                  {ticketDetalhe.status === "ABERTA" ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-orange-50 text-[#ed7424] border border-orange-100">
                      <Clock className="w-3 h-3" /> Aberta
                    </span>
                  ) : ticketDetalhe.status === "ENCERRADA" ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-red-50 text-red-500 border border-red-100">
                      <XCircle className="w-3 h-3" /> Encerrada
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-50 text-slate-500 border border-slate-200">
                      <CheckCircle2 className="w-3 h-3" /> Finalizada
                    </span>
                  )}
                </div>
                <button onClick={() => setTicketDetalhe(null)} className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-slate-100 text-slate-400 transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="p-6 space-y-5 overflow-y-auto">
                <div>
                  <p className="text-xs font-semibold text-slate-500 mb-1 flex items-center gap-1.5 uppercase tracking-wider">
                    {ticketDetalhe.evento.titulo} <span className="w-1 h-1 rounded-full bg-slate-300" /> {formatDate(ticketDetalhe.criadoEm)}
                  </p>
                  <h3 className="text-xl font-extrabold text-slate-900 tracking-tight">{ticketDetalhe.titulo}</h3>
                </div>

                {/* Mensagem original */}
                <div className="bg-slate-50/80 border border-slate-100 rounded-2xl p-5 shadow-sm">
                  <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest mb-3">Sua mensagem</p>
                  <p className="text-sm font-medium text-slate-700 whitespace-pre-wrap leading-relaxed">{ticketDetalhe.mensagem}</p>
                </div>

                {/* Resposta da organização */}
                {ticketDetalhe.resposta ? (
                  <div className="bg-emerald-50/50 border border-emerald-100 rounded-2xl p-5 shadow-sm relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/10 rounded-full blur-2xl -mr-10 -mt-10 pointer-events-none" />
                    <p className="text-[10px] font-extrabold text-emerald-600 uppercase tracking-widest mb-1 relative z-10">
                      Resposta da organização
                    </p>
                    {ticketDetalhe.respondidoEm && (
                      <p className="text-[10px] font-semibold text-emerald-400 mb-3 relative z-10">{formatDate(ticketDetalhe.respondidoEm)}</p>
                    )}
                    <p className="text-sm font-medium text-slate-800 whitespace-pre-wrap leading-relaxed relative z-10">{ticketDetalhe.resposta}</p>
                  </div>
                ) : (
                  <div className="bg-orange-50/50 border border-orange-100 border-dashed rounded-2xl p-5 text-center">
                    <p className="text-sm text-orange-700 font-semibold">Aguardando resposta da organização</p>
                    <p className="text-xs text-orange-500/80 font-medium mt-1">Normalmente respondido em até 48h úteis.</p>
                  </div>
                )}

                {/* Mensagem de acompanhamento (reabertura já enviada) */}
                {ticketDetalhe.reaberturaMensagem && (
                  <div className="bg-slate-50/80 border border-slate-200 rounded-2xl p-5 shadow-sm">
                    <p className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest mb-1">Sua mensagem de acompanhamento</p>
                    {ticketDetalhe.reaberturaEm && (
                      <p className="text-[10px] font-semibold text-slate-400 mb-3">{formatDate(ticketDetalhe.reaberturaEm)}</p>
                    )}
                    <p className="text-sm font-medium text-slate-700 whitespace-pre-wrap leading-relaxed">{ticketDetalhe.reaberturaMensagem}</p>
                  </div>
                )}

                {/* Botão "Não resolveu" — aparece sempre que FINALIZADA (não ENCERRADA), independente de já ter contestado antes */}
                {ticketDetalhe.status === "FINALIZADA" && ticketDetalhe.resposta && (
                  <div className="border-t border-slate-100 pt-4">
                    {!mostraReabertura ? (
                      <button
                        onClick={() => setMostraReabertura(true)}
                        className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
                      >
                        <RotateCcw className="w-4 h-4" />
                        Não resolveu minha questão
                      </button>
                    ) : (
                      <div className="space-y-3">
                        <label className="block text-[11px] font-extrabold text-slate-500 uppercase tracking-widest">
                          O que ainda está pendente?
                        </label>
                        <textarea
                          value={msgReabertura}
                          onChange={(e) => setMsgReabertura(e.target.value)}
                          placeholder="Explique o que ainda não foi resolvido..."
                          rows={4}
                          maxLength={3000}
                          className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#ed7424]/20 focus:border-[#ed7424] transition-all resize-none bg-slate-50"
                        />
                        {erroReabertura && (
                          <div className="px-4 py-2.5 rounded-xl bg-red-50 border border-red-100 flex items-center gap-2">
                            <XCircle className="w-4 h-4 text-red-500 shrink-0" />
                            <p className="text-sm font-semibold text-red-600">{erroReabertura}</p>
                          </div>
                        )}
                        <div className="flex gap-2">
                          <button
                            onClick={() => { setMostraReabertura(false); setMsgReabertura(""); setErroReabertura(""); }}
                            className="flex-1 px-4 py-2.5 text-sm font-semibold border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 transition-colors"
                          >
                            Cancelar
                          </button>
                          <button
                            onClick={reabrir}
                            disabled={reabrindo}
                            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-bold text-white bg-[#ed7424] hover:bg-[#de5a1a] rounded-xl transition-colors disabled:opacity-50"
                          >
                            {reabrindo ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
                            Enviar
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
