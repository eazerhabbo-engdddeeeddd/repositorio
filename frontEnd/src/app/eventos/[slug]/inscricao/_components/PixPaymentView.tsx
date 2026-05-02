"use client";

import { memo, useState } from "react";
import { Copy, Loader2, QrCode, CheckCircle2 } from "lucide-react";
import { Timer } from "./Timer";

interface PixPagamento {
  pixQrCodeBase64: string | null;
  pixCopiaECola: string | null;
  valor: number;
}

interface PixPaymentViewProps {
  pagamento: PixPagamento;
  expiraEm: string | null;
  onExpire: () => void;
  pixGerando?: boolean;
}

function formatarPreco(centavos: number): string {
  return `R$ ${(centavos / 100).toFixed(2).replace(".", ",")}`;
}

function PixPaymentViewInternal({ pagamento, expiraEm, onExpire, pixGerando }: PixPaymentViewProps) {
  const gerandoQr = pixGerando || (!pagamento.pixQrCodeBase64 && !pagamento.pixCopiaECola);
  const [copiado, setCopiado] = useState(false);

  const handleCopiar = () => {
    if (pagamento.pixCopiaECola) {
      navigator.clipboard.writeText(pagamento.pixCopiaECola);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 5000);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-right-8 duration-500">
      <div className="text-center">
        <div className="w-20 h-20 bg-[#274BB5]/10 rounded-full flex items-center justify-center mx-auto mb-5">
          <QrCode className="w-10 h-10 text-[#274BB5]" />
        </div>
        <h2 className="text-3xl font-black text-slate-900 tracking-tight">Pague com PIX</h2>
        <p className="text-slate-500 font-medium mt-2">
          Valor total: <span className="font-black text-slate-900">{formatarPreco(pagamento.valor)}</span>
        </p>
      </div>

      {gerandoQr && (
        <div className="flex flex-col items-center gap-3 py-8">
          <Loader2 className="w-10 h-10 animate-spin text-[#274BB5]" />
          <p className="text-sm font-semibold text-slate-600 text-center">Gerando seu QR Code PIX…</p>
          <p className="text-xs text-slate-400 text-center">Isso pode levar alguns segundos</p>
        </div>
      )}

      {pagamento.pixQrCodeBase64 && (
        <div className="flex justify-center">
          <div className="bg-white p-4 rounded-[2rem] shadow-[0_8px_30px_rgb(39,75,181,0.12)] border border-slate-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`data:image/png;base64,${pagamento.pixQrCodeBase64}`}
              alt="QR Code PIX"
              className="w-56 h-56 rounded-2xl"
            />
          </div>
        </div>
      )}

      {pagamento.pixCopiaECola && (
        <div className="bg-slate-50 border border-slate-100 rounded-[2rem] p-6 shadow-sm relative overflow-hidden transition-all duration-300">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[#274BB5] to-[#60A5FA]" />
          <p className="text-xs font-black text-[#274BB5] mb-3 uppercase tracking-widest text-center">Copia e Cola</p>
          <div className={`flex items-center gap-3 bg-white border rounded-2xl p-2 pl-4 transition-colors duration-300 ${copiado ? 'border-emerald-200' : 'border-slate-200'}`}>
            <p className="text-xs font-medium text-slate-600 break-all flex-1 font-mono">
              {pagamento.pixCopiaECola.slice(0, 45)}...
            </p>
            <button
              onClick={handleCopiar}
              className={`shrink-0 flex items-center justify-center gap-2 px-4 py-3 text-white rounded-xl transition-all duration-300 font-bold text-xs uppercase tracking-wider cursor-pointer shadow-md ${
                copiado 
                  ? 'bg-emerald-500 hover:bg-emerald-600 shadow-emerald-500/20' 
                  : 'bg-[#274BB5] hover:bg-[#163FB8] shadow-[#274BB5]/20'
              }`}
            >
              {copiado ? <CheckCircle2 className="w-4 h-4 animate-in zoom-in duration-300" /> : <Copy className="w-4 h-4" />} 
              {copiado ? "Copiado" : "Copiar"}
            </button>
          </div>
          
          {copiado && (
            <div className="mt-4 p-4 bg-emerald-50 border border-emerald-100 rounded-2xl flex items-start gap-3 animate-in slide-in-from-top-4 fade-in duration-300">
              <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-emerald-800">Pix copiado com sucesso!</p>
                <p className="text-xs text-emerald-600 mt-1">
                  Abra o aplicativo do seu banco e escolha a opção <span className="font-semibold text-emerald-700">Pix Copia e Cola</span> para finalizar o pagamento.
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {expiraEm && (
        <div className="flex justify-center">
          <Timer expiraEm={expiraEm} onExpire={onExpire} variant="expira-em" />
        </div>
      )}

      {!gerandoQr && (
        <div className="flex items-center justify-center gap-3 text-slate-500 font-medium text-sm pt-4">
          <Loader2 className="w-4 h-4 animate-spin text-[#274BB5]" />
          Aguardando confirmação do pagamento...
        </div>
      )}
    </div>
  );
}

export const PixPaymentView = memo(PixPaymentViewInternal);
