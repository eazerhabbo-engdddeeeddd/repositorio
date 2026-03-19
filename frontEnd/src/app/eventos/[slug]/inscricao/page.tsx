"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch, API_BASE } from "@/lib/api";
import {
  ArrowLeft, ArrowRight, Plus, Trash2, ShoppingCart,
  User, Users, CreditCard, CheckCircle, XCircle, Loader2,
  Clock, Tag, Copy, QrCode, AlertCircle, ChevronDown, ChevronUp,
  Trophy,
} from "lucide-react";
import { CartaoForm } from "@/components/pagamento/CartaoForm";
import Tds3Modal from "@/components/pagamento/Tds3Modal";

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
  cpf: string;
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

  // Timer
  const [tempoRestante, setTempoRestante] = useState<{ minutos: number; segundos: number; expirado: boolean } | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const pollingRef = useRef<NodeJS.Timeout | null>(null);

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
            cpf: usuario.cpf.replace(/\D/g, ''),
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

      const res = await apiFetch(`/pedidos/${pedidoAtual.id}/adicionar-inscricao`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          categoriaId: categoriaSelec.id,
          beneficiario,
          kitId: kitSelecionado ?? undefined,
          kitSelecoes: Object.keys(kitSelecoes).length > 0 ? kitSelecoes : undefined,
          extrasSelecao,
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
    <div className="space-y-4">
      <h2 className="text-xl font-extrabold text-slate-900">Selecione uma categoria</h2>
      {evento?.categorias.filter(c => {
        const vagas = c.vagasTotal;
        const ocupadas = c.vagasOcupadas + c.vagasReservadasAtivas;
        return vagas === null || ocupadas < vagas;
      }).map(cat => (
        <button
          key={cat.id}
          onClick={() => { setCategoriaSelec(cat); setStep('beneficiario'); setErroForm(null); }}
          className="w-full text-left bg-white border border-slate-200 hover:border-[#ed7424] hover:shadow-md transition-all rounded-2xl p-5 group"
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="font-extrabold text-slate-900 text-lg">{cat.nome}</p>
              <p className="text-sm text-slate-500">{cat.distancia}</p>
            </div>
            <div className="text-right">
              <p className="text-xl font-black text-[#ed7424]">{formatarPreco(cat.valor)}</p>
              {cat.vagasTotal && (
                <p className="text-xs text-slate-400">{cat.vagasTotal - cat.vagasOcupadas - cat.vagasReservadasAtivas} vagas</p>
              )}
            </div>
          </div>
        </button>
      ))}
    </div>
  );

  const renderFase1Beneficiario = () => (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <button onClick={() => { setStep('categoria'); setCategoriaSelec(null); }} className="p-2 hover:bg-slate-100 rounded-xl transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Para quem é este ingresso?</h2>
          <p className="text-sm text-slate-500">{categoriaSelec?.nome} — {formatarPreco(categoriaSelec?.valor ?? 0)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {/* Para mim */}
        <button
          onClick={() => setTipoDestino('eu')}
          className={`rounded-2xl border-2 p-5 text-left transition-all ${tipoDestino === 'eu' ? 'border-[#ed7424] bg-orange-50' : 'border-slate-200 hover:border-slate-300'}`}
        >
          <User className="w-6 h-6 mb-2 text-[#ed7424]" />
          <p className="font-extrabold text-slate-900">Para mim</p>
          {usuario ? <p className="text-sm text-slate-500 mt-1">{usuario.nome}</p> : <p className="text-sm text-slate-400 mt-1">Preencher meus dados</p>}
        </button>

        {/* Para outra pessoa */}
        <button
          onClick={() => setTipoDestino('outro')}
          className={`rounded-2xl border-2 p-5 text-left transition-all ${tipoDestino === 'outro' ? 'border-[#ed7424] bg-orange-50' : 'border-slate-200 hover:border-slate-300'}`}
        >
          <Users className="w-6 h-6 mb-2 text-slate-500" />
          <p className="font-extrabold text-slate-900">Para outra pessoa</p>
          <p className="text-sm text-slate-400 mt-1">Preencher dados do participante</p>
        </button>
      </div>

      {/* Formulário beneficiário */}
      {tipoDestino && (
        <div className="space-y-4 bg-slate-50 rounded-2xl p-5">
          {tipoDestino === 'eu' && usuario ? (
            <div className="space-y-3">
              <div className="p-4 bg-white rounded-xl border border-slate-200">
                <p className="font-bold text-slate-900">{usuario.nome}</p>
                <p className="text-sm text-slate-500">{usuario.email}</p>
                <p className="text-sm text-slate-500">CPF: {formatarCPF(usuario.cpf)}</p>
              </div>
              {/* Se perfil incompleto (campos NOT-NULL ausentes), solicitar os que faltam */}
              {(!usuario.dataNascimento || !usuario.telefone || !usuario.cidade || !usuario.estado) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-amber-50 border border-amber-200 rounded-xl p-4">
                  <p className="sm:col-span-2 text-xs font-bold text-amber-700">Complete seu perfil para continuar:</p>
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
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { key: 'nome', label: 'Nome completo', type: 'text', full: true },
                { key: 'email', label: 'Email', type: 'email', full: true },
                { key: 'cpf', label: 'CPF', type: 'text', placeholder: '000.000.000-00' },
                { key: 'dataNascimento', label: 'Data de nascimento', type: 'date' },
                { key: 'telefone', label: 'Telefone', type: 'tel', placeholder: '(00) 00000-0000' },
                { key: 'cidade', label: 'Cidade', type: 'text' },
              ].map(({ key, label, type, full, placeholder }) => (
                <div key={key} className={full ? 'sm:col-span-2' : ''}>
                  <label className="block text-xs font-bold text-slate-500 mb-1">{label}</label>
                  <input
                    type={type}
                    placeholder={placeholder}
                    value={(formBenef as any)[key]}
                    onChange={e => setFormBenef(prev => ({ ...prev, [key]: e.target.value }))}
                    className="w-full border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424]"
                  />
                </div>
              ))}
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
              if (!tipoDestino) { setErroForm('Selecione para quem é o ingresso'); return; }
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
            disabled={!tipoDestino}
            className="flex-1 flex items-center justify-center gap-2 bg-[#ed7424] hover:bg-[#de5a1a] disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold rounded-2xl py-3 transition-colors"
          >
            Próximo: Kit <ArrowRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            onClick={adicionarInscricao}
            disabled={!tipoDestino || salvando}
            className="flex-1 flex items-center justify-center gap-2 bg-[#ed7424] hover:bg-[#de5a1a] disabled:opacity-50 text-white font-bold rounded-2xl py-3 transition-colors"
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
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <button onClick={() => setStep('beneficiario')} className="p-2 hover:bg-slate-100 rounded-xl">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="text-xl font-extrabold text-slate-900">Selecione seu Kit</h2>
      </div>

      {kitsDisponiveis.length === 0 && (
        <p className="text-slate-500 text-sm">Nenhum kit disponível para esta categoria.</p>
      )}

      {/* Seleção do kit */}
      {kitsDisponiveis.map((kit: any) => (
        <button
          key={kit.id}
          onClick={() => { setKitSelecionado(kit.id === kitSelecionado ? null : kit.id); setKitSelecoes({}); setExtrasSelecao([]); }}
          className={`w-full text-left rounded-2xl border-2 p-4 transition-all ${kitSelecionado === kit.id ? 'border-[#ed7424] bg-orange-50' : 'border-slate-200 hover:border-slate-300'}`}
        >
          <p className="font-bold text-slate-900">{kit.nome}</p>
          {kit.descricao && <p className="text-sm text-slate-500 mt-0.5">{kit.descricao}</p>}
          {kit.quantidade !== null && (
            <p className="text-xs text-slate-400 mt-1">{kit.quantidade - kit.quantidadeUsada} disponíveis</p>
          )}
        </button>
      ))}

      {/* Itens obrigatórios com tamanho */}
      {kitAtual && itensObrigatorios.filter((i: any) => i.temTamanhos).length > 0 && (
        <div className="bg-slate-50 rounded-2xl p-4 space-y-3">
          <p className="text-sm font-bold text-slate-700">Itens inclusos:</p>
          {itensObrigatorios.filter((i: any) => i.temTamanhos).map((item: any) => (
            <div key={item.id}>
              <label className="block text-xs font-bold text-slate-500 mb-1">{item.nome}</label>
              <select
                value={kitSelecoes[item.id] ?? ''}
                onChange={e => setKitSelecoes(prev => ({ ...prev, [item.id]: e.target.value }))}
                className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424]"
              >
                <option value="">Selecionar tamanho</option>
                {item.tamanhos.map((t: any) => (
                  <option key={t.id} value={t.nome}>{t.nome}</option>
                ))}
              </select>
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
                    className={`text-xs font-bold px-3 py-1.5 rounded-lg transition-colors ${selecionado ? 'bg-[#ed7424] text-white' : 'bg-slate-200 text-slate-700 hover:bg-slate-300'}`}
                  >
                    {selecionado ? 'Remover' : 'Adicionar'}
                  </button>
                </div>
                {/* Tamanho do extra opcional */}
                {selecionado && item.temTamanhos && (
                  <div className="mt-2">
                    <select
                      value={extrasSelecao.find(e => e.itemId === item.id)?.tamanho ?? ''}
                      onChange={e => setExtrasSelecao(prev => prev.map(ex => ex.itemId === item.id ? { ...ex, tamanho: e.target.value } : ex))}
                      className="w-full border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424]"
                    >
                      <option value="">Selecionar tamanho</option>
                      {item.tamanhos.map((t: any) => (
                        <option key={t.id} value={t.nome}>{t.nome}</option>
                      ))}
                    </select>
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
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <button onClick={() => setFase('carrinho')} className="p-2 hover:bg-slate-100 rounded-xl">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h2 className="text-2xl font-extrabold text-slate-900">Finalizar compra</h2>
      </div>

      {/* Lista de ingressos */}
      <div className="space-y-3">
        <h3 className="font-bold text-slate-700">Ingressos ({inscricoesAtivas.length})</h3>
        {inscricoesAtivas.map(insc => (
          <div key={insc.id} className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between">
            <div>
              <p className="font-bold text-slate-900">{insc.nomeAtleta}</p>
              <p className="text-sm text-slate-500">{insc.categoria.nome} — {insc.categoria.distancia}</p>
            </div>
            <p className="font-black text-slate-900">{formatarPreco(insc.valorFinal)}</p>
          </div>
        ))}
      </div>

      {/* Cupom */}
      <div className="bg-slate-50 rounded-2xl p-4 space-y-3">
        <p className="font-bold text-slate-700 text-sm">Cupom de desconto</p>
        {pedido?.cupomId ? (
          <div className="flex items-center justify-between bg-green-50 border border-green-200 rounded-xl px-3 py-2">
            <p className="text-sm font-bold text-green-700">Cupom aplicado! −{formatarPreco(pedido.valorDesconto)}</p>
            <button onClick={removerCupom} className="text-green-600 hover:text-red-600 transition-colors">
              <XCircle className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Código do cupom"
              value={cupomCodigo}
              onChange={e => setCupomCodigo(e.target.value.toUpperCase())}
              className="flex-1 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#ed7424]/30 focus:border-[#ed7424]"
            />
            <button
              onClick={aplicarCupom}
              disabled={aplicandoCupom || !cupomCodigo.trim()}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-900 disabled:opacity-50 text-white text-sm font-bold rounded-xl transition-colors"
            >
              {aplicandoCupom ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Aplicar'}
            </button>
          </div>
        )}
      </div>

      {/* Totais */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2">
        <div className="flex justify-between text-sm text-slate-600">
          <span>Subtotal</span>
          <span>{formatarPreco(pedido?.valorBruto ?? 0)}</span>
        </div>
        {(pedido?.valorDesconto ?? 0) > 0 && (
          <div className="flex justify-between text-sm text-green-600 font-bold">
            <span>Desconto</span>
            <span>−{formatarPreco(pedido?.valorDesconto ?? 0)}</span>
          </div>
        )}
        <div className="border-t border-slate-100 pt-2 flex justify-between font-black text-slate-900 text-lg">
          <span>Total</span>
          <span>{formatarPreco(pedido?.valorFinal ?? 0)}</span>
        </div>
      </div>

      {/* Método de pagamento */}
      <div className="space-y-3">
        <p className="font-bold text-slate-700">Forma de pagamento</p>
        <div className="grid grid-cols-2 gap-3">
          {(['PIX', 'CARTAO_CREDITO'] as const).map(m => (
            <button
              key={m}
              onClick={() => setMetodoPag(m)}
              className={`rounded-2xl border-2 p-4 font-bold transition-all ${metodoPag === m ? 'border-[#ed7424] bg-orange-50 text-[#ed7424]' : 'border-slate-200 text-slate-600'}`}
            >
              {m === 'PIX' ? 'PIX' : 'Cartão de crédito'}
            </button>
          ))}
        </div>
        {metodoPag === 'CARTAO_CREDITO' && (
          <CartaoForm
            valorCentavos={pedido?.valorFinal ?? 0}
            cpf={usuario?.cpf?.replace(/\D/g, '') ?? ''}
            nomeCompleto={usuario?.nome ?? ''}
            onSubmit={async (token, parcelas) => { setTokenCartao(token); setParcelas(parcelas); }}
            onCancel={() => setMetodoPag('PIX')}
          />
        )}
      </div>

      {erroForm && (
        <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-xl p-3 text-sm text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0" />
          {erroForm}
        </div>
      )}

      <button
        onClick={finalizarCompra}
        disabled={salvando}
        className="w-full flex items-center justify-center gap-2 bg-[#ed7424] hover:bg-[#de5a1a] disabled:opacity-50 text-white font-extrabold rounded-2xl py-4 text-lg transition-colors shadow-lg shadow-orange-500/25"
      >
        {salvando ? <Loader2 className="w-5 h-5 animate-spin" /> : <>Finalizar compra ({inscricoesAtivas.length} ingresso{inscricoesAtivas.length !== 1 ? 's' : ''})</>}
      </button>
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
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-10 h-10 text-[#ed7424] animate-spin" />
      </div>
    );
  }

  if (erro && !pedido) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <AlertCircle className="w-12 h-12 text-red-500" />
        <p className="text-slate-700 font-semibold">{erro}</p>
        <Link href={`/eventos/${slug}`} className="text-[#ed7424] font-bold hover:underline">
          Voltar ao evento
        </Link>
      </div>
    );
  }

  if (!evento) return null;

  return (
    <div className="min-h-screen bg-slate-50/50">
      <div className="max-w-lg mx-auto px-4 py-8 space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <Link
            href={`/eventos/${slug}`}
            className="flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            {evento.titulo}
          </Link>
          {pedido && renderTimer()}
        </div>

        {/* Badge carrinho */}
        {inscricoesAtivas.length > 0 && fase === 'carrinho' && (
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-700">
                <ShoppingCart className="w-4 h-4 text-[#ed7424]" />
                Carrinho ({inscricoesAtivas.length})
              </div>
              <button
                onClick={() => setFase('checkout')}
                className="flex items-center gap-1.5 bg-[#ed7424] hover:bg-[#de5a1a] text-white text-sm font-bold px-4 py-2 rounded-xl transition-colors"
              >
                Ir para pagamento <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            <div className="space-y-2">
              {inscricoesAtivas.map(insc => (
                <div key={insc.id} className="flex items-center justify-between text-sm">
                  <span className="text-slate-700">{insc.nomeAtleta} — {insc.categoria.nome}</span>
                  <div className="flex items-center gap-2">
                    <span className="font-bold">{formatarPreco(insc.valorFinal)}</span>
                    <button
                      onClick={() => removerInscricao(insc.id)}
                      className="text-slate-400 hover:text-red-500 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Conteúdo da fase */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6">
          {fase === 'carrinho' && step === 'categoria' && renderFase1Categoria()}
          {fase === 'carrinho' && step === 'beneficiario' && renderFase1Beneficiario()}
          {fase === 'carrinho' && step === 'kit' && renderFase1Kit()}
          {fase === 'checkout' && renderFase2Checkout()}
          {fase === 'pagamento' && renderFase3Pagamento()}
          {fase === 'confirmado' && renderConfirmado()}
        </div>

      </div>
    </div>
  );
}

export default function InscricaoPage() {
  return <InscricaoContent />;
}
