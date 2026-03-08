"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { X, Bell, CheckCircle2, Ticket, CalendarClock, HandHeart, Trophy } from "lucide-react";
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

interface Toast extends Notificacao {
  removendo?: boolean;
}

const TIPO_ICONS: Record<string, React.ReactNode> = {
  BOAS_VINDAS: <HandHeart className="w-5 h-5 text-indigo-500" />,
  EVENTO_ABERTO: <Trophy className="w-5 h-5 text-amber-500" />,
  INSCRICAO_CONFIRMADA: <CheckCircle2 className="w-5 h-5 text-emerald-500" />,
  EVENTO_7_DIAS: <CalendarClock className="w-5 h-5 text-blue-500" />,
  EVENTO_1_DIA: <Bell className="w-5 h-5 text-[#ed7424]" />,
};

const TOAST_DURATION = 6000;

export function NotificacoesToast() {
  const router = useRouter();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const vistoIdsRef = useRef<Set<string>>(new Set());
  const primeiraRef = useRef(true);

  useEffect(() => {
    async function verificar() {
      try {
        const res = await apiFetch("/notificacoes");
        const data = await (res as any).json();
        const notifs: Notificacao[] = data.notificacoes ?? [];
        const naoLidas = notifs.filter((n) => !n.lida);

        if (primeiraRef.current) {
          // Na primeira carga só registra os IDs existentes, não mostra toast
          primeiraRef.current = false;
          naoLidas.forEach((n) => vistoIdsRef.current.add(n.id));
          return;
        }

        // Novas notificações: não lidas e ainda não vistas
        const novas = naoLidas.filter((n) => !vistoIdsRef.current.has(n.id));
        novas.forEach((n) => {
          vistoIdsRef.current.add(n.id);
          mostrarToast(n);
        });
      } catch {
        // silencia erros de rede
      }
    }

    verificar();
    const id = setInterval(verificar, 30000);
    return () => clearInterval(id);
  }, []);

  function mostrarToast(notif: Notificacao) {
    setToasts((prev) => {
      if (prev.find((t) => t.id === notif.id)) return prev;
      return [notif, ...prev].slice(0, 3);
    });

    setTimeout(() => iniciarRemocao(notif.id), TOAST_DURATION);
  }

  function iniciarRemocao(id: string) {
    setToasts((prev) =>
      prev.map((t) => (t.id === id ? { ...t, removendo: true } : t))
    );
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 350);
  }

  async function handleClick(toast: Toast) {
    iniciarRemocao(toast.id);
    try {
      await apiFetch(`/notificacoes/${toast.id}/lida`, { method: "PATCH" });
    } catch { }
    if (toast.linkUrl) {
      router.push(toast.linkUrl);
    }
  }

  function handleFechar(e: React.MouseEvent, id: string) {
    e.stopPropagation();
    iniciarRemocao(id);
  }

  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 sm:top-6 left-4 sm:left-6 z-[9999] flex flex-col gap-3 w-[360px] max-w-[calc(100vw-2rem)] pointer-events-none">
      {toasts.map((toast) => {
        const isRemoving = toast.removendo;
        return (
          <div
            key={toast.id}
            onClick={() => handleClick(toast)}
            className={`
              relative group flex gap-4 p-4 sm:p-5 bg-white/95 backdrop-blur-xl rounded-[24px] shadow-2xl border border-slate-100/80
              pointer-events-auto cursor-pointer select-none overflow-hidden
              transition-all duration-400 ease-[cubic-bezier(0.16,1,0.3,1)]
              ${isRemoving
                ? "opacity-0 -translate-x-full scale-95 blur-sm"
                : "opacity-100 translate-x-0 scale-100 blur-none animate-in slide-in-from-left-8 fade-in"
              }
              hover:shadow-rose-100/50 hover:border-[#ed7424]/30 hover:-translate-y-1
            `}
          >
            {/* Ícone Container */}
            <div className="flex-shrink-0 w-12 h-12 rounded-[16px] flex items-center justify-center border shadow-sm transition-transform duration-300 group-hover:scale-110 bg-slate-50 border-slate-100 relative">
              <div className="absolute inset-0 bg-gradient-to-br from-white/60 to-transparent rounded-[16px] pointer-events-none" />
              {TIPO_ICONS[toast.tipo] ?? <Bell className="w-5 h-5 text-slate-400" />}
            </div>

            {/* Conteúdo */}
            <div className="flex-1 min-w-0 pr-6">
              <p className="text-sm font-extrabold text-slate-900 leading-tight mb-1 line-clamp-1 group-hover:text-[#ed7424] transition-colors">
                {toast.titulo}
              </p>
              <p className="text-xs text-slate-500 font-medium leading-relaxed line-clamp-2">
                {toast.mensagem}
              </p>
              {toast.linkUrl && (
                <p className="text-[11px] font-bold text-[#ed7424] mt-2 group-hover:translate-x-1 transition-transform inline-block">
                  Ver detalhes &rarr;
                </p>
              )}
            </div>

            {/* Botão de Fechar */}
            <button
              onClick={(e) => handleFechar(e, toast.id)}
              className="absolute top-3 right-3 flex-shrink-0 p-1.5 rounded-full text-slate-300 hover:text-slate-600 hover:bg-slate-100/80 transition-all opacity-0 group-hover:opacity-100"
            >
              <X className="w-4 h-4" />
            </button>

            {/* Barra de progresso */}
            <div className="absolute bottom-0 left-0 right-0 h-[4px] bg-slate-50 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#ed7424] to-[#de5a1a] rounded-r-full shadow-sm shadow-orange-500/50"
                style={{
                  animation: `shrink ${TOAST_DURATION}ms linear forwards`,
                }}
              />
            </div>
          </div>
        );
      })}

      <style>{`
        @keyframes shrink {
          from { width: 100%; }
          to { width: 0%; }
        }
      `}</style>
    </div>
  );
}
