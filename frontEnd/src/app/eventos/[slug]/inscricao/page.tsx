"use client";

import { useEffect, useState, useCallback, useRef, Suspense } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { apiFetch, API_BASE } from "@/lib/api";
import {
  ArrowLeft, ArrowRight, Plus, Trash2, ShoppingCart,
  User, Users, CreditCard, CheckCircle, XCircle, Loader2,
  Clock, Tag, Copy, QrCode, AlertCircle, ChevronDown, ChevronUp,
  Trophy, HelpCircle, Search,
} from "lucide-react";
import { useCpfLookup } from "@/hooks/useCpfLookup";
import { CartaoForm } from "@/components/pagamento/CartaoForm";
import Tds3Modal from "@/components/pagamento/Tds3Modal";
import LoadingScreen from "@/app/loading";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Categoria {
  id: string;
  nome: string;
  distancia: string;
  tipo: string;
  valor: number;
  vagasTotal: number | null;
  vagasOcupadas: number;
  vagasReservadasAtivas: number;
  idadeMinima: number | null;
  idadeMaxima: number | null;
}

interface Evento {
  id: string;
  titulo: string;
  slug: string;
  status: string;
  possuiKit: boolean;
  idadeMinima: number;
  permiteIdoso: boolean;
  categorias: Categoria[];
}

interface BeneficiarioForm {
  nome: string;
  email: string;
  cpf: string;
  dataNascimento: string;
  telefone: string;
  sexo: string;
  cidade: string;
  estado: string;
}

interface PedidoInscricao {
  id: string;
  nomeAtleta: string;
  email: string;
  categoriaId: string;
  valorFinal: number;
  status: string;
  categoria: { nome: string; distancia: string };
}

interface Pedido {
  id: string;
  status: string;
  expiraEm: string;
  valorBruto: number;
  valorDesconto: number;
  valorFinal: number;
  cupomId: string | null;
  inscricoes: PedidoInscricao[];
  pagamento?: {
    id: string;
    status: string;
    metodoPagamento: string;
    pixQrCode: string | null;
    pixQrCodeBase64: string | null;
    pixCopiaECola: string | null;
    pixExpiresEm: string | null;
    valor: number;
  } | null;
}

interface UsuarioLogado {
  id: string;
  nome: string;
  email: string;
  cpf: string | null;
  dataNascimento?: string;
  telefone?: string;
  cidade?: string;
  estado?: string;
  sexo?: string;
}

// ─── Cookie helpers (client-side) ────────────────────────────────────────────

function getCookiePedido(eventoSlug: string): string | null {
  if (typeof document === 'undefined') return null;
  const name = `cp_pedido_${eventoSlug}=`;
  const parts = document.cookie.split(';');
  for (const part of parts) {
    const c = part.trim();
    if (c.startsWith(name)) return c.substring(name.length);
  }
  return null;
}

function clearCookiePedido(eventoSlug: string): void {
  if (typeof document === 'undefined') return;
  document.cookie = `cp_pedido_${eventoSlug}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatarPreco(centavos: number): string {
  return `R$ ${(centavos / 100).toFixed(2).replace('.', ',')}`;
}

function formatarCPF(cpf: string): string {
  const c = cpf.replace(/\D/g, '').slice(0, 11);
  return c.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
}

function aplicarMascaraCPF(value: string): string {
  const c = value.replace(/\D/g, '').slice(0, 11);
  if (c.length <= 3) return c;
  if (c.length <= 6) return `${c.slice(0, 3)}.${c.slice(3)}`;
  if (c.length <= 9) return `${c.slice(0, 3)}.${c.slice(3, 6)}.${c.slice(6)}`;
  return `${c.slice(0, 3)}.${c.slice(3, 6)}.${c.slice(6, 9)}-${c.slice(9)}`;
}

function validarCPF(cpf: string): boolean {
  const c = cpf.replace(/\D/g, '');
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += parseInt(c[i]) * (10 - i);
  let rem = (sum * 10) % 11;
  if (rem === 10 || rem === 11) rem = 0;
  if (rem !== parseInt(c[9])) return false;
  sum = 0;
  for (let i = 0; i < 10; i++) sum += parseInt(c[i]) * (11 - i);
  rem = (sum * 10) % 11;
  if (rem === 10 || rem === 11) rem = 0;
  return rem === parseInt(c[10]);
}

function calcularTempoRestante(expiraEm: string): { minutos: number; segundos: number; expirado: boolean } {
  const diff = new Date(expiraEm).getTime() - Date.now();
  if (diff <= 0) return { minutos: 0, segundos: 0, expirado: true };
  const minutos = Math.floor(diff / 60000);
  const segundos = Math.floor((diff % 60000) / 1000);
  return { minutos, segundos, expirado: false };
}

const ESTADOS_BR = [
  'AC','AL','AP','AM','BA','CE','DF','ES','GO','MA','MT','MS','MG','PA','PB','PR','PE','PI','RJ','RN','RS','RO','RR','SC','SP','SE','TO'
];

function InscricaoContent() {
  const params = useParams();
  const router = useRouter();
  const slug = params.slug as string;

  // Fases: "carrinho" | "checkout" | "pagamento" | "confirmado"
  const [fase, setFase] = useState<"carrinho" | "checkout" | "pagamento" | "confirmado">("carrinho");

  // Sub-steps do carrinho: "categoria" | "beneficiario" | "kit"
  const [step, setStep] = useState<"categoria" | "beneficiario" | "kit">("categoria");

  const [evento, setEvento] = useState<Evento | null>(null);
  const [usuario, setUsuario] = useState<UsuarioLogado | null>(null);
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [categoriaSelec, setCategoriaSelec] = useState<Categoria | null>(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erroForm, setErroForm] = useState<string | null>(null);

  // CPF lookup (API Brasil)
  const { buscarPorCpf, cpfStatus, resetCpfStatus } = useCpfLookup();

  // Beneficiário form
  const [tipoDestino, setTipoDestino] = useState<"eu" | "outro" | null>(null);
  const [formBenef, setFormBenef] = useState<BeneficiarioForm>({
    nome: '', email: '', cpf: '', dataNascimento: '', telefone: '', sexo: '', cidade: '', estado: '',
  });

  // Kit
  const [kitsDisponiveis, setKitsDisponiveis] = useState<any[]>([]);
  const [kitSelecionado, setKitSelecionado] = useState<string | null>(null);
  const [kitSelecoes, setKitSelecoes] = useState<Record<string, string>>({});
  const [extrasSelecao, setExtrasSelecao] = useState<{ itemId: string; tamanho?: string }[]>([]);

  // Checkout
  const [cupomCodigo, setCupomCodigo] = useState('');
  const [aplicandoCupom, setAplicandoCupom] = useState(false);
  const [metodoPag, setMetodoPag] = useState<'PIX' | 'CARTAO_CREDITO'>('PIX');
  const [tokenCartao, setTokenCartao] = useState('');
  const [parcelas, setParcelas] = useState(1);
  const [checkout3dsUrl, setCheckout3dsUrl] = useState<string | null>(null);
  const [checkout3dsCreq, setCheckout3dsCreq] = useState<string | null>(null);
  const [pagamentoId, setPagamentoId] = useState<string | null>(null);
  const [showTaxaTooltip, setShowTaxaTooltip] = useState(false);

  // Timer
  const [tempoRestante, setTempoRestante] = useState<{ minutos: number; segundos: number; expirado: boolean } | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const pollingRef = useRef<NodeJS.Timeout | null>(null);

  const searchParams = useSearchParams();

  // Restaurar estado pós-login: ?categoria=<id> pula direto para step de terceiro
  useEffect(() => {
    const categoriaId = searchParams.get('categoria');
    if (!categoriaId || !evento || !usuario) return;
    const cat = evento.categorias.find(c => c.id === categoriaId);
    if (cat) {
      setCategoriaSelec(cat);
      setStep('beneficiario');
      setTipoDestino('outro');
    }
  }, [evento, usuario, searchParams]);

  // ── Carregar evento e restaurar pedido ────────────────────────────────────
  const carregarEvento = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/eventos/${slug}`);
      if (!res.ok) throw new Error('Evento não encontrado');
      const data = await res.json();
      setEvento(data.evento ?? data);
    } catch {
      setErro('Evento não encontrado.');
    }
  }, [slug]);

  const carregarUsuario = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/me`, { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setUsuario(data.usuario ?? data);
      }
    } catch {
      // não logado — ok
    }
  }, []);

  const carregarPedido = useCallback(async (pedidoId: string) => {
    const res = await apiFetch(`/pedidos/${pedidoId}`);
    if (!res.ok) {
      if (res.status === 410 || res.status === 404) {
        clearCookiePedido(slug);
        return null;
      }
      return null;
    }
    const data: Pedido = await res.json();
    if (data.status === 'CONFIRMADO') {
      setPedido(data);
      setFase('confirmado');
    } else if (data.status === 'AGUARDANDO_PAGAMENTO' && data.pagamento) {
      setPedido(data);
      setPagamentoId(data.pagamento.id);
      setFase('pagamento');
    } else {
      setPedido(data);
    }
    return data;
  }, [slug]);

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      await Promise.all([carregarEvento(), carregarUsuario()]);
      // Restaurar pedido a partir do cookie (set pelo servidor em POST /pedidos/iniciar)
      const savedId = getCookiePedido(slug);
      if (savedId) {
        await carregarPedido(savedId);
      }
      setLoading(false);
    };
    init();
  }, [carregarEvento, carregarUsuario, carregarPedido, slug]);

  // ── Timer ─────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!pedido?.expiraEm) return;
    const tick = () => {
      const t = calcularTempoRestante(pedido.expiraEm);
      setTempoRestante(t);
      if (t.expirado) {
        clearCookiePedido(slug);
        setPedido(null);
        setFase('carrinho');
        setStep('categoria');
        setErro('Seu carrinho expirou. Comece novamente.');
      }
    };
    tick();
    timerRef.current = setInterval(tick, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [pedido?.expiraEm, slug]);

  // ── Cleanup polling ───────────────────────────────────────────────────────
  useEffect(() => {
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, []);

  // ── Validação de beneficiário ─────────────────────────────────────────────

  const validarBeneficiario = (): string | null => {
    if (!tipoDestino) return 'Selecione para quem é o ingresso';
    if (tipoDestino === 'outro') {
      if (!formBenef.nome.trim()) return 'Nome completo é obrigatório';
      if (!formBenef.email.trim()) return 'Email é obrigatório';
      const cpfLimpo = formBenef.cpf.replace(/\D/g, '');
      if (!cpfLimpo) return 'CPF é obrigatório';
      if (!validarCPF(cpfLimpo)) return 'CPF inválido';
      if (!formBenef.dataNascimento) return 'Data de nascimento é obrigatória';
      if (!formBenef.telefone.trim()) return 'Telefone é obrigatório';
      if (!formBenef.sexo) return 'Sexo é obrigatório';
      if (!formBenef.cidade.trim()) return 'Cidade é obrigatória';
      if (!formBenef.estado) return 'Estado é obrigatório';
    }
    if (tipoDestino === 'eu' && usuario) {
      if (!usuario.cpf) {
        const cpfLimpo = formBenef.cpf.replace(/\D/g, '');
        if (!cpfLimpo) return 'CPF é obrigatório';
        if (!validarCPF(formBenef.cpf)) return 'CPF inválido';
      }
      if (!usuario.dataNascimento && !formBenef.dataNascimento) return 'Data de nascimento é obrigatória';
      if (!usuario.telefone && !formBenef.telefone.trim()) return 'Telefone é obrigatório';
      if (!usuario.cidade && !formBenef.cidade.trim()) return 'Cidade é obrigatória';
      if (!usuario.estado && !formBenef.estado) return 'Estado é obrigatório';
    }
    return null;
  };

  // ── Ações ─────────────────────────────────────────────────────────────────

  const iniciarPedido = async (): Promise<Pedido | null> => {
    if (!evento) return null;
    const res = await apiFetch('/pedidos/iniciar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventoId: evento.id }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErroForm(data.error ?? 'Erro ao iniciar pedido');
      return null;
    }
    // O servidor define o cookie cp_pedido_{eventoSlug} automaticamente na resposta
    return await carregarPedido(data.pedidoId);
  };

  const adicionarInscricao = async () => {
    if (!categoriaSelec) return;
    const erroValidacao = validarBeneficiario();
    if (erroValidacao) { setErroForm(erroValidacao); return; }
    setSalvando(true);
    setErroForm(null);
    try {
      let pedidoAtual = pedido;
      if (!pedidoAtual) {
        pedidoAtual = await iniciarPedido();
        if (!pedidoAtual) return;
      }

      const beneficiario = tipoDestino === 'eu' && usuario
        ? {
            nome: usuario.nome,
            email: usuario.email,
            cpf: (usuario.cpf ?? formBenef.cpf).replace(/\D/g, ''),
            dataNascimento: usuario.dataNascimento ?? formBenef.dataNascimento,
            telefone: usuario.telefone ?? formBenef.telefone,
            sexo: usuario.sexo ?? formBenef.sexo ?? 'NAO_INFORMAR',
            cidade: usuario.cidade ?? formBenef.cidade,
            estado: usuario.estado ?? formBenef.estado,
          }
        : {
            nome: formBenef.nome,
            email: formBenef.email,
            cpf: formBenef.cpf.replace(/\D/g, ''),
            dataNascimento: formBenef.dataNascimento,
            telefone: formBenef.telefone,
            sexo: formBenef.sexo,
            cidade: formBenef.cidade,
            estado: formBenef.estado,
          };

      const vincularCpf = tipoDestino === 'eu' && usuario && !usuario.cpf;

      const rota = tipoDestino === 'outro' ? 'adicionar-inscricao-terceiro' : 'adicionar-inscricao';
      const res = await apiFetch(`/pedidos/${pedidoAtual.id}/${rota}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          categoriaId: categoriaSelec.id,
          beneficiario,
          kitId: kitSelecionado ?? undefined,
          kitSelecoes: Object.keys(kitSelecoes).length > 0 ? kitSelecoes : undefined,
          extrasSelecao,
          ...(vincularCpf ? { vincularCpfAoCadastro: true } : {}),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErroForm(data.error ?? 'Erro ao adicionar inscrição');
        return;
      }

      setPedido(data);
      // Reset form e voltar para seleção de categoria
      setCategoriaSelec(null);
      setTipoDestino(null);
      setFormBenef({ nome: '', email: '', cpf: '', dataNascimento: '', telefone: '', sexo: '', cidade: '', estado: '' });
      setKitSelecionado(null);
      setKitSelecoes({});
      setExtrasSelecao([]);
      setStep('categoria');
    } finally {
      setSalvando(false);
    }
  };

  const removerInscricao = async (inscricaoId: string) => {
    if (!pedido) return;
    setSalvando(true);
    try {
      const res = await apiFetch(`/pedidos/${pedido.id}/inscricoes/${inscricaoId}`, { method: 'DELETE' });
      if (res.ok) {
        const data: Pedido = await res.json();
        setPedido(data);
      }
    } finally {
      setSalvando(false);
    }
  };

  const aplicarCupom = async () => {
    if (!pedido || !cupomCodigo.trim()) return;
    setAplicandoCupom(true);
    try {
      const res = await apiFetch(`/pedidos/${pedido.id}/cupom`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo: cupomCodigo.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErroForm(data.error ?? 'Cupom inválido');
        return;
      }
      setPedido(data);
      setCupomCodigo('');
    } finally {
      setAplicandoCupom(false);
    }
  };

  const removerCupom = async () => {
    if (!pedido) return;
    const res = await apiFetch(`/pedidos/${pedido.id}/cupom`, { method: 'DELETE' });
    if (res.ok) {
      const data: Pedido = await res.json();
      setPedido(data);
    }
  };

  const finalizarCompra = async () => {
    if (!pedido) return;
    setSalvando(true);
    setErroForm(null);
    try {
      const res = await apiFetch(`/pedidos/${pedido.id}/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          metodoPagamento: metodoPag,
          tokenCartao: metodoPag === 'CARTAO_CREDITO' ? tokenCartao : undefined,
          parcelas: metodoPag === 'CARTAO_CREDITO' ? parcelas : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErroForm(data.error ?? 'Erro ao processar pagamento');
        return;
      }

      setPagamentoId(data.pagamentoId);

      if (metodoPag === 'PIX') {
        await carregarPedido(pedido.id);
        setFase('pagamento');
        iniciarPollingPix(pedido.id);
      } else {
        // Cartão
        if (data.aprovado) {
          await carregarPedido(pedido.id);
          setFase('confirmado');
          clearCookiePedido(slug);
        } else if (data.pendingChallenge && data.externalResourceUrl) {
          setCheckout3dsUrl(data.externalResourceUrl);
          setCheckout3dsCreq(data.creq ?? null);
        } else {
          setErroForm('Pagamento recusado. Verifique os dados do cartão e tente novamente.');
        }
      }
    } finally {
      setSalvando(false);
    }
  };

  const iniciarPollingPix = (pedidoId: string) => {
    if (pollingRef.current) clearInterval(pollingRef.current);
    pollingRef.current = setInterval(async () => {
      const res = await apiFetch(`/pedidos/${pedidoId}`);
      if (!res.ok) return;
      const data: Pedido = await res.json();
      if (data.status === 'CONFIRMADO') {
        clearInterval(pollingRef.current!);
        setPedido(data);
        setFase('confirmado');
        clearCookiePedido(slug);
      }
    }, 5000);
  };

  // ── Render helpers ────────────────────────────────────────────────────────

  const inscricoesAtivas = pedido?.inscricoes.filter(i => !['CANCELADA', 'EXPIRADA'].includes(i.status)) ?? [];

  const renderTimer = () => {
    if (!tempoRestante || !pedido) return null;
    const { minutos, segundos } = tempoRestante;
    const urgente = minutos < 2;
    return (
      <div className={`flex items-center gap-2 text-xs font-black px-4 py-2 rounded-full uppercase tracking-widest shadow-sm border transition-colors ${urgente ? 'bg-red-50 text-red-600 border-red-100 animate-pulse' : 'bg-blue-50 text-[#274BB5] border-blue-100'}`}>
        <Clock className="w-4 h-4" />
        <span className="tabular-nums">{String(minutos).padStart(2, '0')}:{String(segundos).padStart(2, '0')}</span>
      </div>
    );
  };

  const renderFase1Categoria = () => (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col mb-4">
        <span className="text-[11px] font-black uppercase tracking-[0.2em] text-[#60A5FA] mb-2">Passo 1</span>
        <h2 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">Escolha sua modalidade</h2>
        <p className="text-slate-500 font-medium mt-2">Selecione a distância ideal para o seu desafio.</p>
      </div>
      
      <div className="grid gap-5">
        {evento?.categorias.filter(c => {
          const vagas = c.vagasTotal;
          const ocupadas = c.vagasOcupadas + c.vagasReservadasAtivas;
          return vagas === null || ocupadas < vagas;
        }).map(cat => (
          <button
            key={cat.id}
            onClick={() => { setCategoriaSelec(cat); setStep('beneficiario'); setErroForm(null); }}
            className="w-full text-left bg-white border border-slate-200 hover:border-[#274BB5] hover:shadow-[0_8px_30px_rgb(39,75,181,0.12)] transition-all duration-300 rounded-[2rem] p-6 sm:p-8 group relative overflow-hidden cursor-pointer"
          >
            <div className="absolute inset-y-0 left-0 w-2 bg-gradient-to-b from-[#274BB5] to-[#60A5FA] opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5 sm:gap-0">
              <div>
                <p className="font-black text-slate-900 text-xl sm:text-2xl group-hover:text-[#274BB5] transition-colors">{cat.nome}</p>
                <div className="flex items-center gap-3 mt-3">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-50 border border-slate-100 text-[11px] font-black text-slate-500 uppercase tracking-widest group-hover:bg-blue-50 group-hover:text-[#274BB5] group-hover:border-blue-100 transition-colors">
                    <Trophy className="w-3.5 h-3.5" />
                    {cat.distancia}
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between sm:justify-end sm:gap-6 border-t border-slate-100 sm:border-0 pt-4 sm:pt-0">
                <div className="text-left sm:text-right">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1 sm:text-right">Lote Atual</p>
                  <p className="text-2xl sm:text-3xl font-black text-slate-900">{formatarPreco(cat.valor)}</p>
                </div>
                <div className="w-12 h-12 rounded-full bg-slate-50 group-hover:bg-[#274BB5] flex items-center justify-center transition-colors shrink-0 shadow-sm group-hover:shadow-lg group-hover:shadow-[#274BB5]/30">
                  <ArrowRight className="w-5 h-5 text-slate-400 group-hover:text-white transition-colors" />
                </div>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );

  const renderFase1Beneficiario = () => (
    <div className="space-y-8 animate-in fade-in slide-in-from-right-8 duration-500">
      <div className="flex items-center gap-5 border-b border-slate-100 pb-6">
        <button onClick={() => { setStep('categoria'); setCategoriaSelec(null); }} className="p-3 bg-white hover:bg-slate-50 text-slate-500 hover:text-slate-900 rounded-2xl border border-slate-200 transition-colors shadow-sm">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <span className="text-[11px] font-black uppercase tracking-[0.2em] text-[#60A5FA] mb-1 block">Passo 2</span>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">Para quem é a vaga?</h2>
          <p className="text-sm font-semibold text-slate-500 mt-1">{categoriaSelec?.nome} <span className="mx-2">•</span> <span className="text-[#274BB5] font-black">{formatarPreco(categoriaSelec?.valor ?? 0)}</span></p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        {/* Para mim */}
        <button
          onClick={() => setTipoDestino('eu')}
          className={`rounded-[2rem] border-2 p-6 sm:p-8 text-left transition-all duration-300 cursor-pointer relative overflow-hidden ${tipoDestino === 'eu' ? 'border-[#274BB5] bg-white shadow-[0_8px_30px_rgb(39,75,181,0.12)]' : 'border-slate-100 bg-white hover:border-slate-300 shadow-sm'}`}
        >
          {tipoDestino === 'eu' && <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[#274BB5] to-[#60A5FA]" />}
          <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-6 shadow-sm transition-colors ${tipoDestino === 'eu' ? 'bg-[#274BB5] text-white' : 'bg-slate-50 text-slate-400 border border-slate-100'}`}>
            <User className="w-6 h-6" />
          </div>
          <p className="font-black text-xl text-slate-900">Para mim</p>
          {usuario ? <p className="text-sm font-semibold text-slate-500 mt-2">{usuario.nome}</p> : <p className="text-sm font-medium text-slate-400 mt-2">Usar meus dados cadastrados</p>}
        </button>

        {/* Para outra pessoa */}
        <button
          onClick={() => {
            if (!usuario) {
              window.location.href = `/login?redirect=/eventos/${slug}/inscricao?categoria=${categoriaSelec!.id}`;
              return;
            }
            setTipoDestino('outro');
          }}
          className={`rounded-[2rem] border-2 p-6 sm:p-8 text-left transition-all duration-300 cursor-pointer relative overflow-hidden ${tipoDestino === 'outro' ? 'border-[#274BB5] bg-white shadow-[0_8px_30px_rgb(39,75,181,0.12)]' : 'border-slate-100 bg-white hover:border-slate-300 shadow-sm'}`}
        >
          {tipoDestino === 'outro' && <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[#274BB5] to-[#60A5FA]" />}
          <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-6 shadow-sm transition-colors ${tipoDestino === 'outro' ? 'bg-[#274BB5] text-white' : 'bg-slate-50 text-slate-400 border border-slate-100'}`}>
            <Users className="w-6 h-6" />
          </div>
          <p className="font-black text-xl text-slate-900">Outra pessoa</p>
          <p className="text-sm font-semibold text-slate-400 mt-2">Preencher dados manualmente</p>
        </button>
      </div>

      {/* Formulário beneficiário */}
      {tipoDestino && (
        <div className="space-y-6 bg-white shadow-sm rounded-[2rem] p-6 sm:p-8 border border-slate-100 relative">
          <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-[#274BB5] to-[#60A5FA] rounded-t-[2rem]" />
          {tipoDestino === 'eu' && usuario ? (
            <div className="space-y-5 pt-2">
              <div className="p-6 bg-slate-50 rounded-2xl border border-slate-100 shadow-sm">
                <p className="font-black text-xl text-slate-900 truncate">{usuario.nome}</p>
                <div className="flex flex-col sm:flex-row gap-3 mt-4">
                  <span className="inline-flex items-center px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-600 max-w-full">
                    <span className="truncate">{usuario.email}</span>
                  </span>
                  {usuario.cpf && (
                    <span className="inline-flex items-center px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-600 max-w-max">
                      CPF: <span className="ml-1 text-slate-900 font-bold">{formatarCPF(usuario.cpf)}</span>
                    </span>
                  )}
                </div>
              </div>
              {/* Se perfil incompleto (campos ausentes), solicitar os que faltam */}
              {(!usuario.cpf || !usuario.dataNascimento || !usuario.telefone || !usuario.cidade || !usuario.estado) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-blue-50/50 border border-blue-100 rounded-2xl p-5 sm:p-6">
                  <div className="sm:col-span-2 flex items-start gap-3 mb-2">
                    <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center shrink-0">
                      <AlertCircle className="w-4 h-4 text-[#274BB5]" />
                    </div>
                    <div>
                      <p className="text-sm font-black text-[#274BB5]">Ação Necessária</p>
                      <p className="text-xs font-semibold text-slate-600 mt-0.5">Complete seu perfil para prosseguir com a inscrição.</p>
                    </div>
                  </div>
                  {!usuario.cpf && (
                    <div className="sm:col-span-2">
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">CPF</label>
                        <button
                          type="button"
                          onClick={() => buscarPorCpf(formBenef.cpf, { force: true }).then(dados => {
                            if (dados) setFormBenef(prev => ({
                              ...prev,
                              dataNascimento: dados.dataNascimento ?? prev.dataNascimento,
                              sexo: dados.sexo ?? prev.sexo,
                            }));
                          })}
                          disabled={cpfStatus === "buscando" || formBenef.cpf.replace(/\D/g, "").length < 11}
                          className="flex items-center gap-1.5 text-xs font-bold text-[#274BB5] hover:text-[#163FB8] disabled:text-slate-400 disabled:cursor-not-allowed transition-colors"
                        >
                          {cpfStatus === "buscando"
                            ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            : <Search className="w-3.5 h-3.5" />
                          }
                          <span>Buscar</span>
                        </button>
                      </div>
                      <input
                        type="text"
                        inputMode="numeric"
                        placeholder="000.000.000-00"
                        value={formBenef.cpf}
                        onChange={e => {
                          const masked = aplicarMascaraCPF(e.target.value);
                          setFormBenef(prev => ({ ...prev, cpf: masked }));
                          const digits = masked.replace(/\D/g, '');
                          if (digits.length < 11) resetCpfStatus();
                        }}
                        className={`w-full appearance-none h-12 sm:h-14 bg-white border rounded-xl px-4 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#274BB5]/20 focus:border-[#274BB5] transition-all ${formBenef.cpf.replace(/\D/g,'').length === 11 && !validarCPF(formBenef.cpf) ? 'border-red-400 bg-red-50 focus:border-red-500 focus:ring-red-500/20' : 'border-slate-200'}`}
                      />
                      {formBenef.cpf.replace(/\D/g,'').length === 11 && !validarCPF(formBenef.cpf) && (
                        <p className="text-xs font-semibold text-red-500 mt-1.5">CPF inválido</p>
                      )}
                    </div>
                  )}
                  {!usuario.dataNascimento && (
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-widest">Data de nascimento</label>
                      <input type="date" value={formBenef.dataNascimento} onChange={e => setFormBenef(prev => ({ ...prev, dataNascimento: e.target.value }))} className="w-full appearance-none h-12 sm:h-14 bg-white border border-slate-200 rounded-xl px-4 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#274BB5]/20 focus:border-[#274BB5] transition-all" />
                    </div>
                  )}
                  {!usuario.telefone && (
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-widest">Telefone</label>
                      <input type="tel" placeholder="(00) 00000-0000" value={formBenef.telefone} onChange={e => setFormBenef(prev => ({ ...prev, telefone: e.target.value }))} className="w-full appearance-none h-12 sm:h-14 bg-white border border-slate-200 rounded-xl px-4 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#274BB5]/20 focus:border-[#274BB5] transition-all" />
                    </div>
                  )}
                  {!usuario.cidade && (
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-widest">Cidade</label>
                      <input type="text" value={formBenef.cidade} onChange={e => setFormBenef(prev => ({ ...prev, cidade: e.target.value }))} className="w-full appearance-none h-12 sm:h-14 bg-white border border-slate-200 rounded-xl px-4 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#274BB5]/20 focus:border-[#274BB5] transition-all" />
                    </div>
                  )}
                  {!usuario.estado && (
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-widest">Estado</label>
                      <select value={formBenef.estado} onChange={e => setFormBenef(prev => ({ ...prev, estado: e.target.value }))} className="w-full appearance-none h-12 sm:h-14 bg-white border border-slate-200 rounded-xl px-4 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#274BB5]/20 focus:border-[#274BB5] transition-all"><option value="">UF</option>{ESTADOS_BR.map(uf => <option key={uf} value={uf}>{uf}</option>)}</select>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2">
              {([
                { key: 'nome', label: 'Nome completo', type: 'text', full: true },
                { key: 'email', label: 'Email', type: 'email', full: true },
                { key: 'dataNascimento', label: 'Data de nascimento', type: 'date' },
                { key: 'telefone', label: 'Telefone', type: 'tel', placeholder: '(00) 00000-0000' },
                { key: 'cidade', label: 'Cidade', type: 'text' },
              ] as { key: keyof BeneficiarioForm; label: string; type: string; full?: boolean; placeholder?: string }[]).map(({ key, label, type, full, placeholder }) => (
                <div key={key} className={full ? 'sm:col-span-2' : ''}>
                  <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-widest">{label}</label>
                  <input
                    type={type}
                    placeholder={placeholder}
                    value={formBenef[key]}
                    onChange={e => setFormBenef(prev => ({ ...prev, [key]: e.target.value }))}
                    className="w-full appearance-none h-12 sm:h-14 border border-slate-200 bg-slate-50 focus:bg-white rounded-xl px-4 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#274BB5]/20 focus:border-[#274BB5] transition-all"
                  />
                </div>
              ))}
              {/* CPF com máscara, validação e lookup API Brasil */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">CPF</label>
                  <button
                    type="button"
                    onClick={() => buscarPorCpf(formBenef.cpf, { force: true }).then(dados => {
                      if (dados) setFormBenef(prev => ({
                        ...prev,
                        nome: dados.nome ?? prev.nome,
                        dataNascimento: dados.dataNascimento ?? prev.dataNascimento,
                        sexo: dados.sexo ?? prev.sexo,
                      }));
                    })}
                    disabled={cpfStatus === "buscando" || formBenef.cpf.replace(/\D/g, "").length < 11}
                    className="flex items-center gap-1.5 text-xs font-bold text-[#274BB5] hover:text-[#163FB8] disabled:text-slate-400 disabled:cursor-not-allowed transition-colors"
                  >
                    {cpfStatus === "buscando"
                      ? <Loader2 className="w-4 h-4 animate-spin" />
                      : <Search className="w-4 h-4" strokeWidth={2.5} />
                    }
                    <span>Buscar</span>
                  </button>
                </div>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="000.000.000-00"
                  value={formBenef.cpf}
                  onChange={e => {
                    const masked = aplicarMascaraCPF(e.target.value);
                    setFormBenef(prev => ({ ...prev, cpf: masked }));
                    const digits = masked.replace(/\D/g, '');
                    if (digits.length < 11) resetCpfStatus();
                  }}
                  className={`w-full appearance-none h-12 sm:h-14 bg-slate-50 focus:bg-white border rounded-xl px-4 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#274BB5]/20 focus:border-[#274BB5] transition-all ${formBenef.cpf.replace(/\D/g,'').length === 11 && !validarCPF(formBenef.cpf) ? 'border-red-400 bg-red-50 focus:border-red-500 focus:ring-red-500/20' : 'border-slate-200'}`}
                />
                {formBenef.cpf.replace(/\D/g,'').length === 11 && !validarCPF(formBenef.cpf) && (
                  <p className="text-xs font-semibold text-red-500 mt-1.5">CPF inválido</p>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-widest">Sexo</label>
                <select
                  value={formBenef.sexo}
                  onChange={e => setFormBenef(prev => ({ ...prev, sexo: e.target.value }))}
                  className="w-full appearance-none h-12 sm:h-14 border border-slate-200 bg-slate-50 focus:bg-white rounded-xl px-4 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#274BB5]/20 focus:border-[#274BB5] transition-all"
                >
                  <option value="">Selecionar</option>
                  <option value="M">Masculino</option>
                  <option value="F">Feminino</option>
                  <option value="NAO_INFORMAR">Prefiro não informar</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-widest">Estado</label>
                <select
                  value={formBenef.estado}
                  onChange={e => setFormBenef(prev => ({ ...prev, estado: e.target.value }))}
                  className="w-full appearance-none h-12 sm:h-14 border border-slate-200 bg-slate-50 focus:bg-white rounded-xl px-4 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#274BB5]/20 focus:border-[#274BB5] transition-all"
                >
                  <option value="">UF</option>
                  {ESTADOS_BR.map(uf => <option key={uf} value={uf}>{uf}</option>)}
                </select>
              </div>
            </div>
          )}
        </div>
      )}

      {erroForm && (
        <div className="flex items-center gap-3 bg-red-50/50 border border-red-200 rounded-2xl p-4 text-sm font-semibold text-red-600 shadow-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          {erroForm}
        </div>
      )}

      <div className="flex gap-4 pt-4">
        {evento?.possuiKit ? (
          <button
            onClick={async () => {
              const erro = validarBeneficiario();
              if (erro) { setErroForm(erro); return; }
              setErroForm(null);
              try {
                const res = await apiFetch(`/kits/evento/${evento?.id}`);
                if (res.ok) {
                  const data = await res.json();
                  setKitsDisponiveis(data.kits ?? data);
                }
              } catch {}
              setStep('kit');
            }}
            className="flex-1 flex items-center justify-center gap-3 bg-[#274BB5] hover:bg-[#163FB8] text-white font-black text-lg rounded-2xl py-4 transition-all shadow-[0_8px_20px_rgb(39,75,181,0.25)] hover:shadow-[0_12px_25px_rgb(39,75,181,0.35)] active:scale-[0.98] cursor-pointer disabled:cursor-not-allowed"
          >
            Avançar para o Kit <ArrowRight className="w-5 h-5" />
          </button>
        ) : (
          <button
            onClick={adicionarInscricao}
            disabled={salvando}
            className="flex-1 flex items-center justify-center gap-3 bg-[#274BB5] hover:bg-[#163FB8] disabled:opacity-50 text-white font-black text-lg rounded-2xl py-4 transition-all shadow-[0_8px_20px_rgb(39,75,181,0.25)] hover:shadow-[0_12px_25px_rgb(39,75,181,0.35)] active:scale-[0.98] cursor-pointer disabled:cursor-not-allowed"
          >
            {salvando ? <Loader2 className="w-6 h-6 animate-spin" /> : <><Plus className="w-5 h-5" /> Adicionar Inscrição</>}
          </button>
        )}
      </div>
    </div>
  );

  const kitAtual = kitsDisponiveis.find((k: any) => k.id === kitSelecionado) ?? null;
  const itensObrigatorios: any[] = kitAtual?.itens?.filter((i: any) => !i.isOpcional) ?? [];
  const itensOpcionais: any[] = kitAtual?.itens?.filter((i: any) => i.isOpcional) ?? [];

  const renderFase1Kit = () => (
    <div className="space-y-8 animate-in fade-in slide-in-from-right-8 duration-500">
      <div className="flex items-center gap-5 border-b border-slate-100 pb-6">
        <button onClick={() => setStep('beneficiario')} className="p-3 bg-white hover:bg-slate-50 text-slate-500 hover:text-slate-900 rounded-2xl border border-slate-200 transition-colors shadow-sm">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <span className="text-[11px] font-black uppercase tracking-[0.2em] text-[#60A5FA] mb-1 block">Passo 3</span>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">Selecione seu Kit</h2>
          <p className="text-sm font-semibold text-slate-500 mt-1">Complemente sua experiência no evento</p>
        </div>
      </div>

      {kitsDisponiveis.length === 0 && (
        <p className="text-slate-500 font-medium">Nenhum kit disponível para esta categoria.</p>
      )}

      {/* Seleção do kit */}
      <div className="grid gap-4">
        {kitsDisponiveis.map((kit: any) => (
          <button
            key={kit.id}
            onClick={() => { setKitSelecionado(kit.id === kitSelecionado ? null : kit.id); setKitSelecoes({}); setExtrasSelecao([]); }}
            className={`w-full text-left rounded-[2rem] border p-6 sm:p-8 transition-all duration-300 cursor-pointer relative overflow-hidden ${kitSelecionado === kit.id ? 'border-[#274BB5] bg-white shadow-[0_8px_30px_rgb(39,75,181,0.12)]' : 'border-slate-200 bg-white hover:border-slate-300 shadow-sm'}`}
          >
            {kitSelecionado === kit.id && <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[#274BB5] to-[#60A5FA]" />}
            <div className="flex justify-between items-center">
              <div>
                <p className={`font-black text-xl transition-colors ${kitSelecionado === kit.id ? 'text-[#274BB5]' : 'text-slate-900'}`}>{kit.nome}</p>
                {kit.descricao && <p className="text-sm font-medium text-slate-500 mt-2">{kit.descricao}</p>}
              </div>
              <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${kitSelecionado === kit.id ? 'border-[#274BB5] bg-[#274BB5]' : 'border-slate-300'}`}>
                {kitSelecionado === kit.id && <CheckCircle className="w-4 h-4 text-white" />}
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Itens obrigatórios com tamanho */}
      {kitAtual && itensObrigatorios.filter((i: any) => i.temTamanhos).length > 0 && (
        <div className="bg-slate-50/80 border border-slate-100 rounded-3xl p-6 space-y-4">
          <p className="text-sm font-black text-slate-900 uppercase tracking-widest">Tamanhos do Kit</p>
          {itensObrigatorios.filter((i: any) => i.temTamanhos).map((item: any) => (
            <div key={item.id} className="pt-2">
              <label className="block text-xs font-bold text-slate-500 mb-3 uppercase tracking-wider">{item.nome}</label>
              <div className="flex flex-wrap gap-2">
                {item.tamanhos.map((t: any) => {
                  const isSelected = kitSelecoes[item.id] === t.nome;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setKitSelecoes(prev => ({ ...prev, [item.id]: t.nome }))}
                      className={`px-5 py-2.5 rounded-xl text-sm font-bold border transition-all cursor-pointer ${
                        isSelected 
                          ? 'border-[#274BB5] bg-[#274BB5] text-white shadow-md shadow-[#274BB5]/20 scale-105' 
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 active:scale-95 shadow-sm'
                      }`}
                    >
                      {t.nome}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Itens opcionais */}
      {kitAtual && itensOpcionais.length > 0 && (
        <div className="bg-slate-50/80 border border-slate-100 rounded-3xl p-6 space-y-4">
          <p className="text-sm font-black text-slate-900 uppercase tracking-widest">Adicionais (Opcional)</p>
          {itensOpcionais.map((item: any) => {
            const selecionado = extrasSelecao.some(e => e.itemId === item.id);
            const esgotado = item.quantidade !== null && item.quantidadeUsada >= item.quantidade + item.quantidadeExtra;
            return (
              <div key={item.id} className={`rounded-2xl border p-4 bg-white shadow-sm transition-all ${selecionado ? 'border-[#274BB5] ring-2 ring-[#274BB5]/10' : 'border-slate-200'} ${esgotado ? 'opacity-50' : ''}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-bold text-slate-900">{item.nome}</p>
                    {item.preco ? <p className="text-sm text-[#274BB5] font-black mt-1">+ {formatarPreco(item.preco)}</p> : <p className="text-sm text-emerald-600 font-bold mt-1">Incluso</p>}
                  </div>
                  <button
                    disabled={esgotado}
                    onClick={() => {
                      if (selecionado) {
                        setExtrasSelecao(prev => prev.filter(e => e.itemId !== item.id));
                      } else {
                        setExtrasSelecao(prev => [...prev, { itemId: item.id }]);
                      }
                    }}
                    className={`text-xs font-bold px-4 py-2 rounded-xl transition-all cursor-pointer ${selecionado ? 'bg-[#274BB5] text-white shadow-md shadow-[#274BB5]/20' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                  >
                    {selecionado ? 'Remover' : 'Adicionar'}
                  </button>
                </div>
                {/* Tamanho do extra opcional */}
                {selecionado && item.temTamanhos && (
                  <div className="mt-5 pt-5 border-t border-slate-100">
                    <label className="block text-xs font-bold text-slate-500 mb-3 uppercase tracking-wider">Tamanho ({item.nome})</label>
                    <div className="flex flex-wrap gap-2">
                      {item.tamanhos.map((t: any) => {
                        const currentSize = extrasSelecao.find(e => e.itemId === item.id)?.tamanho;
                        const isSelected = currentSize === t.nome;
                        return (
                          <button
                            key={t.id}
                            onClick={() => setExtrasSelecao(prev => prev.map(ex => ex.itemId === item.id ? { ...ex, tamanho: t.nome } : ex))}
                            className={`px-4 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                              isSelected 
                                ? 'border-[#274BB5] bg-[#274BB5] text-white shadow-md shadow-[#274BB5]/20 scale-105' 
                                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 active:scale-95 shadow-sm'
                            }`}
                          >
                            {t.nome}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {erroForm && (
        <div className="flex items-center gap-3 bg-red-50/50 border border-red-200 rounded-2xl p-4 text-sm font-semibold text-red-600 shadow-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          {erroForm}
        </div>
      )}

      <button
        onClick={adicionarInscricao}
        disabled={salvando}
        className="w-full flex items-center justify-center gap-3 bg-[#274BB5] hover:bg-[#163FB8] disabled:opacity-50 text-white font-black text-lg rounded-2xl py-4 transition-all shadow-[0_8px_20px_rgb(39,75,181,0.25)] hover:shadow-[0_12px_25px_rgb(39,75,181,0.35)] active:scale-[0.98] cursor-pointer disabled:cursor-not-allowed"
      >
        {salvando ? <Loader2 className="w-6 h-6 animate-spin" /> : <><Plus className="w-5 h-5" /> Adicionar Inscrição</>}
      </button>
    </div>
  );

  const renderFase2Checkout = () => (
    <div className="space-y-8 animate-in fade-in slide-in-from-right-8 duration-500">
      <div className="flex items-center gap-5 border-b border-slate-100 pb-6">
        <button onClick={() => setFase('carrinho')} className="p-3 bg-white hover:bg-slate-50 text-slate-500 hover:text-slate-900 rounded-2xl border border-slate-200 transition-colors shadow-sm">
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
            <button onClick={removerCupom} className="text-emerald-600 hover:text-red-600 font-bold text-xs uppercase tracking-wider transition-colors px-4 py-2 hover:bg-red-50 rounded-xl">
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
              onClick={aplicarCupom}
              disabled={aplicandoCupom || !cupomCodigo.trim()}
              className="w-full sm:w-auto px-8 h-[50px] sm:h-14 flex items-center justify-center bg-[#274BB5] hover:bg-[#163FB8] disabled:opacity-50 disabled:bg-slate-300 text-white text-sm font-black rounded-xl transition-all shadow-md shadow-[#274BB5]/20 cursor-pointer disabled:cursor-not-allowed"
            >
              {aplicandoCupom ? <Loader2 className="w-5 h-5 animate-spin" /> : 'Aplicar'}
            </button>
          </div>
        )}
      </div>

      {/* Método de pagamento */}
      <div className="space-y-5">
        <p className="font-black text-slate-900 text-lg uppercase tracking-widest text-[13px]">Como deseja pagar?</p>
        <div className="grid grid-cols-2 gap-4">
          {(['PIX', 'CARTAO_CREDITO'] as const).map(m => (
            <button
              key={m}
              onClick={() => setMetodoPag(m)}
              className={`rounded-[2rem] border-2 p-6 font-bold transition-all duration-300 relative overflow-hidden cursor-pointer shadow-sm ${metodoPag === m ? 'border-[#274BB5] bg-white shadow-[0_8px_30px_rgb(39,75,181,0.12)]' : 'border-slate-100 text-slate-500 hover:border-slate-300 bg-white'}`}
            >
              {metodoPag === m && <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[#274BB5] to-[#60A5FA]" />}
              {m === 'PIX' ? (
                <div className="flex flex-col items-center gap-3">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-colors ${metodoPag === m ? 'bg-[#274BB5] text-white shadow-md' : 'bg-slate-50 text-slate-400'}`}>
                    <QrCode className="w-6 h-6" />
                  </div>
                  <span className={`text-sm tracking-wider uppercase ${metodoPag === m ? 'text-slate-900' : ''}`}>PIX</span>
                </div>
              ) : (
                 <div className="flex flex-col items-center gap-3">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-colors ${metodoPag === m ? 'bg-[#274BB5] text-white shadow-md' : 'bg-slate-50 text-slate-400'}`}>
                    <CreditCard className="w-6 h-6" />
                  </div>
                  <span className={`text-sm tracking-wider uppercase ${metodoPag === m ? 'text-slate-900' : ''}`}>Cartão</span>
                </div>
              )}
            </button>
          ))}
        </div>
        
        {metodoPag === 'CARTAO_CREDITO' && (
          <div className="mt-5 p-6 sm:p-8 bg-white rounded-[2rem] border border-slate-200 shadow-sm animate-in fade-in zoom-in-95 duration-300">
            <CartaoForm
              valorCentavos={pedido?.valorFinal ?? 0}
              cpf={usuario?.cpf?.replace(/\D/g, '') ?? ''}
              nomeCompleto={usuario?.nome ?? ''}
              onSubmit={async (token, parcelas) => { setTokenCartao(token); setParcelas(parcelas); }}
              onCancel={() => setMetodoPag('PIX')}
            />
          </div>
        )}
      </div>

      {erroForm && (
        <div className="flex items-center gap-3 bg-red-50/50 border border-red-200 rounded-2xl p-4 text-sm font-semibold text-red-600 shadow-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          {erroForm}
        </div>
      )}

      <div className="pt-6 mt-8 border-t border-slate-100">
        <button
          onClick={finalizarCompra}
          disabled={salvando || (metodoPag === 'CARTAO_CREDITO' && !tokenCartao)}
          className="w-full flex items-center justify-center gap-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none disabled:active:scale-100 text-white font-black rounded-2xl py-4 text-lg transition-all shadow-[0_8px_20px_rgb(5,150,105,0.25)] hover:shadow-[0_12px_25px_rgb(5,150,105,0.35)] active:scale-[0.98] outline-none focus:outline-none cursor-pointer disabled:cursor-not-allowed"
        >
          {salvando ? <Loader2 className="w-6 h-6 animate-spin" /> : <>Pagar {formatarPreco(pedido?.valorFinal ?? 0)}</>}
        </button>
      </div>
    </div>
  );

  const renderFase3Pagamento = () => {
    const pag = pedido?.pagamento;
    if (!pag) return null;

    if (pag.metodoPagamento === 'PIX') {
      return (
        <div className="space-y-8 animate-in fade-in slide-in-from-right-8 duration-500">
          <div className="text-center">
            <div className="w-20 h-20 bg-[#274BB5]/10 rounded-full flex items-center justify-center mx-auto mb-5">
              <QrCode className="w-10 h-10 text-[#274BB5]" />
            </div>
            <h2 className="text-3xl font-black text-slate-900 tracking-tight">Pague com PIX</h2>
            <p className="text-slate-500 font-medium mt-2">Valor total: <span className="font-black text-slate-900">{formatarPreco(pag.valor)}</span></p>
          </div>

          {pag.pixQrCodeBase64 && (
            <div className="flex justify-center">
              <div className="bg-white p-4 rounded-[2rem] shadow-[0_8px_30px_rgb(39,75,181,0.12)] border border-slate-100">
                <img
                  src={`data:image/png;base64,${pag.pixQrCodeBase64}`}
                  alt="QR Code PIX"
                  className="w-56 h-56 rounded-2xl"
                />
              </div>
            </div>
          )}

          {pag.pixCopiaECola && (
            <div className="bg-slate-50 border border-slate-100 rounded-[2rem] p-6 shadow-sm relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-[#274BB5] to-[#60A5FA]" />
              <p className="text-xs font-black text-[#274BB5] mb-3 uppercase tracking-widest text-center">Copia e Cola</p>
              <div className="flex items-center gap-3 bg-white border border-slate-200 rounded-2xl p-2 pl-4">
                <p className="text-xs font-medium text-slate-600 break-all flex-1 font-mono">{pag.pixCopiaECola.slice(0, 45)}...</p>
                <button
                  onClick={() => navigator.clipboard.writeText(pag.pixCopiaECola!)}
                  className="shrink-0 flex items-center justify-center gap-2 px-4 py-3 bg-[#274BB5] hover:bg-[#163FB8] text-white rounded-xl transition-all shadow-md shadow-[#274BB5]/20 font-bold text-xs uppercase tracking-wider cursor-pointer"
                >
                  <Copy className="w-4 h-4" /> Copiar
                </button>
              </div>
            </div>
          )}

          {tempoRestante && !tempoRestante.expirado && (
            <div className="flex justify-center">
              <div className="inline-flex items-center gap-2 text-[#274BB5] bg-blue-50 border border-blue-100 rounded-full px-5 py-2 text-sm font-bold shadow-sm">
                <Clock className="w-4 h-4" />
                Expira em {String(tempoRestante.minutos).padStart(2, '0')}:{String(tempoRestante.segundos).padStart(2, '0')}
              </div>
            </div>
          )}

          <div className="flex items-center justify-center gap-3 text-slate-500 font-medium text-sm pt-4">
            <Loader2 className="w-4 h-4 animate-spin text-[#274BB5]" />
            Aguardando confirmação do pagamento...
          </div>
        </div>
      );
    }

    // Cartão 3DS
    if (checkout3dsUrl) {
      return (
        <Tds3Modal
          externalResourceUrl={checkout3dsUrl}
          creq={checkout3dsCreq ?? ''}
          onClose={() => setCheckout3dsUrl(null)}
          onFailure={() => { setCheckout3dsUrl(null); setErroForm('Autenticação 3DS falhou. Tente novamente.'); }}
          onSuccess={async () => {
            setCheckout3dsUrl(null);
            await carregarPedido(pedido!.id);
            setFase('confirmado');
            clearCookiePedido(slug);
          }}
        />
      );
    }

    return null;
  };

  const renderConfirmado = () => (
    <div className="space-y-6 text-center animate-in fade-in zoom-in-95 duration-500">
      <div className="w-24 h-24 bg-emerald-50 rounded-[2rem] flex items-center justify-center mx-auto shadow-sm border border-emerald-100">
        <CheckCircle className="w-12 h-12 text-emerald-500" />
      </div>
      <div>
        <h2 className="text-3xl font-black text-slate-900 tracking-tight">Inscrição confirmada!</h2>
        <p className="text-slate-500 font-medium mt-2">Os e-mails de confirmação e tickets foram enviados para os participantes.</p>
      </div>

      <div className="space-y-3 text-left max-w-lg mx-auto pt-4">
        {pedido?.inscricoes.map(insc => (
          <div key={insc.id} className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center gap-4 shadow-sm hover:border-[#274BB5] transition-colors">
            <div className="w-12 h-12 rounded-full bg-blue-50 flex items-center justify-center shrink-0">
              <Trophy className="w-6 h-6 text-[#274BB5]" />
            </div>
            <div>
              <p className="font-black text-slate-900 text-lg leading-tight">{insc.nomeAtleta}</p>
              <p className="text-xs font-bold text-slate-500 mt-1 uppercase tracking-wider">{insc.categoria.nome} • {insc.categoria.distancia}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="pt-6">
        <Link
          href={`/eventos/${slug}`}
          className="inline-flex items-center gap-3 bg-slate-900 hover:bg-slate-800 text-white font-black rounded-2xl px-8 py-4 transition-all shadow-[0_8px_20px_rgb(15,23,42,0.2)] active:scale-[0.98]"
        >
          Voltar para a página do evento
        </Link>
      </div>
    </div>
  );

  // ── Render principal ─────────────────────────────────────────────────────

  if (loading) {
    return (
      <LoadingScreen />
    );
  }

  if (erro && !pedido) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white max-w-md w-full rounded-[2rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-8 sm:p-10 text-center border border-slate-100 animate-in fade-in slide-in-from-bottom-8">
          <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-6">
            <AlertCircle className="w-10 h-10 text-red-500" />
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mb-2 tracking-tight">Sessão Expirada</h2>
          <p className="text-slate-500 font-medium mb-8 leading-relaxed">{erro}</p>
          <Link href={`/eventos/${slug}`} className="inline-flex w-full items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-black text-lg rounded-2xl py-4 transition-all shadow-lg shadow-slate-900/20 active:scale-[0.98]">
            Voltar ao evento
          </Link>
        </div>
      </div>
    );
  }

  if (!evento) return null;

  return (
    <div className="min-h-screen bg-slate-50 pb-20 overflow-x-hidden">
      {/* Top Header Simplificado */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-sm shadow-slate-200/50">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between relative">
          <Link
            href={`/eventos/${slug}`}
            className="absolute left-4 z-10 flex items-center justify-center w-10 h-10 text-slate-500 hover:text-[#274BB5] transition-colors"
          >
            <ArrowLeft className="w-6 h-6" />
          </Link>
          
          <div className="w-full flex justify-center">
            <Image
              src="/CP_Horizontal.png"
              alt="Conta Passos"
              width={160}
              height={36}
              className="h-7 w-auto object-contain"
              style={{ filter: "brightness(0) saturate(100%) invert(18%) sepia(56%) saturate(2059%) hue-rotate(211deg) brightness(97%) contrast(92%)" }}
              priority
            />
          </div>

          {pedido && (
            <div className="hidden sm:block absolute right-4 z-10">
              {renderTimer()}
            </div>
          )}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Main Column */}
          <div className="lg:col-span-8 space-y-8">
            
            {/* Steps indicator - Only show if not confirmed/pagamento phase */}
            {fase !== 'confirmado' && fase !== 'pagamento' && (
              <div className="flex items-center justify-between opacity-90 px-4 sm:px-8">
                <div className={`flex flex-col text-[10px] font-black uppercase tracking-widest transition-colors ${step === 'categoria' && fase === 'carrinho' ? 'text-[#274BB5]' : 'text-slate-400'}`}>
                  <span className="flex items-center gap-1.5"><div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] text-white ${step === 'categoria' && fase === 'carrinho' ? 'bg-[#274BB5]' : 'bg-slate-300'}`}>1</div> Ingressos</span>
                </div>
                <div className="flex-1 h-0.5 bg-slate-200 mx-4 rounded-full"></div>
                <div className={`flex flex-col text-[10px] font-black uppercase tracking-widest transition-colors ${(step === 'beneficiario' || step === 'kit') && fase === 'carrinho' ? 'text-[#274BB5]' : 'text-slate-400'}`}>
                  <span className="flex items-center gap-1.5"><div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] text-white ${(step === 'beneficiario' || step === 'kit') && fase === 'carrinho' ? 'bg-[#274BB5]' : 'bg-slate-300'}`}>2</div> Detalhes</span>
                </div>
                <div className="flex-1 h-0.5 bg-slate-200 mx-4 rounded-full"></div>
                <div className={`flex flex-col text-[10px] font-black uppercase tracking-widest transition-colors ${fase === 'checkout' ? 'text-[#274BB5]' : 'text-slate-400'}`}>
                  <span className="flex items-center gap-1.5"><div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] text-white ${fase === 'checkout' ? 'bg-[#274BB5]' : 'bg-slate-300'}`}>3</div> Pagamento</span>
                </div>
              </div>
            )}

            {/* ── Cart Banner (Mobile Only) ─── Aparece no Step 1 quando já há inscrições */}
            {fase === 'carrinho' && step === 'categoria' && inscricoesAtivas.length > 0 && (
              <div className="lg:hidden bg-white rounded-[2rem] border border-slate-200/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-5 sm:p-6 relative overflow-hidden">
                <div className="absolute top-0 left-0 w-full h-1.5 bg-[#274BB5]" />
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-8 h-8 rounded-full bg-emerald-50 flex items-center justify-center shrink-0">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                  </div>
                  <p className="text-sm font-black text-slate-900 tracking-tight">
                    {inscricoesAtivas.length} {inscricoesAtivas.length === 1 ? 'inscrição adicionada' : 'inscrições adicionadas'}
                  </p>
                </div>

                <div className="space-y-2.5 mb-4">
                  {inscricoesAtivas.map(insc => (
                    <div key={insc.id} className="flex items-center justify-between bg-slate-50 rounded-xl px-4 py-3 border border-slate-100">
                      <div className="flex-1 min-w-0 mr-3">
                        <p className="text-sm font-bold text-slate-900 truncate">{insc.nomeAtleta}</p>
                        <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest mt-0.5">{insc.categoria.nome}</p>
                      </div>
                      <p className="text-sm font-black text-[#274BB5] shrink-0">{formatarPreco(insc.valorFinal)}</p>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between mb-5 px-1">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-widest">Total</span>
                  <span className="text-lg font-black text-slate-900 tracking-tight">{formatarPreco(pedido?.valorFinal ?? 0)}</span>
                </div>

                <button
                  onClick={() => {
                    setFase('checkout');
                    setTimeout(() => {
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }, 100);
                  }}
                  className="w-full flex items-center justify-center gap-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[15px] rounded-2xl py-4 transition-all shadow-[0_8px_20px_rgb(5,150,105,0.25)] active:scale-[0.98] cursor-pointer"
                >
                  Avançar Pagamento <ArrowRight className="w-5 h-5" />
                </button>

                <p className="text-center text-[11px] font-semibold text-slate-400 mt-4 tracking-wide">
                  ou adicione mais ingressos abaixo
                </p>
              </div>
            )}

            <div className="bg-white rounded-[2rem] border border-slate-200/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-6 sm:p-10 transition-all">
              {fase === 'carrinho' && step === 'categoria' && renderFase1Categoria()}
              {fase === 'carrinho' && step === 'beneficiario' && renderFase1Beneficiario()}
              {fase === 'carrinho' && step === 'kit' && renderFase1Kit()}
              {fase === 'checkout' && renderFase2Checkout()}
              {fase === 'pagamento' && renderFase3Pagamento()}
              {fase === 'confirmado' && renderConfirmado()}
            </div>
          </div>

          {/* Sticky Sidebar (Cart) */}
          <div className="lg:col-span-4 sticky top-24 space-y-6">
            <div className="bg-white rounded-[2rem] border border-slate-200/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-6 sm:p-8 relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1.5 bg-[#274BB5]" />
              <h3 className="text-xl font-black text-slate-900 mb-6 flex items-center justify-between tracking-tight pt-2">
                Resumo do Pedido
                <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center shadow-sm border border-slate-100">
                  <ShoppingCart className="w-5 h-5 text-slate-500" />
                </div>
              </h3>

              {inscricoesAtivas.length === 0 ? (
                <div className="text-center py-10 bg-slate-50 rounded-2xl border border-slate-100 border-dashed">
                  <div className="w-16 h-16 rounded-full bg-white flex items-center justify-center mx-auto mb-4 shadow-sm">
                    <AlertCircle className="w-6 h-6 text-slate-300" />
                  </div>
                  <p className="text-slate-500 font-semibold text-sm">Seu carrinho está vazio.</p>
                </div>
              ) : (
                <div className="space-y-6">
                  <div className="space-y-5 max-h-[350px] overflow-y-auto pr-2 custom-scrollbar">
                    {inscricoesAtivas.map(insc => (
                      <div key={insc.id} className="flex gap-4 justify-between group bg-slate-50 p-4 rounded-2xl border border-slate-100">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-black text-slate-900 truncate">{insc.nomeAtleta}</p>
                          <p className="text-[11px] font-bold text-slate-500 mt-1 uppercase tracking-widest">{insc.categoria.nome}</p>
                        </div>
                        <div className="text-right shrink-0 flex flex-col justify-between">
                          <p className="text-sm font-black text-[#274BB5]">{formatarPreco(insc.valorFinal)}</p>
                          {fase === 'carrinho' && (
                             <button
                               onClick={() => removerInscricao(insc.id)}
                               className="text-[10px] font-black uppercase tracking-wider text-slate-400 hover:text-red-500 transition-colors mt-2"
                             >
                               Remover
                             </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="border-t-2 border-dashed border-slate-200 pt-6 space-y-4">
                    <div className="flex justify-between text-sm font-bold text-slate-500">
                      <span>Subtotal</span>
                      <span className="text-slate-900">{formatarPreco(pedido?.valorBruto ?? 0)}</span>
                    </div>
                    
                    {(pedido?.valorDesconto ?? 0) > 0 && (
                      <div className="flex justify-between text-sm font-bold text-emerald-600 bg-emerald-50 px-3 py-2 rounded-xl -mx-3 border border-emerald-100">
                        <span>Desconto Aplicado</span>
                        <span>−{formatarPreco(pedido?.valorDesconto ?? 0)}</span>
                      </div>
                    )}

                    {/* Taxa da Plataforma */}
                    {(() => {
                      const valorTaxa = (pedido?.valorFinal ?? 0) - (pedido?.valorBruto ?? 0) + (pedido?.valorDesconto ?? 0);
                      if (valorTaxa <= 0) return null;
                      return (
                        <div className="flex justify-between text-sm font-bold text-slate-500">
                          <div className="flex items-center gap-2">
                            <span>Taxa de Serviço</span>
                            <div className="relative group">
                              <button
                                onClick={() => setShowTaxaTooltip(v => !v)}
                                onBlur={() => setShowTaxaTooltip(false)}
                                className="w-5 h-5 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-colors cursor-pointer focus:outline-none"
                                aria-label="Saiba mais sobre a taxa"
                              >
                                <HelpCircle className="w-3.5 h-3.5 text-slate-500" />
                              </button>
                              <div className={`absolute bottom-full left-1/2 -translate-x-1/2 mb-3 w-64 bg-slate-900 text-white text-xs rounded-xl px-4 py-3 z-50 shadow-2xl pointer-events-none transition-all duration-200 opacity-0 group-hover:opacity-100 translate-y-2 group-hover:translate-y-0`}>
                                <p className="font-semibold leading-relaxed">Taxa de serviço da plataforma Conta Passos. Usada para garantir a segurança da transação e manutenção do sistema.</p>
                                <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-900" />
                              </div>
                            </div>
                          </div>
                          <span className="text-slate-900">+{formatarPreco(valorTaxa)}</span>
                        </div>
                      );
                    })()}

                    <div className="flex justify-between items-center text-2xl font-black text-slate-900 pt-5 border-t border-slate-100 tracking-tight">
                      <span>Total</span>
                      <span className="text-[#274BB5]">{formatarPreco(pedido?.valorFinal ?? 0)}</span>
                    </div>
                  </div>

                  {/* Botão de checkout se estiver na fase carrinho */}
                  {fase === 'carrinho' && (
                    <div className="pt-6">
                      <button
                        onClick={() => {
                          setFase('checkout');
                          setTimeout(() => {
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }, 100);
                        }}
                        className="w-full flex items-center justify-center gap-3 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-lg rounded-2xl py-4 transition-all shadow-[0_8px_20px_rgb(5,150,105,0.25)] active:scale-[0.98] cursor-pointer disabled:cursor-not-allowed"
                      >
                        Avançar Pagamento <ArrowRight className="w-5 h-5" />
                      </button>
                    </div>
                  )}

                  <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 mt-6 block sm:hidden">
                    {pedido && renderTimer()}
                  </div>
                </div>
              )}
            </div>

            {/* Trust badge */}
            <div className="flex items-center justify-center gap-3 text-[10px] font-black text-slate-400 uppercase tracking-widest opacity-80 pt-2 pb-8">
              <CheckCircle className="w-4 h-4 text-emerald-500" />
              <span>Checkout Seguro e Criptografado</span>
            </div>
          </div>
          
        </div>
      </div>
    </div>
  );
}

export default function InscricaoPage() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <InscricaoContent />
    </Suspense>
  );
}
