"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";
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

const TIPO_ICONS: Record<string, string> = {
  BOAS_VINDAS: "👋",
  EVENTO_ABERTO: "🏁",
  INSCRICAO_CONFIRMADA: "✅",
  EVENTO_7_DIAS: "📅",
  EVENTO_1_DIA: "🔔",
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
        .catch(() => {});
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
    if (n.linkUrl) {
      setAberto(false);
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
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-xl border border-slate-100 z-50 overflow-hidden">
          {/* Header do painel */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100">
            <span className="text-sm font-bold text-slate-900">Notificações</span>
            {naoLidas > 0 && (
              <button
                onClick={marcarTodasLidas}
                className="text-xs text-[#ed7424] font-semibold hover:underline"
              >
                Marcar todas como lidas
              </button>
            )}
          </div>

          {/* Lista */}
          <div className="max-h-[420px] overflow-y-auto divide-y divide-slate-50">
            {carregando ? (
              <div className="flex items-center justify-center py-12">
                <div className="w-6 h-6 border-2 border-slate-200 border-t-[#ed7424] rounded-full animate-spin" />
              </div>
            ) : notificacoes.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center px-6">
                <Bell className="w-10 h-10 text-slate-200 mb-3" />
                <p className="text-sm font-semibold text-slate-500">Nenhuma notificação ainda</p>
                <p className="text-xs text-slate-400 mt-1">Fique de olho, as novidades aparecem aqui!</p>
              </div>
            ) : (
              notificacoes.map((n) => (
                <div
                  key={n.id}
                  onClick={() => marcarLida(n)}
                  className={`flex gap-3 px-4 py-3.5 cursor-pointer transition-colors ${
                    n.lida
                      ? "bg-white hover:bg-slate-50/60"
                      : "bg-orange-50/40 hover:bg-orange-50/70"
                  }`}
                >
                  {/* Ícone tipo */}
                  <div className="flex-shrink-0 w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-base">
                    {TIPO_ICONS[n.tipo] ?? "🔔"}
                  </div>

                  {/* Conteúdo */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className={`text-xs font-bold leading-tight ${n.lida ? "text-slate-600" : "text-slate-900"}`}>
                        {n.titulo}
                      </p>
                      <span className="text-[10px] text-slate-400 flex-shrink-0 mt-0.5">
                        {tempoRelativo(n.criadoEm)}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 leading-relaxed line-clamp-2">
                      {n.mensagem}
                    </p>
                  </div>

                  {/* Dot não lida */}
                  {!n.lida && (
                    <div className="flex-shrink-0 w-2 h-2 rounded-full bg-[#ed7424] mt-1.5" />
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
