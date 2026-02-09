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

// Ícones das bandeiras
const bandeiras: Record<string, string> = {
  visa: '💳 Visa',
  master: '💳 Mastercard',
  amex: '💳 American Express',
  elo: '💳 Elo',
  hipercard: '💳 Hipercard',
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
        <Loader2 className="w-8 h-8 animate-spin text-[#ed7424] mb-4" />
        <p className="text-slate-600">Carregando sistema de pagamento...</p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Aviso de segurança */}
      <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl">
        <div className="flex items-start gap-3">
          <Shield className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-emerald-800 font-medium">Pagamento 100% seguro</p>
            <p className="text-emerald-600 text-sm">
              Seus dados são criptografados e processados diretamente pelo Mercado Pago.
            </p>
          </div>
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
        <label className="block text-sm font-medium text-slate-700 mb-2">
          Número do Cartão
        </label>
        <div className="relative">
          <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text"
            inputMode="numeric"
            value={cardNumber}
            onChange={(e) => handleCardNumberChange(e.target.value)}
            placeholder="0000 0000 0000 0000"
            className="w-full pl-10 pr-20 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424]"
            disabled={disabled || submitting}
            autoComplete="cc-number"
          />
          {bandeira && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-600">
              {bandeiras[bandeira] || bandeira}
            </span>
          )}
        </div>
      </div>

      {/* Nome do Titular */}
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-2">
          Nome do Titular (como está no cartão)
        </label>
        <div className="relative">
          <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input
            type="text"
            value={cardholderName}
            onChange={(e) => setCardholderName(e.target.value.toUpperCase())}
            placeholder="NOME COMPLETO"
            className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424] uppercase"
            disabled={disabled || submitting}
            autoComplete="cc-name"
          />
        </div>
      </div>

      {/* Validade e CVV */}
      <div className="grid grid-cols-3 gap-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-2">
            Mês
          </label>
          <select
            value={expirationMonth}
            onChange={(e) => setExpirationMonth(e.target.value)}
            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424]"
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
          <label className="block text-sm font-medium text-slate-700 mb-2">
            Ano
          </label>
          <select
            value={expirationYear}
            onChange={(e) => setExpirationYear(e.target.value)}
            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424]"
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
          <label className="block text-sm font-medium text-slate-700 mb-2">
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
              className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424]"
              disabled={disabled || submitting}
              autoComplete="cc-csc"
            />
            <Lock className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          </div>
        </div>
      </div>

      {/* Parcelas */}
      <div>
        <label className="block text-sm font-medium text-slate-700 mb-2">
          Parcelas
        </label>
        {loadingInstallments ? (
          <div className="flex items-center gap-2 py-3 text-slate-500">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span className="text-sm">Carregando opções...</span>
          </div>
        ) : installments.length > 0 ? (
          <select
            value={parcelas}
            onChange={(e) => setParcelas(Number(e.target.value))}
            className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424]"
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
          <div className="px-4 py-3 bg-slate-100 rounded-xl text-slate-600 text-sm">
            {cardNumber.replace(/\D/g, '').length >= 6
              ? 'Não foi possível carregar as parcelas'
              : 'Digite o número do cartão para ver as parcelas'}
          </div>
        )}
      </div>

      {/* Resumo */}
      <div className="p-4 bg-slate-50 rounded-xl">
        <div className="flex justify-between items-center">
          <span className="text-slate-600">Total a pagar:</span>
          <span className="text-2xl font-bold text-[#ed7424]">
            {formatCurrency(valorReais)}
          </span>
        </div>
        {parcelas > 1 && installments.length > 0 && (
          <p className="text-sm text-slate-500 mt-1 text-right">
            {parcelas}x de {formatCurrency(installments.find(i => i.installments === parcelas)?.installment_amount || valorReais / parcelas)}
          </p>
        )}
      </div>

      {/* Botões */}
      <div className="flex gap-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={submitting}
          className="flex-1 py-3 border border-slate-200 rounded-xl text-slate-700 font-medium hover:bg-slate-50 transition-colors disabled:opacity-50"
        >
          Voltar
        </button>
        <button
          type="submit"
          disabled={disabled || submitting || !sdkReady}
          className="flex-1 py-3 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-bold rounded-xl shadow-lg shadow-orange-500/30 hover:shadow-orange-500/50 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
        >
          {submitting ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Processando...
            </>
          ) : (
            <>
              <Lock className="w-5 h-5" />
              Pagar {formatCurrency(valorReais)}
            </>
          )}
        </button>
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
