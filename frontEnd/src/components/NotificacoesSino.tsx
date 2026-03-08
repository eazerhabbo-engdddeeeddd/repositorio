"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCircle2, Ticket, CalendarClock, HandHeart, Trophy } from "lucide-react";
import { apiFetch } from "@/lib/api";

interface Notificacao {
  id: string;
  tipo: string;
  titulo: string;
  mensagem: string;
  lida: boolean;
  criadoEm: string;
  linkUrl: string | null;
}

const TIPO_ICONS: Record<string, React.ReactNode> = {
  BOAS_VINDAS: <HandHeart className="w-5 h-5 text-indigo-500" />,
  EVENTO_ABERTO: <Trophy className="w-5 h-5 text-amber-500" />,
  INSCRICAO_CONFIRMADA: <CheckCircle2 className="w-5 h-5 text-emerald-500" />,
  EVENTO_7_DIAS: <CalendarClock className="w-5 h-5 text-blue-500" />,
  EVENTO_1_DIA: <Bell className="w-5 h-5 text-[#ed7424]" />,
};

function tempoRelativo(data: string) {
  const diff = Date.now() - new Date(data).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `${min}min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d`;
  return new Date(data).toLocaleDateString("pt-BR", { day: "2-digit", month: "short" });
}

export function NotificacoesSino() {
  const router = useRouter();
  const [aberto, setAberto] = useState(false);
  const [notificacoes, setNotificacoes] = useState<Notificacao[]>([]);
  const [naoLidas, setNaoLidas] = useState(0);
  const [carregando, setCarregando] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // Fechar ao clicar fora
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setAberto(false);
      }
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Buscar contagem a cada 30s
  useEffect(() => {
    function buscarContagem() {
      apiFetch("/notificacoes/nao-lidas")
        .then((r: any) => r.json())
        .then((d: any) => setNaoLidas(d.total ?? 0))
        .catch(() => { });
    }
    buscarContagem();
    const id = setInterval(buscarContagem, 30000);
    return () => clearInterval(id);
  }, []);

  function abrirPainel() {
    setAberto((v) => !v);
    if (!aberto) {
      setCarregando(true);
      apiFetch("/notificacoes")
        .then((r: any) => r.json())
        .then((d: any) => setNotificacoes(d.notificacoes ?? []))
        .finally(() => setCarregando(false));
    }
  }

  async function marcarTodasLidas() {
    await apiFetch("/notificacoes/lida-todas", { method: "PATCH" });
    setNotificacoes((prev) => prev.map((n) => ({ ...n, lida: true })));
    setNaoLidas(0);
  }

  async function marcarLida(n: Notificacao) {
    if (!n.lida) {
      await apiFetch(`/notificacoes/${n.id}/lida`, { method: "PATCH" });
      setNotificacoes((prev) =>
        prev.map((x) => (x.id === n.id ? { ...x, lida: true } : x))
      );
      setNaoLidas((prev) => Math.max(0, prev - 1));
    }
    setAberto(false);
    if (n.linkUrl) {
      router.push(n.linkUrl);
    }
  }

  return (
    <div className="relative" ref={ref}>
      {/* Botão sino */}
      <button
        onClick={abrirPainel}
        className="relative p-2 rounded-full hover:bg-slate-100 transition-colors"
        title="Notificações"
      >
        <Bell className="w-5 h-5 text-slate-600" />
        {naoLidas > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] flex items-center justify-center bg-[#ed7424] text-white text-[10px] font-black rounded-full px-1 leading-none">
            {naoLidas > 99 ? "99+" : naoLidas}
          </span>
        )}
      </button>

      {/* Painel dropdown */}
      {aberto && (
        <div className="absolute right-0 mt-3 w-80 sm:w-[420px] bg-white rounded-3xl shadow-2xl shadow-slate-200 border border-slate-100/80 z-50 overflow-hidden animate-in fade-in slide-in-from-top-4 duration-200">

          {/* Header do painel */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-50 bg-slate-50/50">
            <h3 className="text-base font-extrabold text-slate-900 tracking-tight">Notificações</h3>
            {naoLidas > 0 && (
              <button
                onClick={marcarTodasLidas}
                className="text-xs text-[#ed7424] font-bold hover:text-[#de5a1a] transition-colors"
              >
                Marcar todas como lidas
              </button>
            )}
          </div>

          {/* Lista */}
          <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-50 custom-scrollbar">
            {carregando ? (
              <div className="flex flex-col items-center justify-center py-12 px-6">
                <div className="w-8 h-8 rounded-full border-2 border-slate-100 border-t-[#ed7424] animate-spin mb-4" />
                <p className="text-sm text-slate-400 font-medium">Buscando atualizações...</p>
              </div>
            ) : notificacoes.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
                <div className="w-16 h-16 rounded-full bg-slate-50 flex items-center justify-center mb-4 border border-slate-100 shadow-sm">
                  <Bell className="w-8 h-8 text-slate-300" />
                </div>
                <h4 className="text-sm font-bold text-slate-800 mb-1">Tudo limpo por aqui</h4>
                <p className="text-xs text-slate-500 font-medium max-w-[200px]">Você não tem novas notificações no momento.</p>
              </div>
            ) : (
              notificacoes.map((n) => {
                const isUnread = !n.lida;
                return (
                  <div
                    key={n.id}
                    onClick={() => marcarLida(n)}
                    className={`group flex items-start gap-4 px-6 py-4 cursor-pointer transition-all duration-200 ${isUnread
                        ? "bg-orange-50/30 hover:bg-orange-50 hover:shadow-inner"
                        : "bg-white hover:bg-slate-50"
                      }`}
                  >
                    {/* Ícone tipo */}
                    <div className={`flex-shrink-0 w-12 h-12 rounded-2xl flex items-center justify-center shadow-sm border transition-transform duration-300 group-hover:scale-105 ${isUnread
                        ? 'bg-white border-orange-100 shadow-orange-100/50'
                        : 'bg-slate-50 border-slate-100'
                      }`}>
                      {TIPO_ICONS[n.tipo] ?? <Bell className="w-5 h-5 text-slate-400" />}
                    </div>

                    {/* Conteúdo */}
                    <div className="flex-1 min-w-0 pt-0.5">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <p className={`text-sm font-bold leading-tight line-clamp-1 ${isUnread ? "text-slate-900" : "text-slate-700"}`}>
                          {n.titulo}
                        </p>
                        <span className={`text-[10px] whitespace-nowrap font-medium flex-shrink-0 mt-0.5 ${isUnread ? "text-[#ed7424]" : "text-slate-400"}`}>
                          {tempoRelativo(n.criadoEm)}
                        </span>
                      </div>
                      <p className={`text-[13px] leading-snug line-clamp-2 ${isUnread ? "text-slate-600 font-medium" : "text-slate-500"}`}>
                        {n.mensagem}
                      </p>
                    </div>

                    {/* Dot não lida */}
                    {isUnread && (
                      <div className="flex-shrink-0 w-2.5 h-2.5 rounded-full bg-gradient-to-br from-[#ed7424] to-[#de5a1a] shadow-sm shadow-[#ed7424]/40 mt-1.5" />
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Rodapé do painel (opcional mas fica visualmente agradável se tivermos) */}
          {notificacoes.length > 0 && (
            <div className="bg-slate-50/50 border-t border-slate-100 p-2 text-center text-[10px] font-bold text-slate-300 uppercase tracking-widest">
              Fim das notificações
            </div>
          )}
        </div>
      )}
    </div>
  );
}
