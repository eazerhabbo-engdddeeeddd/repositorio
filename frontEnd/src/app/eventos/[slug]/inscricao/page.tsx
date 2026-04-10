"use client";

import { useEffect, useState, useCallback, useRef, Suspense } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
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
      <div className={`flex items-center gap-2 text-sm font-bold px-3 py-1.5 rounded-full ${urgente ? 'bg-red-50 text-red-600' : 'bg-amber-50 text-amber-700'}`}>
        <Clock className="w-4 h-4" />
        {String(minutos).padStart(2, '0')}:{String(segundos).padStart(2, '0')}
      </div>
    );
  };

  const renderFase1Categoria = () => (
    <div className="space-y-6">
      <div className="border-b border-slate-100 pb-6 mb-2">
        <h2 className="text-2xl font-black text-slate-900 tracking-tight">Selecione uma categoria</h2>
        <p className="text-sm font-semibold text-slate-500 mt-1">Escolha a corrida que melhor se adapta a você.</p>
      </div>
      
      <div className="grid gap-4">
        {evento?.categorias.filter(c => {
          const vagas = c.vagasTotal;
          const ocupadas = c.vagasOcupadas + c.vagasReservadasAtivas;
          return vagas === null || ocupadas < vagas;
        }).map(cat => (
          <button
            key={cat.id}
            onClick={() => { setCategoriaSelec(cat); setStep('beneficiario'); setErroForm(null); }}
            className="w-full text-left bg-white border-2 border-slate-100 hover:border-[#ed7424] hover:shadow-lg hover:shadow-orange-500/10 transition-all rounded-[1.5rem] p-6 group relative overflow-hidden cursor-pointer"
          >
            <div className="absolute inset-y-0 left-0 w-1.5 bg-[#ed7424] opacity-0 group-hover:opacity-100 transition-opacity"></div>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-black text-slate-900 text-xl group-hover:text-[#ed7424] transition-colors">{cat.nome}</p>
                <p className="text-sm font-bold text-slate-500 mt-1">{cat.distancia}</p>
              </div>
              <div className="text-right flex items-center gap-4">
                <p className="text-2xl font-black text-slate-900">{formatarPreco(cat.valor)}</p>
                <div className="w-10 h-10 rounded-full bg-slate-50 group-hover:bg-orange-50 flex items-center justify-center transition-colors">
                  <ArrowRight className="w-5 h-5 text-slate-400 group-hover:text-[#ed7424]" />
                </div>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );

  const renderFase1Beneficiario = () => (
    <div className="space-y-8">
      <div className="flex items-center gap-4 border-b border-slate-100 pb-6">
        <button onClick={() => { setStep('categoria'); setCategoriaSelec(null); }} className="p-2.5 bg-slate-50 hover:bg-slate-100 text-slate-500 rounded-xl border border-slate-200 transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">Para quem é este ingresso?</h2>
          <p className="text-sm font-semibold text-slate-500 mt-0.5">{categoriaSelec?.nome} <span className="mx-2">•</span> <span className="text-[#ed7424] font-bold">{formatarPreco(categoriaSelec?.valor ?? 0)}</span></p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Para mim */}
        <button
          onClick={() => setTipoDestino('eu')}
          className={`rounded-2xl border-2 p-6 text-left transition-all cursor-pointer ${tipoDestino === 'eu' ? 'border-[#ed7424] bg-orange-50/50 ring-4 ring-orange-500/10' : 'border-slate-100 hover:border-slate-200 shadow-sm'}`}
        >
          <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-4 ${tipoDestino === 'eu' ? 'bg-[#ed7424] text-white' : 'bg-slate-100 text-slate-400'}`}>
            <User className="w-6 h-6" />
          </div>
          <p className="font-black text-lg text-slate-900">Para mim</p>
          {usuario ? <p className="text-sm font-medium text-slate-500 mt-1">{usuario.nome}</p> : <p className="text-sm font-medium text-slate-400 mt-1">Usar meus dados de login</p>}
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
          className={`rounded-2xl border-2 p-6 text-left transition-all cursor-pointer ${tipoDestino === 'outro' ? 'border-[#ed7424] bg-orange-50/50 ring-4 ring-orange-500/10' : 'border-slate-100 hover:border-slate-200 shadow-sm'}`}
        >
          <div className={`w-12 h-12 rounded-full flex items-center justify-center mb-4 ${tipoDestino === 'outro' ? 'bg-[#ed7424] text-white' : 'bg-slate-100 text-slate-400'}`}>
            <Users className="w-6 h-6" />
          </div>
          <p className="font-black text-lg text-slate-900">Outra pessoa</p>
          <p className="text-sm font-medium text-slate-400 mt-1">Preencher dados novos</p>
        </button>
      </div>

      {/* Formulário beneficiário */}
      {tipoDestino && (
        <div className="space-y-6 bg-slate-50/80 rounded-3xl p-6 sm:p-8 border border-slate-100">
          {tipoDestino === 'eu' && usuario ? (
            <div className="space-y-4">
              <div className="p-5 bg-white rounded-2xl border border-slate-200 shadow-sm">
                <p className="font-black text-lg text-slate-900">{usuario.nome}</p>
                <div className="flex gap-4 mt-2">
                  <p className="text-sm font-medium text-slate-500">{usuario.email}</p>
                  {usuario.cpf && (
                    <p className="text-sm font-medium text-slate-500">CPF: <span className="text-slate-700">{formatarCPF(usuario.cpf)}</span></p>
                  )}
                </div>
              </div>
              {/* Se perfil incompleto (campos ausentes), solicitar os que faltam */}
              {(!usuario.cpf || !usuario.dataNascimento || !usuario.telefone || !usuario.cidade || !usuario.estado) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-amber-50 border border-amber-200 rounded-xl p-4">
                  <p className="sm:col-span-2 text-xs font-bold text-amber-700">Complete seu perfil para continuar:</p>
                  {!usuario.cpf && (
                    <div className="sm:col-span-2">
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-bold text-slate-500">CPF</label>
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
                          className="flex items-center gap-1.5 text-xs font-bold text-slate-900 hover:text-[#ed7424] disabled:text-slate-400 disabled:cursor-not-allowed transition-colors"
                          title="Buscar dados pelo CPF"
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
                        className={`w-full border rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424] ${formBenef.cpf.replace(/\D/g,'').length === 11 && !validarCPF(formBenef.cpf) ? 'border-red-400 bg-red-50' : 'border-slate-200'}`}
                      />
                      {formBenef.cpf.replace(/\D/g,'').length === 11 && !validarCPF(formBenef.cpf) && (
                        <p className="text-xs text-red-500 mt-1">CPF inválido</p>
                      )}
                    </div>
                  )}
                  {!usuario.dataNascimento && (
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1">Data de nascimento</label>
                      <input type="date" value={formBenef.dataNascimento} onChange={e => setFormBenef(prev => ({ ...prev, dataNascimento: e.target.value }))} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424]" />
                    </div>
                  )}
                  {!usuario.telefone && (
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1">Telefone</label>
                      <input type="tel" placeholder="(00) 00000-0000" value={formBenef.telefone} onChange={e => setFormBenef(prev => ({ ...prev, telefone: e.target.value }))} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424]" />
                    </div>
                  )}
                  {!usuario.cidade && (
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1">Cidade</label>
                      <input type="text" value={formBenef.cidade} onChange={e => setFormBenef(prev => ({ ...prev, cidade: e.target.value }))} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424]" />
                    </div>
                  )}
                  {!usuario.estado && (
                    <div>
                      <label className="block text-xs font-bold text-slate-500 mb-1">Estado</label>
                      <select value={formBenef.estado} onChange={e => setFormBenef(prev => ({ ...prev, estado: e.target.value }))} className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424]"><option value="">UF</option>{ESTADOS_BR.map(uf => <option key={uf} value={uf}>{uf}</option>)}</select>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {([
                { key: 'nome', label: 'Nome completo', type: 'text', full: true },
                { key: 'email', label: 'Email', type: 'email', full: true },
                { key: 'dataNascimento', label: 'Data de nascimento', type: 'date' },
                { key: 'telefone', label: 'Telefone', type: 'tel', placeholder: '(00) 00000-0000' },
                { key: 'cidade', label: 'Cidade', type: 'text' },
              ] as { key: keyof BeneficiarioForm; label: string; type: string; full?: boolean; placeholder?: string }[]).map(({ key, label, type, full, placeholder }) => (
                <div key={key} className={full ? 'sm:col-span-2' : ''}>
                  <label className="block text-xs font-bold text-slate-500 mb-1.5 uppercase tracking-wider">{label}</label>
                  <input
                    type={type}
                    placeholder={placeholder}
                    value={formBenef[key]}
                    onChange={e => setFormBenef(prev => ({ ...prev, [key]: e.target.value }))}
                    className="w-full border border-slate-200 bg-white rounded-xl px-4 py-3.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424] transition-all"
                  />
                </div>
              ))}
              {/* CPF com máscara, validação e lookup API Brasil */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">CPF</label>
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
                    className="flex items-center gap-1.5 text-xs font-bold text-slate-900 hover:text-[#ed7424] disabled:text-slate-400 disabled:cursor-not-allowed transition-colors"
                    title="Buscar dados pelo CPF"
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
                  className={`w-full border rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424] ${formBenef.cpf.replace(/\D/g,'').length === 11 && !validarCPF(formBenef.cpf) ? 'border-red-400 bg-red-50' : 'border-slate-200'}`}
                />
                {formBenef.cpf.replace(/\D/g,'').length === 11 && !validarCPF(formBenef.cpf) && (
                  <p className="text-xs text-red-500 mt-1">CPF inválido</p>
                )}
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Sexo</label>
                <select
                  value={formBenef.sexo}
                  onChange={e => setFormBenef(prev => ({ ...prev, sexo: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424]"
                >
                  <option value="">Selecionar</option>
                  <option value="M">Masculino</option>
                  <option value="F">Feminino</option>
                  <option value="NAO_INFORMAR">Prefiro não informar</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Estado</label>
                <select
                  value={formBenef.estado}
                  onChange={e => setFormBenef(prev => ({ ...prev, estado: e.target.value }))}
                  className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424]"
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
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl p-3 text-sm text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {erroForm}
        </div>
      )}

      <div className="flex gap-3">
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
            className="flex-1 flex items-center justify-center gap-2 bg-[#ed7424] hover:bg-[#de5a1a] text-white font-bold rounded-2xl py-3 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            Próximo: Kit <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            onClick={adicionarInscricao}
            disabled={salvando}
            className="flex-1 flex items-center justify-center gap-2 bg-[#ed7424] hover:bg-[#de5a1a] disabled:opacity-50 text-white font-bold rounded-2xl py-3 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {salvando ? <Loader2 className="w-5 h-5 animate-spin" /> : <><Plus className="w-4 h-4" /> Adicionar ao carrinho</>}
          </button>
        )}
      </div>
    </div>
  );

  const kitAtual = kitsDisponiveis.find((k: any) => k.id === kitSelecionado) ?? null;
  const itensObrigatorios: any[] = kitAtual?.itens?.filter((i: any) => !i.isOpcional) ?? [];
  const itensOpcionais: any[] = kitAtual?.itens?.filter((i: any) => i.isOpcional) ?? [];

  const renderFase1Kit = () => (
    <div className="space-y-8">
      <div className="flex items-center gap-4 border-b border-slate-100 pb-6">
        <button onClick={() => setStep('beneficiario')} className="p-2.5 bg-slate-50 hover:bg-slate-100 text-slate-500 rounded-xl border border-slate-200 transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">Selecione seu Kit</h2>
          <p className="text-sm font-semibold text-slate-500 mt-0.5">Complemente sua experiência no evento</p>
        </div>
      </div>

      {kitsDisponiveis.length === 0 && (
        <p className="text-slate-500 text-sm">Nenhum kit disponível para esta categoria.</p>
      )}

      {/* Seleção do kit */}
      {kitsDisponiveis.map((kit: any) => (
        <button
          key={kit.id}
          onClick={() => { setKitSelecionado(kit.id === kitSelecionado ? null : kit.id); setKitSelecoes({}); setExtrasSelecao([]); }}
          className={`w-full text-left rounded-2xl border-2 p-4 transition-all cursor-pointer ${kitSelecionado === kit.id ? 'border-[#ed7424] bg-orange-50' : 'border-slate-200 hover:border-slate-300'}`}
        >
          <p className="font-bold text-slate-900">{kit.nome}</p>
          {kit.descricao && <p className="text-sm text-slate-500 mt-0.5">{kit.descricao}</p>}
        </button>
      ))}

      {/* Itens obrigatórios com tamanho */}
      {kitAtual && itensObrigatorios.filter((i: any) => i.temTamanhos).length > 0 && (
        <div className="bg-slate-50 rounded-2xl p-4 space-y-3">
          <p className="text-sm font-bold text-slate-700">Itens inclusos:</p>
          {itensObrigatorios.filter((i: any) => i.temTamanhos).map((item: any) => (
            <div key={item.id} className="pt-2">
              <label className="block text-[11px] font-black text-slate-500 mb-2 uppercase tracking-widest">{item.nome}</label>
              <div className="flex flex-wrap gap-2">
                {item.tamanhos.map((t: any) => {
                  const isSelected = kitSelecoes[item.id] === t.nome;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setKitSelecoes(prev => ({ ...prev, [item.id]: t.nome }))}
                      className={`px-4 py-2 rounded-xl text-sm font-bold border-2 transition-all cursor-pointer ${
                        isSelected 
                          ? 'border-[#ed7424] bg-[#ed7424] text-white shadow-md shadow-orange-500/20 scale-105' 
                          : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 active:scale-95'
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
        <div className="bg-slate-50 rounded-2xl p-4 space-y-3">
          <p className="text-sm font-bold text-slate-700">Itens opcionais:</p>
          {itensOpcionais.map((item: any) => {
            const selecionado = extrasSelecao.some(e => e.itemId === item.id);
            const esgotado = item.quantidade !== null && item.quantidadeUsada >= item.quantidade + item.quantidadeExtra;
            return (
              <div key={item.id} className={`rounded-xl border-2 p-3 transition-all ${selecionado ? 'border-[#ed7424] bg-orange-50' : 'border-slate-200'} ${esgotado ? 'opacity-50' : ''}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-bold text-sm text-slate-900">{item.nome}</p>
                    {item.preco ? <p className="text-xs text-[#ed7424] font-bold">+{(item.preco / 100).toFixed(2).replace('.', ',')}</p> : <p className="text-xs text-green-600">Incluso</p>}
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
                    className={`text-xs font-bold px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${selecionado ? 'bg-[#ed7424] text-white' : 'bg-slate-200 text-slate-700 hover:bg-slate-300'}`}
                  >
                    {selecionado ? 'Remover' : 'Adicionar'}
                  </button>
                </div>
                {/* Tamanho do extra opcional */}
                {selecionado && item.temTamanhos && (
                  <div className="mt-4 pt-4 border-t border-slate-100">
                    <label className="block text-[10px] font-black text-slate-400 mb-2 uppercase tracking-widest">Tamanho ({item.nome})</label>
                    <div className="flex flex-wrap gap-2">
                      {item.tamanhos.map((t: any) => {
                        const currentSize = extrasSelecao.find(e => e.itemId === item.id)?.tamanho;
                        const isSelected = currentSize === t.nome;
                        return (
                          <button
                            key={t.id}
                            onClick={() => setExtrasSelecao(prev => prev.map(ex => ex.itemId === item.id ? { ...ex, tamanho: t.nome } : ex))}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold border-2 transition-all cursor-pointer ${
                              isSelected 
                                ? 'border-[#ed7424] bg-[#ed7424] text-white shadow-sm shadow-orange-500/20 scale-105' 
                                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 active:scale-95'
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
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl p-3 text-sm text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {erroForm}
        </div>
      )}

      <button
        onClick={adicionarInscricao}
        disabled={salvando}
        className="w-full flex items-center justify-center gap-2 bg-[#ed7424] hover:bg-[#de5a1a] disabled:opacity-50 text-white font-bold rounded-2xl py-3 transition-colors"
      >
        {salvando ? <Loader2 className="w-5 h-5 animate-spin" /> : <><Plus className="w-4 h-4" /> Adicionar ao carrinho</>}
      </button>
    </div>
  );

  const renderFase2Checkout = () => (
    <div className="space-y-8">
      <div className="flex items-center gap-4 border-b border-slate-100 pb-6">
        <button onClick={() => setFase('carrinho')} className="p-2.5 bg-slate-50 hover:bg-slate-100 text-slate-500 rounded-xl border border-slate-200 transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">Finalizar compra</h2>
          <p className="text-sm font-semibold text-slate-500 mt-0.5">Escolha a forma de pagamento</p>
        </div>
      </div>

      {/* Cupom */}
      <div className="bg-slate-50/80 border border-slate-200 border-dashed rounded-2xl p-5 space-y-3">
        <p className="font-extrabold text-slate-700 text-sm flex items-center gap-2">
          <Tag className="w-4 h-4 text-slate-400" /> Possui cupom de desconto?
        </p>
        {pedido?.cupomId ? (
          <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">
            <p className="text-sm font-bold text-emerald-700">Cupom aplicado com sucesso!</p>
            <button onClick={removerCupom} className="text-emerald-600 hover:text-red-600 font-bold text-xs uppercase transition-colors flex items-center gap-1">
              Remover
            </button>
          </div>
        ) : (
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Digite seu cupom"
              value={cupomCodigo}
              onChange={e => setCupomCodigo(e.target.value.toUpperCase())}
              className="flex-1 border border-slate-200 bg-white rounded-xl px-4 py-3 text-sm font-bold placeholder:font-medium placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424] transition-all"
            />
            <button
              onClick={aplicarCupom}
              disabled={aplicandoCupom || !cupomCodigo.trim()}
              className="px-6 py-3 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-sm font-extrabold rounded-xl transition-colors"
            >
              {aplicandoCupom ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Aplicar'}
            </button>
          </div>
        )}
      </div>

      {/* Método de pagamento */}
      <div className="space-y-4">
        <p className="font-extrabold text-slate-900 text-lg">Forma de pagamento</p>
        <div className="grid grid-cols-2 gap-3">
          {(['PIX', 'CARTAO_CREDITO'] as const).map(m => (
            <button
              key={m}
              onClick={() => setMetodoPag(m)}
              className={`rounded-2xl border-2 p-5 font-bold transition-all relative overflow-hidden cursor-pointer ${metodoPag === m ? 'border-[#ed7424] bg-orange-50 text-[#ed7424] ring-4 ring-orange-500/10' : 'border-slate-200 text-slate-500 hover:border-slate-300 bg-white'}`}
            >
              {m === 'PIX' ? (
                <div className="flex flex-col items-center gap-2">
                  <QrCode className={`w-6 h-6 ${metodoPag === m ? 'text-[#ed7424]' : 'text-slate-400'}`} />
                  <span>PIX</span>
                </div>
              ) : (
                 <div className="flex flex-col items-center gap-2">
                  <CreditCard className={`w-6 h-6 ${metodoPag === m ? 'text-[#ed7424]' : 'text-slate-400'}`} />
                  <span>Cartão</span>
                </div>
              )}
            </button>
          ))}
        </div>
        
        {metodoPag === 'CARTAO_CREDITO' && (
          <div className="mt-4 p-5 bg-slate-50 rounded-2xl border border-slate-200/60">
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
        <div className="flex items-center gap-3 bg-red-50 border border-red-200 rounded-xl p-4 text-sm font-semibold text-red-700">
          <AlertCircle className="w-5 h-5 shrink-0" />
          {erroForm}
        </div>
      )}

      <div className="pt-4 mt-8 border-t border-slate-100">
        <button
          onClick={finalizarCompra}
          disabled={salvando || (metodoPag === 'CARTAO_CREDITO' && !tokenCartao)}
          className="w-full flex items-center justify-center gap-2 bg-[#ed7424] hover:bg-[#de5a1a] disabled:opacity-50 disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none disabled:active:scale-100 text-white font-black rounded-2xl py-4 text-lg transition-all shadow-xl shadow-orange-500/30 active:scale-[0.98] outline-none focus:outline-none cursor-pointer disabled:cursor-not-allowed"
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
        <div className="space-y-6">
          <div className="text-center">
            <div className="w-16 h-16 bg-orange-50 rounded-full flex items-center justify-center mx-auto mb-4">
              <QrCode className="w-8 h-8 text-[#ed7424]" />
            </div>
            <h2 className="text-2xl font-extrabold text-slate-900">Pague com PIX</h2>
            <p className="text-slate-500 mt-1">{formatarPreco(pag.valor)}</p>
          </div>

          {pag.pixQrCodeBase64 && (
            <div className="flex justify-center">
              <img
                src={`data:image/png;base64,${pag.pixQrCodeBase64}`}
                alt="QR Code PIX"
                className="w-48 h-48 rounded-2xl border border-slate-200 p-2"
              />
            </div>
          )}

          {pag.pixCopiaECola && (
            <div className="bg-slate-50 rounded-2xl p-4">
              <p className="text-xs font-bold text-slate-500 mb-2">Copia e Cola</p>
              <div className="flex items-center gap-2">
                <p className="text-xs text-slate-700 break-all flex-1 font-mono">{pag.pixCopiaECola.slice(0, 40)}...</p>
                <button
                  onClick={() => navigator.clipboard.writeText(pag.pixCopiaECola!)}
                  className="shrink-0 p-2 hover:bg-slate-200 rounded-xl transition-colors"
                >
                  <Copy className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {tempoRestante && !tempoRestante.expirado && (
            <div className="flex items-center justify-center gap-2 text-amber-700 bg-amber-50 rounded-xl p-3 text-sm font-bold">
              <Clock className="w-4 h-4" />
              Expira em {String(tempoRestante.minutos).padStart(2, '0')}:{String(tempoRestante.segundos).padStart(2, '0')}
            </div>
          )}

          <p className="text-center text-slate-400 text-sm">Aguardando confirmação do pagamento...</p>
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
    <div className="space-y-6 text-center">
      <div className="w-20 h-20 bg-green-50 rounded-full flex items-center justify-center mx-auto">
        <CheckCircle className="w-10 h-10 text-green-500" />
      </div>
      <div>
        <h2 className="text-2xl font-extrabold text-slate-900">Inscrição confirmada!</h2>
        <p className="text-slate-500 mt-2">Os e-mails de confirmação foram enviados para cada participante.</p>
      </div>

      <div className="space-y-3 text-left">
        {pedido?.inscricoes.map(insc => (
          <div key={insc.id} className="bg-white border border-green-200 rounded-2xl p-4">
            <div className="flex items-center gap-3">
              <Trophy className="w-5 h-5 text-[#ed7424]" />
              <div>
                <p className="font-bold text-slate-900">{insc.nomeAtleta}</p>
                <p className="text-sm text-slate-500">{insc.categoria.nome} — {insc.categoria.distancia}</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <Link
        href={`/eventos/${slug}`}
        className="inline-flex items-center gap-2 bg-[#ed7424] hover:bg-[#de5a1a] text-white font-bold rounded-2xl px-6 py-3 transition-colors"
      >
        Voltar ao evento
      </Link>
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
        <div className="bg-white max-w-md w-full rounded-[2rem] shadow-xl p-8 text-center border border-slate-100">
          <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-6">
            <AlertCircle className="w-10 h-10 text-red-500" />
          </div>
          <h2 className="text-2xl font-black text-slate-900 mb-2">Ops! Tempo esgotado</h2>
          <p className="text-slate-500 font-medium mb-8">{erro}</p>
          <Link href={`/eventos/${slug}`} className="inline-flex w-full items-center justify-center gap-2 bg-[#ed7424] hover:bg-[#de5a1a] text-white font-bold rounded-2xl py-4 transition-colors shadow-lg shadow-orange-500/20 active:scale-[0.98]">
            Voltar ao evento
          </Link>
        </div>
      </div>
    );
  }

  if (!evento) return null;

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      {/* Top Header Simplificado */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-sm shadow-slate-200/50">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <Link
            href={`/eventos/${slug}`}
            className="flex items-center gap-2.5 text-sm font-extrabold text-slate-500 hover:text-slate-900 transition-colors uppercase tracking-wider"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Voltar para</span> evento
          </Link>
          {pedido && (
            <div className="hidden sm:block">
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
              <div className="flex items-center justify-between opacity-90 px-2">
                <div className={`flex flex-col text-xs font-black uppercase tracking-widest transition-colors ${step === 'categoria' && fase === 'carrinho' ? 'text-[#ed7424]' : 'text-slate-400'}`}>
                  <span>1. Ingressos</span>
                </div>
                <div className="flex-1 h-0.5 bg-slate-200 mx-4 rounded-full"></div>
                <div className={`flex flex-col text-xs font-black uppercase tracking-widest transition-colors ${step === 'beneficiario' || step === 'kit' ? 'text-[#ed7424]' : 'text-slate-400'}`}>
                  <span>2. Detalhes</span>
                </div>
                <div className="flex-1 h-0.5 bg-slate-200 mx-4 rounded-full"></div>
                <div className={`flex flex-col text-xs font-black uppercase tracking-widest transition-colors ${fase === 'checkout' ? 'text-[#ed7424]' : 'text-slate-400'}`}>
                  <span>3. Pagamento</span>
                </div>
              </div>
            )}

            <div className="bg-white rounded-[2rem] border border-slate-200/60 shadow-xl shadow-slate-200/20 p-6 sm:p-10 transition-all">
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
            <div className="bg-white rounded-[2rem] border border-slate-200/60 shadow-2xl shadow-slate-200/30 p-8">
              <h3 className="text-xl font-extrabold text-slate-900 mb-6 flex items-center justify-between tracking-tight">
                Resumo do Pedido
                <div className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center">
                  <ShoppingCart className="w-5 h-5 text-slate-400" />
                </div>
              </h3>

              {inscricoesAtivas.length === 0 ? (
                <div className="text-center py-8">
                  <div className="w-16 h-16 rounded-full bg-slate-50 flex items-center justify-center mx-auto mb-4">
                    <AlertCircle className="w-6 h-6 text-slate-300" />
                  </div>
                  <p className="text-slate-500 font-semibold text-sm">Nenhum ingresso no<br/> seu carrinho ainda.</p>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="space-y-4 max-h-[300px] overflow-y-auto pr-2 custom-scrollbar">
                    {inscricoesAtivas.map(insc => (
                      <div key={insc.id} className="flex gap-4 justify-between group">
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-extrabold text-slate-900 truncate">{insc.nomeAtleta}</p>
                          <p className="text-xs font-bold text-slate-500 mt-0.5">{insc.categoria.nome}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-black text-slate-900">{formatarPreco(insc.valorFinal)}</p>
                          {fase === 'carrinho' && (
                             <button
                               onClick={() => removerInscricao(insc.id)}
                               className="text-[10px] font-black uppercase tracking-wider text-slate-400 hover:text-red-500 transition-colors mt-1.5 opacity-0 group-hover:opacity-100"
                             >
                               Remover
                             </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="border-t-2 border-dashed border-slate-100 pt-5 space-y-3">
                    <div className="flex justify-between text-sm font-bold text-slate-500">
                      <span>Subtotal</span>
                      <span>{formatarPreco(pedido?.valorBruto ?? 0)}</span>
                    </div>
                    
                    {(pedido?.valorDesconto ?? 0) > 0 && (
                      <div className="flex justify-between text-sm font-bold text-emerald-600 bg-emerald-50 px-3 py-1.5 rounded-lg -mx-3">
                        <span>Desconto</span>
                        <span>−{formatarPreco(pedido?.valorDesconto ?? 0)}</span>
                      </div>
                    )}

                    {/* Taxa da Plataforma */}
                    {(() => {
                      const valorTaxa = (pedido?.valorFinal ?? 0) - (pedido?.valorBruto ?? 0) + (pedido?.valorDesconto ?? 0);
                      if (valorTaxa <= 0) return null;
                      return (
                        <div className="flex justify-between text-sm font-bold text-slate-500">
                          <div className="flex items-center gap-1.5">
                            <span>Taxa da Plataforma</span>
                            <div className="relative">
                              <button
                                onClick={() => setShowTaxaTooltip(v => !v)}
                                onBlur={() => setShowTaxaTooltip(false)}
                                className="w-4 h-4 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-colors cursor-pointer focus:outline-none peer"
                                aria-label="Saiba mais sobre a taxa"
                              >
                                <HelpCircle className="w-3 h-3 text-slate-400" />
                              </button>
                              <div className={`absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 bg-slate-900 text-white text-xs rounded-xl px-3 py-2.5 z-50 shadow-xl pointer-events-none transition-opacity duration-150 peer-hover:opacity-100 ${showTaxaTooltip ? 'opacity-100' : 'opacity-0'}`}>
                                <p className="font-semibold leading-relaxed">Taxa de serviço de 10% cobrada pela plataforma Conta Passos. Este valor é destinado à manutenção contínua e melhorias da plataforma.</p>
                                <div className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-900" />
                              </div>
                            </div>
                          </div>
                          <span>+{formatarPreco(valorTaxa)}</span>
                        </div>
                      );
                    })()}

                    <div className="flex justify-between text-xl font-black text-slate-900 pt-4 border-t border-slate-100 mt-4 tracking-tight">
                      <span>Total</span>
                      <span className="text-[#ed7424]">{formatarPreco(pedido?.valorFinal ?? 0)}</span>
                    </div>
                  </div>

                  {/* Botão de checkout se estiver na fase carrinho */}
                  {fase === 'carrinho' && (
                    <div className="pt-6">
                      <button
                        onClick={() => setFase('checkout')}
                        className="w-full flex items-center justify-center gap-2 bg-[#ed7424] hover:bg-[#de5a1a] text-white font-extrabold rounded-xl py-4 transition-all shadow-xl shadow-orange-500/25 hover:-translate-y-0.5 cursor-pointer disabled:cursor-not-allowed"
                      >
                        Avançar Pagamento <ArrowRight className="w-5 h-5" />
                      </button>
                    </div>
                  )}

                  <div className="bg-amber-50 border border-amber-200/50 rounded-xl p-4 mt-6 block sm:hidden">
                    {pedido && renderTimer()}
                  </div>
                </div>
              )}
            </div>

            {/* Trust badge */}
            <div className="flex items-center justify-center gap-3 text-[10px] font-black text-slate-400 uppercase tracking-widest opacity-80 pt-4">
              <CheckCircle className="w-4 h-4 text-emerald-500" />
              <span>Checkout 100% seguro e criptografado</span>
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
