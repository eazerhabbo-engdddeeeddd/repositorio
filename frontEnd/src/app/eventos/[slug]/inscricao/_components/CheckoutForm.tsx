"use client";

import { memo, useState } from "react";
import {
  ArrowLeft, AlertCircle, CheckCircle, Loader2, QrCode, CreditCard, Tag, Check, X, ScrollText,
} from "lucide-react";
import { CartaoForm } from "@/components/pagamento/CartaoForm";

function renderComNegrito(text: string): React.ReactNode {
  return text.split(/(\*\*[\s\S]*?\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") && part.length > 4
      ? <strong key={i}>{part.slice(2, -2)}</strong>
      : part
  );
}

export type MetodoPagamento = "PIX" | "CARTAO_CREDITO";

interface CheckoutFormProps {
  pedido: {
    valorFinal: number;
    cupomId: string | null;
  } | null;
  cupomCodigo: string;
  setCupomCodigo: (v: string) => void;
  aplicandoCupom: boolean;
  metodoPag: MetodoPagamento;
  setMetodoPag: (m: MetodoPagamento) => void;
  tokenCartao: string;
  cpfUsuario: string;
  nomeUsuario: string;
  salvando: boolean;
  erroForm: string | null;
  regulamento: string;
  onBack: () => void;
  onAplicarCupom: () => void;
  onRemoverCupom: () => void;
  onCartaoTokenizado: (token: string, parcelas: number) => Promise<void>;
  onFinalizar: () => Promise<void> | void;
}

function formatarPreco(centavos: number): string {
  return `R$ ${(centavos / 100).toFixed(2).replace(".", ",")}`;
}

function CheckoutFormInternal({
  pedido,
  cupomCodigo,
  setCupomCodigo,
  aplicandoCupom,
  metodoPag,
  setMetodoPag,
  tokenCartao,
  cpfUsuario,
  nomeUsuario,
  salvando,
  erroForm,
  regulamento,
  onBack,
  onAplicarCupom,
  onRemoverCupom,
  onCartaoTokenizado,
  onFinalizar,
}: CheckoutFormProps) {
  const [aptoSaude, setAptoSaude] = useState(false);
  const [aceitaRegulamento, setAceitaRegulamento] = useState(false);
  const [modalRegulamento, setModalRegulamento] = useState(false);

  const podePagar = aptoSaude && aceitaRegulamento && !salvando && !(metodoPag === "CARTAO_CREDITO" && !tokenCartao);

  return (
    <>
      {/* Modal Regulamento */}
      {modalRegulamento && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col max-h-[85vh]">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#274BB5]/10 flex items-center justify-center">
                  <ScrollText className="w-4 h-4 text-[#274BB5]" />
                </div>
                <h3 className="text-base font-black text-slate-900">Regulamento do Evento</h3>
              </div>
              <button
                type="button"
                onClick={() => setModalRegulamento(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto flex-1 px-6 py-5">
              <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                {regulamento ? renderComNegrito(regulamento) : "Regulamento não disponível."}
              </p>
            </div>
            <div className="px-6 py-4 border-t border-slate-100 shrink-0">
              <button
                type="button"
                onClick={() => { setAceitaRegulamento(true); setModalRegulamento(false); }}
                className="w-full flex items-center justify-center gap-2 px-5 py-3 bg-[#274BB5] hover:bg-[#163FB8] text-white font-black rounded-xl text-sm transition-colors shadow-md shadow-[#274BB5]/20"
              >
                <Check className="w-4 h-4" strokeWidth={3} /> Li e aceito o regulamento
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="space-y-8 animate-in fade-in slide-in-from-right-8 duration-500">
        <div className="flex items-center gap-5 border-b border-slate-100 pb-6">
          <button
            onClick={onBack}
            className="p-3 bg-white hover:bg-slate-50 text-slate-500 hover:text-slate-900 rounded-2xl border border-slate-200 transition-colors shadow-sm"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <span className="text-[11px] font-black uppercase tracking-[0.2em] text-[#60A5FA] mb-1 block">Pagamento</span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">Finalizar compra</h2>
            <p className="text-sm font-semibold text-slate-500 mt-1">Escolha a forma de pagamento</p>
          </div>
        </div>

        {/* Cupom */}
        <div className="bg-slate-50/80 border border-slate-200 border-dashed rounded-3xl p-6 space-y-4">
          <p className="font-black text-slate-900 text-sm flex items-center gap-2 uppercase tracking-widest">
            <Tag className="w-4 h-4 text-[#274BB5]" /> Possui cupom de desconto?
          </p>
          {pedido?.cupomId ? (
            <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-2xl p-5 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center">
                  <CheckCircle className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <p className="text-sm font-black text-emerald-800">Cupom Aplicado</p>
                  <p className="text-xs font-semibold text-emerald-600">Desconto calculado com sucesso.</p>
                </div>
              </div>
              <button
                onClick={onRemoverCupom}
                className="text-emerald-600 hover:text-red-600 font-bold text-xs uppercase tracking-wider transition-colors px-4 py-2 hover:bg-red-50 rounded-xl"
              >
                Remover
              </button>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                placeholder="Digite seu cupom"
                value={cupomCodigo}
                onChange={e => setCupomCodigo(e.target.value.toUpperCase())}
                className="w-full sm:flex-1 bg-white border border-slate-200 rounded-xl px-5 h-[50px] sm:h-14 sm:py-0 text-sm font-bold placeholder:font-medium placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#274BB5]/20 focus:border-[#274BB5] transition-all uppercase shadow-sm text-center sm:text-left"
              />
              <button
                onClick={onAplicarCupom}
                disabled={aplicandoCupom || !cupomCodigo.trim()}
                className="w-full sm:w-auto px-8 h-[50px] sm:h-14 flex items-center justify-center bg-[#274BB5] hover:bg-[#163FB8] disabled:opacity-50 disabled:bg-slate-300 text-white text-sm font-black rounded-xl transition-all shadow-md shadow-[#274BB5]/20 cursor-pointer disabled:cursor-not-allowed"
              >
                {aplicandoCupom ? <Loader2 className="w-5 h-5 animate-spin" /> : "Aplicar"}
              </button>
            </div>
          )}
        </div>

        {/* Método */}
        <div className="space-y-5">
          <p className="font-black text-slate-900 text-lg uppercase tracking-widest text-[13px]">Como deseja pagar?</p>
          <div className="grid grid-cols-2 gap-4">
            {(["PIX", "CARTAO_CREDITO"] as const).map(m => {
              const ativo = metodoPag === m;
              return (
                <button
                  key={m}
                  onClick={() => setMetodoPag(m)}
                  className={`rounded-[2rem] border-2 p-6 font-bold transition-shadow duration-300 relative overflow-hidden cursor-pointer shadow-sm ${
                    ativo
                      ? "border-[#274BB5] bg-white shadow-[0_8px_30px_rgb(39,75,181,0.12)]"
                      : "border-slate-100 text-slate-500 hover:border-slate-300 bg-white"
                  }`}
                >
                  {ativo && <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[#274BB5] to-[#60A5FA]" />}
                  <div className="flex flex-col items-center gap-3">
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-colors ${
                      ativo ? "bg-[#274BB5] text-white shadow-md" : "bg-slate-50 text-slate-400"
                    }`}>
                      {m === "PIX" ? <QrCode className="w-6 h-6" /> : <CreditCard className="w-6 h-6" />}
                    </div>
                    <span className={`text-sm tracking-wider uppercase ${ativo ? "text-slate-900" : ""}`}>
                      {m === "PIX" ? "PIX" : "Cartão"}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {metodoPag === "CARTAO_CREDITO" && (
            <div className="mt-5 p-6 sm:p-8 bg-white rounded-[2rem] border border-slate-200 shadow-sm animate-in fade-in zoom-in-95 duration-300">
              <CartaoForm
                valorCentavos={pedido?.valorFinal ?? 0}
                cpf={cpfUsuario}
                nomeCompleto={nomeUsuario}
                onSubmit={onCartaoTokenizado}
                onCancel={() => setMetodoPag("PIX")}
              />
            </div>
          )}
        </div>

        {/* Termos obrigatórios */}
        <div className="space-y-3 p-5 bg-slate-50/80 border border-slate-200 rounded-2xl">
          <p className="text-xs font-black text-slate-500 uppercase tracking-widest mb-4">Confirmações obrigatórias</p>

          <label className="flex items-start gap-3 cursor-pointer group">
            <button
              type="button"
              onClick={() => setAptoSaude(v => !v)}
              className={`mt-0.5 w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-all ${
                aptoSaude ? "bg-[#274BB5] border-[#274BB5]" : "border-slate-300 bg-white group-hover:border-[#274BB5]/50"
              }`}
            >
              {aptoSaude && <Check className="w-3 h-3 text-white" strokeWidth={3} />}
            </button>
            <span className="text-sm text-slate-700 leading-snug">
              Declaro que eu ou a pessoa na qual fiz a inscrição está <strong>apto(a) fisicamente e com saúde</strong> para participar deste evento esportivo, sem restrições médicas que impeçam minha participação.
            </span>
          </label>

          <label className="flex items-start gap-3 cursor-pointer group">
            <button
              type="button"
              onClick={() => setAceitaRegulamento(v => !v)}
              className={`mt-0.5 w-5 h-5 rounded-md border-2 flex items-center justify-center shrink-0 transition-all ${
                aceitaRegulamento ? "bg-[#274BB5] border-[#274BB5]" : "border-slate-300 bg-white group-hover:border-[#274BB5]/50"
              }`}
            >
              {aceitaRegulamento && <Check className="w-3 h-3 text-white" strokeWidth={3} />}
            </button>
            <span className="text-sm text-slate-700 leading-snug">
              Li e concordo com o{" "}
              <button
                type="button"
                onClick={() => setModalRegulamento(true)}
                className="font-bold text-[#274BB5] underline underline-offset-2 hover:text-[#163FB8] transition-colors"
              >
                regulamento do evento
              </button>
              .
            </span>
          </label>
        </div>

        {erroForm && (
          <div className="flex items-center gap-3 bg-red-50/50 border border-red-200 rounded-2xl p-4 text-sm font-semibold text-red-600 shadow-sm">
            <AlertCircle className="w-5 h-5 shrink-0" />
            {erroForm}
          </div>
        )}

        <div className="pt-6 mt-8 border-t border-slate-100">
          {(!aptoSaude || !aceitaRegulamento) && (
            <p className="text-xs text-slate-400 font-semibold text-center mb-3">
              Confirme as declarações acima para prosseguir
            </p>
          )}
          <button
            onClick={onFinalizar}
            disabled={!podePagar}
            className="w-full flex items-center justify-center gap-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none disabled:active:scale-100 text-white font-black rounded-2xl py-4 text-lg transition-all shadow-[0_8px_20px_rgb(5,150,105,0.25)] hover:shadow-[0_12px_25px_rgb(5,150,105,0.35)] active:scale-[0.98] outline-none focus:outline-none cursor-pointer disabled:cursor-not-allowed"
          >
            {salvando ? <Loader2 className="w-6 h-6 animate-spin" /> : <>Pagar {formatarPreco(pedido?.valorFinal ?? 0)}</>}
          </button>
        </div>
      </div>
    </>
  );
}

export const CheckoutForm = memo(CheckoutFormInternal);
