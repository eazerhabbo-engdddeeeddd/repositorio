"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, ShieldCheck, X } from "lucide-react";

interface Tds3ModalProps {
  externalResourceUrl: string;
  creq: string;
  onSuccess: () => void;
  onFailure: () => void;
  onClose: () => void;
}

export default function Tds3Modal({
  externalResourceUrl,
  creq,
  onSuccess,
  onFailure,
  onClose,
}: Tds3ModalProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [carregando, setCarregando] = useState(true);

  // Submete o form para o iframe logo após montar
  useEffect(() => {
    if (formRef.current) {
      formRef.current.submit();
    }
  }, []);

  // Escuta mensagem do iframe quando o challenge termina
  useEffect(() => {
    function handleMessage(event: MessageEvent) {
      try {
        const data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;

        // MercadoPago envia { type: "3DS_COMPLETED", ... } ou similar
        if (data?.type === "3DS_COMPLETED" || data?.status === "COMPLETE") {
          if (data?.result === "SUCCESS" || data?.status === "COMPLETE") {
            onSuccess();
          } else {
            onFailure();
          }
        }
      } catch {
        // Mensagens de outras origens — ignorar silenciosamente
      }
    }

    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [onSuccess, onFailure]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-50 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <p className="font-semibold text-slate-900 text-sm">Autenticação do banco</p>
              <p className="text-xs text-slate-500">Verificação de segurança 3DS</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-slate-100 transition-colors text-slate-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="relative">
          {carregando && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-white z-10 py-12 gap-3">
              <Loader2 className="w-8 h-8 animate-spin text-[#ed7424]" />
              <p className="text-sm text-slate-500">Carregando autenticação...</p>
            </div>
          )}

          {/* Form invisível que envia o creq para o iframe */}
          <form
            ref={formRef}
            method="POST"
            action={externalResourceUrl}
            target="tds3-iframe"
            className="hidden"
          >
            <input type="hidden" name="creq" value={creq} />
          </form>

          <iframe
            name="tds3-iframe"
            title="Autenticação 3DS"
            className="w-full border-0"
            style={{ height: 420 }}
            onLoad={() => setCarregando(false)}
            sandbox="allow-forms allow-scripts allow-same-origin allow-top-navigation"
          />
        </div>

        {/* Footer */}
        <div className="px-6 py-3 bg-slate-50 border-t border-slate-100 text-center">
          <p className="text-xs text-slate-400">
            Esta etapa é solicitada pelo seu banco para proteger sua compra.
          </p>
        </div>
      </div>
    </div>
  );
}
