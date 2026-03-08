"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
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

const TIPO_ICONS: Record<string, string> = {
  BOAS_VINDAS: "👋",
  EVENTO_ABERTO: "🏁",
  INSCRICAO_CONFIRMADA: "✅",
  EVENTO_7_DIAS: "📅",
  EVENTO_1_DIA: "🔔",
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
    } catch {}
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
    <div className="fixed top-4 left-4 z-[9999] flex flex-col gap-2.5 w-[340px] max-w-[calc(100vw-2rem)]">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          onClick={() => handleClick(toast)}
          className={`
            relative flex gap-3 p-4 bg-white rounded-2xl shadow-2xl border border-slate-100
            cursor-pointer select-none overflow-hidden
            transition-all duration-350 ease-out
            ${toast.removendo
              ? "opacity-0 -translate-x-4 scale-95"
              : "opacity-100 translate-x-0 scale-100"
            }
            hover:shadow-[0_8px_32px_rgba(0,0,0,0.12)] hover:border-slate-200
          `}
        >
          {/* Barra lateral laranja */}
          <div className="absolute left-0 top-0 bottom-0 w-1 bg-[#ed7424] rounded-l-2xl" />

          {/* Ícone */}
          <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center text-xl ml-1">
            {TIPO_ICONS[toast.tipo] ?? "🔔"}
          </div>

          {/* Conteúdo */}
          <div className="flex-1 min-w-0 pr-1">
            <p className="text-[13px] font-bold text-slate-900 leading-tight mb-0.5">
              {toast.titulo}
            </p>
            <p className="text-[12px] text-slate-500 leading-relaxed line-clamp-2">
              {toast.mensagem}
            </p>
            {toast.linkUrl && (
              <p className="text-[11px] font-bold text-[#ed7424] mt-1.5">
                Toque para ver →
              </p>
            )}
          </div>

          {/* Fechar */}
          <button
            onClick={(e) => handleFechar(e, toast.id)}
            className="flex-shrink-0 self-start p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>

          {/* Barra de progresso */}
          <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-slate-100 rounded-b-2xl overflow-hidden">
            <div
              className="h-full bg-[#ed7424] rounded-full"
              style={{
                animation: `shrink ${TOAST_DURATION}ms linear forwards`,
              }}
            />
          </div>
        </div>
      ))}

      <style>{`
        @keyframes shrink {
          from { width: 100%; }
          to { width: 0%; }
        }
      `}</style>
    </div>
  );
}
