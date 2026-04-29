'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  CreditCard,
  Lock,
  AlertCircle,
  Loader2,
  CheckCircle,
  User,
  Calendar,
  Shield,
} from 'lucide-react';
import {
  loadMercadoPagoSDK,
  getMercadoPagoInstance,
  createCardToken,
  getInstallments,
  getPaymentMethod,
  type CardFormData,
  type Installment,
} from '@/lib/mercadopago';

interface CartaoFormProps {
  valorCentavos: number;
  cpf: string;
  nomeCompleto: string;
  onSubmit: (token: string, parcelas: number) => Promise<void>;
  onCancel: () => void;
  disabled?: boolean;
}

// Nomes puros das bandeiras para renderizar em UI badge
const bandeiras: Record<string, string> = {
  visa: 'VISA',
  master: 'MASTERCARD',
  amex: 'AMEX',
  elo: 'ELO',
  hipercard: 'HIPERCARD',
};

export function CartaoForm({
  valorCentavos,
  cpf,
  nomeCompleto,
  onSubmit,
  onCancel,
  disabled = false,
}: CartaoFormProps) {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sdkReady, setSdkReady] = useState(false);

  // Estado do formulário
  const [cardNumber, setCardNumber] = useState('');
  const [cardholderName, setCardholderName] = useState(nomeCompleto);
  const [expirationMonth, setExpirationMonth] = useState('');
  const [expirationYear, setExpirationYear] = useState('');
  const [securityCode, setSecurityCode] = useState('');
  const [parcelas, setParcelas] = useState(1);

  // Estado das parcelas e bandeira
  const [installments, setInstallments] = useState<Installment[]>([]);
  const [bandeira, setBandeira] = useState<string | null>(null);
  const [loadingInstallments, setLoadingInstallments] = useState(false);

  const valorReais = valorCentavos / 100;

  // Carrega o SDK
  useEffect(() => {
    async function initSDK() {
      try {
        await loadMercadoPagoSDK();
        getMercadoPagoInstance();
        setSdkReady(true);
      } catch (err) {
        setError('Erro ao carregar sistema de pagamento. Tente novamente.');
        console.error(err);
      } finally {
        setLoading(false);
      }
    }

    initSDK();
  }, []);

  // Busca parcelas quando o número do cartão muda
  const fetchInstallments = useCallback(async (bin: string) => {
    if (bin.length < 6) {
      setInstallments([]);
      setBandeira(null);
      return;
    }

    setLoadingInstallments(true);
    try {
      const [installmentsList, paymentMethod] = await Promise.all([
        getInstallments(bin, valorReais),
        getPaymentMethod(bin),
      ]);

      setInstallments(installmentsList);
      setBandeira(paymentMethod);
    } catch (err) {
      console.error('Erro ao buscar parcelas:', err);
    } finally {
      setLoadingInstallments(false);
    }
  }, [valorReais]);

  // Formata número do cartão
  function formatCardNumber(value: string): string {
    const numbers = value.replace(/\D/g, '').slice(0, 16);
    const parts = numbers.match(/.{1,4}/g) || [];
    return parts.join(' ');
  }

  // Valida e atualiza número do cartão
  function handleCardNumberChange(value: string) {
    const formatted = formatCardNumber(value);
    setCardNumber(formatted);

    // Busca parcelas quando tiver 6 dígitos
    const cleanNumber = value.replace(/\D/g, '');
    if (cleanNumber.length >= 6) {
      fetchInstallments(cleanNumber.slice(0, 6));
    } else {
      setInstallments([]);
      setBandeira(null);
    }
  }

  // Formata CVV
  function formatCVV(value: string): string {
    return value.replace(/\D/g, '').slice(0, 4);
  }

  // Valida formulário
  function validateForm(): boolean {
    const cleanNumber = cardNumber.replace(/\D/g, '');

    if (cleanNumber.length < 13 || cleanNumber.length > 19) {
      setError('Número do cartão inválido');
      return false;
    }

    if (!cardholderName.trim() || cardholderName.length < 3) {
      setError('Nome do titular inválido');
      return false;
    }

    if (!expirationMonth || !expirationYear) {
      setError('Data de validade inválida');
      return false;
    }

    const month = parseInt(expirationMonth);
    const year = parseInt(expirationYear);
    const now = new Date();
    const currentMonth = now.getMonth() + 1;
    const currentYear = now.getFullYear() % 100;

    if (year < currentYear || (year === currentYear && month < currentMonth)) {
      setError('Cartão expirado');
      return false;
    }

    if (securityCode.length < 3) {
      setError('Código de segurança inválido');
      return false;
    }

    return true;
  }

  // Submete o formulário
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!sdkReady) {
      setError('Sistema de pagamento não está pronto. Aguarde.');
      return;
    }

    if (!validateForm()) {
      return;
    }

    setSubmitting(true);

    try {
      // Cria o token do cartão (dados do cartão vão direto para o MP)
      const cardData: CardFormData = {
        cardNumber: cardNumber.replace(/\D/g, ''),
        cardholderName: cardholderName.toUpperCase(),
        expirationMonth,
        expirationYear: `20${expirationYear}`,
        securityCode,
        identificationType: 'CPF',
        identificationNumber: cpf,
      };

      const token = await createCardToken(cardData);

      // Envia apenas o token para o backend (NUNCA os dados do cartão)
      await onSubmit(token.id, parcelas);

    } catch (err: any) {
      setError(err.message || 'Erro ao processar pagamento');
    } finally {
      setSubmitting(false);
    }
  }

  function formatCurrency(value: number) {
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(value);
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <Loader2 className="w-8 h-8 animate-spin text-[#274BB5] mb-4" />
        <p className="text-slate-600">Carregando sistema de pagamento...</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Aviso de segurança */}
      <div className="flex items-start gap-4 p-5 bg-emerald-50/50 rounded-2xl border border-emerald-100/50">
        <div className="w-10 h-10 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
          <Shield className="w-5 h-5 text-emerald-600" />
        </div>
        <div>
          <p className="font-bold text-slate-800 mb-1 leading-snug">Pagamento 100% seguro</p>
          <p className="text-sm text-slate-600 leading-relaxed">
            Seus dados são criptografados e enviados diretamente para a operadora do cartão.
          </p>
        </div>
      </div>

      {/* Erro */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
          <p className="text-red-700 text-sm">{error}</p>
        </div>
      )}

      {/* Número do Cartão */}
      <div>
        <label className="block text-[11px] font-extrabold text-slate-400 uppercase tracking-widest mb-2">
          Número do Cartão
        </label>
        <div className="relative">
          <CreditCard strokeWidth={1.5} className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text"
            inputMode="numeric"
            value={cardNumber}
            onChange={(e) => handleCardNumberChange(e.target.value)}
            placeholder="0000 0000 0000 0000"
            className="w-full pl-12 pr-24 h-[50px] appearance-none bg-white border border-slate-200 rounded-xl text-slate-900 font-medium placeholder-slate-300 focus:outline-none focus:border-[#274BB5] focus:ring-2 focus:ring-[#274BB5]/20 transition-all"
            disabled={disabled || submitting}
            autoComplete="cc-number"
          />
          {bandeira && (
            <div className="absolute right-3 top-1/2 -translate-y-1/2">
              <span className="px-2.5 py-1 bg-slate-100 border border-slate-200 text-slate-600 text-[10px] font-extrabold tracking-wider uppercase rounded-md shadow-sm">
                {bandeiras[bandeira] || bandeira}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Nome do Titular */}
      <div>
        <label className="block text-[11px] font-extrabold text-slate-400 uppercase tracking-widest mb-2">
          Nome do Titular (Como no cartão)
        </label>
        <div className="relative">
          <User strokeWidth={1.5} className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text"
            value={cardholderName}
            onChange={(e) => setCardholderName(e.target.value.toUpperCase())}
            placeholder="NOME COMPLETO"
            className="w-full pl-12 pr-4 h-[50px] appearance-none bg-white border border-slate-200 rounded-xl text-slate-900 font-medium placeholder-slate-300 focus:outline-none focus:border-[#274BB5] focus:ring-2 focus:ring-[#274BB5]/20 uppercase transition-all"
            disabled={disabled || submitting}
            autoComplete="cc-name"
          />
        </div>
      </div>

      {/* Validade e CVV */}
      <div className="grid grid-cols-3 gap-4">
        <div>
          <label className="block text-[11px] font-extrabold text-slate-400 uppercase tracking-widest mb-2">
            Mês
          </label>
          <select
            value={expirationMonth}
            onChange={(e) => setExpirationMonth(e.target.value)}
            className="w-full px-4 h-[50px] appearance-none bg-white border border-slate-200 rounded-xl text-slate-900 font-medium focus:outline-none focus:border-[#274BB5] focus:ring-2 focus:ring-[#274BB5]/20 transition-all"
            disabled={disabled || submitting}
            autoComplete="cc-exp-month"
          >
            <option value="">MM</option>
            {Array.from({ length: 12 }, (_, i) => i + 1).map((month) => (
              <option key={month} value={String(month).padStart(2, '0')}>
                {String(month).padStart(2, '0')}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-extrabold text-slate-400 uppercase tracking-widest mb-2">
            Ano
          </label>
          <select
            value={expirationYear}
            onChange={(e) => setExpirationYear(e.target.value)}
            className="w-full px-4 h-[50px] appearance-none bg-white border border-slate-200 rounded-xl text-slate-900 font-medium focus:outline-none focus:border-[#274BB5] focus:ring-2 focus:ring-[#274BB5]/20 transition-all"
            disabled={disabled || submitting}
            autoComplete="cc-exp-year"
          >
            <option value="">AA</option>
            {Array.from({ length: 15 }, (_, i) => {
              const year = new Date().getFullYear() % 100 + i;
              return (
                <option key={year} value={String(year)}>
                  {year}
                </option>
              );
            })}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-extrabold text-slate-400 uppercase tracking-widest mb-2">
            CVV
          </label>
          <div className="relative">
            <input
              type="text"
              inputMode="numeric"
              value={securityCode}
              onChange={(e) => setSecurityCode(formatCVV(e.target.value))}
              placeholder="000"
              maxLength={4}
              className="w-full pl-4 pr-10 h-[50px] appearance-none bg-white border border-slate-200 rounded-xl text-slate-900 font-medium placeholder-slate-300 focus:outline-none focus:border-[#274BB5] focus:ring-2 focus:ring-[#274BB5]/20 transition-all"
              disabled={disabled || submitting}
              autoComplete="cc-csc"
            />
            <Lock strokeWidth={1.5} className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          </div>
        </div>
      </div>

      {/* Parcelas */}
      <div>
        <label className="block text-[11px] font-extrabold text-slate-400 uppercase tracking-widest mb-2">
          Número de Parcelas
        </label>
        {loadingInstallments ? (
          <div className="flex items-center gap-2 h-[50px] px-4 bg-slate-50 border border-slate-200 rounded-xl text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span className="text-sm font-medium">Buscando condições...</span>
          </div>
        ) : installments.length > 0 ? (
          <select
            value={parcelas}
            onChange={(e) => setParcelas(Number(e.target.value))}
            className="w-full px-4 h-[50px] appearance-none bg-white border border-slate-200 rounded-xl text-slate-900 font-medium focus:outline-none focus:border-[#274BB5] focus:ring-2 focus:ring-[#274BB5]/20 transition-all"
            disabled={disabled || submitting}
          >
            {installments.map((inst) => (
              <option key={inst.installments} value={inst.installments}>
                {inst.installments}x de {formatCurrency(inst.installment_amount)}
                {inst.installments > 1 && ` (Total: ${formatCurrency(inst.total_amount)})`}
              </option>
            ))}
          </select>
        ) : (
          <div className="flex items-center justify-center px-4 h-[50px] bg-slate-50/50 border border-slate-200 border-dashed rounded-xl text-slate-400 text-sm font-medium text-center">
            {cardNumber.replace(/\D/g, '').length >= 6
              ? 'Não foi possível carregar o parcelamento.'
              : 'Preencha o cartão para ver opções'}
          </div>
        )}
      </div>

      <div className="pt-2">
        {/* Botões */}
        <div className="flex flex-col gap-3">
          <button
            type="submit"
            disabled={disabled || submitting || !sdkReady}
            className="w-full h-14 bg-emerald-600 hover:bg-emerald-700 text-white font-black rounded-xl shadow-[0_8px_20px_rgb(5,150,105,0.25)] hover:shadow-[0_10px_25px_rgb(5,150,105,0.35)] transition-all disabled:opacity-50 disabled:bg-slate-300 disabled:shadow-none flex items-center justify-center gap-2.5 text-[15px] tracking-wide uppercase active:scale-[0.98]"
          >
            {submitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Processando...
              </>
            ) : (
              <>
                <Lock className="w-4 h-4" strokeWidth={2.5} />
                Pagar {formatCurrency(valorReais)}
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="w-full h-14 border border-slate-200 bg-white rounded-xl text-slate-500 font-bold hover:bg-slate-50 transition-colors disabled:opacity-50 text-[15px] uppercase tracking-wide"
          >
            Voltar
          </button>
        </div>
      </div>

      {/* Logos de segurança */}
      <div className="flex items-center justify-center gap-4 pt-4 border-t border-slate-100">
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Lock className="w-4 h-4" />
          <span>SSL Seguro</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Shield className="w-4 h-4" />
          <span>Mercado Pago</span>
        </div>
      </div>
    </form>
  );
}
