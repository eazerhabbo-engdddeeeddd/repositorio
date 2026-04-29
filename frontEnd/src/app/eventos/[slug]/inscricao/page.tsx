"use client";

import { useEffect, useState, useCallback, useMemo, Suspense } from "react";
import { useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { apiFetch, API_BASE } from "@/lib/api";
import { ArrowLeft, AlertCircle, CheckCircle } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import Tds3Modal from "@/components/pagamento/Tds3Modal";
import LoadingScreen from "@/app/loading";

// Componentes extraídos
import { Timer } from "./_components/Timer";
import {
  BeneficiarioStep,
  type BeneficiarioFormCache,
  type BeneficiarioSubmitData,
  type UsuarioLogado,
} from "./_components/BeneficiarioStep";
import { CategoriaPicker, type CategoriaPick } from "./_components/CategoriaPicker";
import {
  KitSelector,
  type KitDisponivel,
  type ExtraSelecao,
} from "./_components/KitSelector";
import { CheckoutForm, type MetodoPagamento } from "./_components/CheckoutForm";
import { PixPaymentView } from "./_components/PixPaymentView";
import { ConfirmadoView } from "./_components/ConfirmadoView";
import { OrderSummary } from "./_components/OrderSummary";
import { usePixPolling } from "./_components/usePixPolling";

// ─── Tipos ────────────────────────────────────────────────────────────────────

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

type Fase = "carrinho" | "checkout" | "pagamento" | "confirmado";
type Step = "categoria" | "beneficiario" | "kit";

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getCookiePedido(eventoSlug: string): string | null {
  if (typeof document === "undefined") return null;
  const name = `cp_pedido_${eventoSlug}=`;
  const parts = document.cookie.split(";");
  for (const part of parts) {
    const c = part.trim();
    if (c.startsWith(name)) return c.substring(name.length);
  }
  return null;
}

function clearCookiePedido(eventoSlug: string): void {
  if (typeof document === "undefined") return;
  document.cookie = `cp_pedido_${eventoSlug}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`;
}

function formatarPreco(centavos: number): string {
  return `R$ ${(centavos / 100).toFixed(2).replace(".", ",")}`;
}

const FORM_VAZIO = {
  nome: "", email: "", cpf: "", dataNascimento: "", telefone: "", sexo: "", cidade: "", estado: "",
};

// ─── Componente principal ─────────────────────────────────────────────────────

function InscricaoContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const slug = params.slug as string;
  const auth = useAuth();

  // ── Auth: usuario derivado do contexto (zero fetch duplicado) ────────────
  const usuario: UsuarioLogado | null = useMemo(() => {
    if (!auth.user) return null;
    return {
      id: auth.user.id,
      nome: auth.user.nome,
      email: auth.user.email,
      cpf: auth.user.cpf ?? null,
      dataNascimento: auth.user.dataNascimento ?? undefined,
      telefone: auth.user.telefone ?? undefined,
      sexo: auth.user.sexo ?? undefined,
      cidade: auth.user.cidade ?? undefined,
      estado: auth.user.estado ?? undefined,
    };
  }, [auth.user]);

  // ── Navegação ────────────────────────────────────────────────────────────
  const [fase, setFase] = useState<Fase>("carrinho");
  const [step, setStep] = useState<Step>("categoria");

  // ── Dados ────────────────────────────────────────────────────────────────
  const [evento, setEvento] = useState<Evento | null>(null);
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const [categoriaSelec, setCategoriaSelec] = useState<Categoria | null>(null);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erroForm, setErroForm] = useState<string | null>(null);

  // ── Beneficiário ─────────────────────────────────────────────────────────
  // Cache do form é usado para preservar input ao voltar do passo de kit
  const [beneficiarioCache, setBeneficiarioCache] = useState<BeneficiarioFormCache | undefined>(undefined);
  // Beneficiário validado, aguardando seleção de kit
  const [beneficiarioPendente, setBeneficiarioPendente] = useState<BeneficiarioSubmitData | null>(null);

  // ── Kit ──────────────────────────────────────────────────────────────────
  const [kitsDisponiveis, setKitsDisponiveis] = useState<KitDisponivel[]>([]);
  const [kitSelecionado, setKitSelecionado] = useState<string | null>(null);
  const [kitSelecoes, setKitSelecoes] = useState<Record<string, string>>({});
  const [extrasSelecao, setExtrasSelecao] = useState<ExtraSelecao[]>([]);

  // ── Checkout ─────────────────────────────────────────────────────────────
  const [cupomCodigo, setCupomCodigo] = useState("");
  const [aplicandoCupom, setAplicandoCupom] = useState(false);
  const [metodoPag, setMetodoPag] = useState<MetodoPagamento>("PIX");
  const [tokenCartao, setTokenCartao] = useState("");
  const [parcelas, setParcelas] = useState(1);
  const [checkout3dsUrl, setCheckout3dsUrl] = useState<string | null>(null);
  const [checkout3dsCreq, setCheckout3dsCreq] = useState<string | null>(null);

  // ── Carga inicial ────────────────────────────────────────────────────────

  const carregarPedido = useCallback(async (pedidoId: string): Promise<Pedido | null> => {
    const res = await apiFetch(`/pedidos/${pedidoId}`);
    if (!res.ok) {
      if (res.status === 410 || res.status === 404) clearCookiePedido(slug);
      return null;
    }
    const data: Pedido = await res.json();
    setPedido(data);
    if (data.status === "CONFIRMADO") {
      setFase("confirmado");
    } else if (data.status === "AGUARDANDO_PAGAMENTO" && data.pagamento) {
      setFase("pagamento");
    }
    return data;
  }, [slug]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await fetch(`${API_BASE}/eventos/${slug}`);
        if (!res.ok) {
          if (!cancelled) setErro("Evento não encontrado.");
          return;
        }
        const data = await res.json();
        if (cancelled) return;
        setEvento(data.evento ?? data);

        const savedId = getCookiePedido(slug);
        if (savedId) await carregarPedido(savedId);
      } catch {
        if (!cancelled) setErro("Erro ao carregar evento.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [slug, carregarPedido]);

  // ── Restaurar estado pós-login: ?categoria=<id> jumpa direto para terceiro
  useEffect(() => {
    const categoriaId = searchParams.get("categoria");
    if (!categoriaId || !evento || !usuario) return;
    const cat = evento.categorias.find(c => c.id === categoriaId);
    if (!cat) return;
    setCategoriaSelec(cat);
    setStep("beneficiario");
    setBeneficiarioCache({
      formBenef: FORM_VAZIO,
      tipoDestino: "outro",
    });
  }, [evento, usuario, searchParams]);

  // ── PIX polling (Wave 5) — Page Visibility + backoff progressivo ─────────
  usePixPolling({
    pedidoId: fase === "pagamento" && pedido?.pagamento?.metodoPagamento === "PIX" ? pedido.id : null,
    enabled: fase === "pagamento" && !!pedido?.pagamento && pedido.pagamento.metodoPagamento === "PIX",
    onConfirmado: useCallback((data: Record<string, unknown> & { status: string }) => {
      setPedido(data as unknown as Pedido);
      setFase("confirmado");
      clearCookiePedido(slug);
    }, [slug]),
  });

  // ── Helpers de fluxo ─────────────────────────────────────────────────────

  const handleTimerExpire = useCallback(() => {
    clearCookiePedido(slug);
    setPedido(null);
    setFase("carrinho");
    setStep("categoria");
    setErro("Seu carrinho expirou. Comece novamente.");
  }, [slug]);

  const iniciarPedido = useCallback(async (): Promise<Pedido | null> => {
    if (!evento) return null;
    const res = await apiFetch("/pedidos/iniciar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventoId: evento.id }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErroForm(data.error ?? "Erro ao iniciar pedido");
      return null;
    }
    return await carregarPedido(data.pedidoId);
  }, [evento, carregarPedido]);

  const adicionarInscricaoNoPedido = useCallback(async (
    benefData: BeneficiarioSubmitData,
    kit: { kitId: string | null; kitSelecoes: Record<string, string>; extrasSelecao: ExtraSelecao[] } | null,
  ) => {
    setSalvando(true);
    setErroForm(null);
    try {
      let pedidoAtual = pedido;
      if (!pedidoAtual) {
        pedidoAtual = await iniciarPedido();
        if (!pedidoAtual) return;
      }

      const rota = benefData.tipoDestino === "outro" ? "adicionar-inscricao-terceiro" : "adicionar-inscricao";
      const res = await apiFetch(`/pedidos/${pedidoAtual.id}/${rota}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          categoriaId: categoriaSelec!.id,
          beneficiario: benefData.beneficiario,
          kitId: kit?.kitId ?? undefined,
          kitSelecoes: kit && Object.keys(kit.kitSelecoes).length > 0 ? kit.kitSelecoes : undefined,
          extrasSelecao: kit?.extrasSelecao ?? [],
          ...(benefData.vincularCpf ? { vincularCpfAoCadastro: true } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErroForm(data.error ?? "Erro ao adicionar inscrição");
        return;
      }

      // Atualiza pedido + reseta para nova inscrição (categoria)
      setPedido(data);
      setCategoriaSelec(null);
      setBeneficiarioCache(undefined);
      setBeneficiarioPendente(null);
      setKitSelecionado(null);
      setKitSelecoes({});
      setExtrasSelecao([]);
      setStep("categoria");
    } finally {
      setSalvando(false);
    }
  }, [pedido, categoriaSelec, iniciarPedido]);

  // Callback quando usuário avança do passo Beneficiário para Kit
  const handleAvancarParaKit = useCallback(async (data: BeneficiarioSubmitData) => {
    if (!evento) return;
    setBeneficiarioPendente(data);
    setBeneficiarioCache(data.cache);
    setSalvando(true);
    try {
      const res = await apiFetch(`/kits/evento/${evento.id}`);
      if (res.ok) {
        const body = await res.json();
        setKitsDisponiveis(body.kits ?? body);
      }
    } catch {
      // sem kits disponíveis — usuário ainda pode prosseguir sem selecionar kit
    } finally {
      setSalvando(false);
    }
    setStep("kit");
  }, [evento]);

  // Callback quando usuário adiciona inscrição direto do Beneficiário (sem kit)
  const handleAdicionarSemKit = useCallback(async (data: BeneficiarioSubmitData) => {
    setBeneficiarioCache(data.cache);
    await adicionarInscricaoNoPedido(data, null);
  }, [adicionarInscricaoNoPedido]);

  // Callback do botão "Adicionar Inscrição" no passo Kit
  const handleAdicionarComKit = useCallback(() => {
    if (!beneficiarioPendente) return;
    return adicionarInscricaoNoPedido(beneficiarioPendente, {
      kitId: kitSelecionado,
      kitSelecoes,
      extrasSelecao,
    });
  }, [beneficiarioPendente, kitSelecionado, kitSelecoes, extrasSelecao, adicionarInscricaoNoPedido]);

  const removerInscricao = useCallback(async (inscricaoId: string) => {
    if (!pedido) return;
    setSalvando(true);
    try {
      const res = await apiFetch(`/pedidos/${pedido.id}/inscricoes/${inscricaoId}`, { method: "DELETE" });
      if (res.ok) {
        const data: Pedido = await res.json();
        setPedido(data);
      }
    } finally {
      setSalvando(false);
    }
  }, [pedido]);

  const aplicarCupom = useCallback(async () => {
    if (!pedido || !cupomCodigo.trim()) return;
    setAplicandoCupom(true);
    setErroForm(null);
    try {
      const res = await apiFetch(`/pedidos/${pedido.id}/cupom`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ codigo: cupomCodigo.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErroForm(data.error ?? "Cupom inválido");
        return;
      }
      setPedido(data);
      setCupomCodigo("");
    } finally {
      setAplicandoCupom(false);
    }
  }, [pedido, cupomCodigo]);

  const removerCupom = useCallback(async () => {
    if (!pedido) return;
    const res = await apiFetch(`/pedidos/${pedido.id}/cupom`, { method: "DELETE" });
    if (res.ok) {
      const data: Pedido = await res.json();
      setPedido(data);
    }
  }, [pedido]);

  // ── Wave 4: finalizar compra SEM refetch bloqueante ──────────────────────
  const finalizarCompra = useCallback(async () => {
    if (!pedido) return;
    setSalvando(true);
    setErroForm(null);
    try {
      const res = await apiFetch(`/pedidos/${pedido.id}/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          metodoPagamento: metodoPag,
          tokenCartao: metodoPag === "CARTAO_CREDITO" ? tokenCartao : undefined,
          parcelas: metodoPag === "CARTAO_CREDITO" ? parcelas : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErroForm(data.error ?? "Erro ao processar pagamento");
        return;
      }

      if (metodoPag === "PIX") {
        // Constrói o objeto pagamento a partir da resposta — eliminando refetch GET /pedidos/:id
        setPedido(prev => prev ? {
          ...prev,
          status: "AGUARDANDO_PAGAMENTO",
          expiraEm: data.expiraEm ?? prev.expiraEm,
          pagamento: {
            id: data.pagamentoId,
            status: data.status,
            metodoPagamento: "PIX",
            pixQrCode: data.pix?.qrCode ?? null,
            pixQrCodeBase64: data.pix?.qrCodeBase64 ?? null,
            pixCopiaECola: data.pix?.copiaECola ?? null,
            pixExpiresEm: data.pix?.vencimento ?? null,
            valor: data.pix?.valorCentavos ?? prev.valorFinal,
          },
        } : null);
        setFase("pagamento");
        return;
      }

      // CARTAO_CREDITO
      if (data.aprovado) {
        setFase("confirmado");
        clearCookiePedido(slug);
        // Refetch em background — não bloqueia a transição visual
        carregarPedido(pedido.id).catch(() => { /* não-crítico */ });
      } else if (data.pendingChallenge && data.externalResourceUrl) {
        setCheckout3dsUrl(data.externalResourceUrl);
        setCheckout3dsCreq(data.creq ?? null);
      } else {
        setErroForm("Pagamento recusado. Verifique os dados do cartão e tente novamente.");
      }
    } finally {
      setSalvando(false);
    }
  }, [pedido, metodoPag, tokenCartao, parcelas, slug, carregarPedido]);

  // ── Helpers de UI ────────────────────────────────────────────────────────

  const inscricoesAtivas = useMemo(
    () => pedido?.inscricoes.filter(i => !["CANCELADA", "EXPIRADA"].includes(i.status)) ?? [],
    [pedido?.inscricoes],
  );

  const handleAvancarPagamento = useCallback(() => {
    setFase("checkout");
    requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  }, []);

  // ── Render ───────────────────────────────────────────────────────────────

  if (loading || auth.loading) return <LoadingScreen />;

  if (erro && !pedido) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white max-w-md w-full rounded-[2rem] shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-8 sm:p-10 text-center border border-slate-100 animate-in fade-in slide-in-from-bottom-8">
          <div className="w-20 h-20 bg-red-50 rounded-full flex items-center justify-center mx-auto mb-6">
            <AlertCircle className="w-10 h-10 text-red-500" />
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mb-2 tracking-tight">Sessão Expirada</h2>
          <p className="text-slate-500 font-medium mb-8 leading-relaxed">{erro}</p>
          <Link
            href={`/eventos/${slug}`}
            className="inline-flex w-full items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-black text-lg rounded-2xl py-4 transition-colors shadow-lg shadow-slate-900/20 active:scale-[0.98]"
          >
            Voltar ao evento
          </Link>
        </div>
      </div>
    );
  }

  if (!evento) return null;

  return (
    <div className="min-h-screen bg-slate-50 pb-20 overflow-x-hidden">
      {/* Header simplificado */}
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
              <Timer expiraEm={pedido.expiraEm} onExpire={handleTimerExpire} />
            </div>
          )}
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Coluna principal */}
          <div className="lg:col-span-8 space-y-8">
            {fase !== "confirmado" && fase !== "pagamento" && (
              <StepsIndicator step={step} fase={fase} />
            )}

            {/* Cart Banner Mobile no Step 1 */}
            {fase === "carrinho" && step === "categoria" && inscricoesAtivas.length > 0 && pedido && (
              <MobileCartBanner
                inscricoesAtivas={inscricoesAtivas}
                valorFinal={pedido.valorFinal}
                onAvancarPagamento={handleAvancarPagamento}
              />
            )}

            <div className="bg-white rounded-[2rem] border border-slate-200/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-6 sm:p-10">
              {fase === "carrinho" && step === "categoria" && (
                <CategoriaPicker
                  categorias={evento.categorias as CategoriaPick[]}
                  onSelecionar={(cat) => {
                    setCategoriaSelec(cat as Categoria);
                    setStep("beneficiario");
                    setErroForm(null);
                  }}
                />
              )}

              {fase === "carrinho" && step === "beneficiario" && categoriaSelec && (
                <BeneficiarioStep
                  usuario={usuario}
                  categoriaSelec={{ id: categoriaSelec.id, nome: categoriaSelec.nome, valor: categoriaSelec.valor }}
                  slug={slug}
                  possuiKit={evento.possuiKit}
                  salvando={salvando}
                  initialCache={beneficiarioCache}
                  onBack={() => { setStep("categoria"); setCategoriaSelec(null); }}
                  onAvancarKit={handleAvancarParaKit}
                  onAdicionarInscricao={handleAdicionarSemKit}
                />
              )}

              {fase === "carrinho" && step === "kit" && (
                <KitSelector
                  kitsDisponiveis={kitsDisponiveis}
                  kitSelecionado={kitSelecionado}
                  kitSelecoes={kitSelecoes}
                  extrasSelecao={extrasSelecao}
                  salvando={salvando}
                  erroForm={erroForm}
                  onSelecionarKit={(id) => { setKitSelecionado(id); setKitSelecoes({}); setExtrasSelecao([]); }}
                  onChangeTamanho={(itemId, tamanho) => setKitSelecoes(prev => ({ ...prev, [itemId]: tamanho }))}
                  onChangeExtras={setExtrasSelecao}
                  onBack={() => setStep("beneficiario")}
                  onAdicionar={handleAdicionarComKit}
                />
              )}

              {fase === "checkout" && (
                <CheckoutForm
                  pedido={pedido ? { valorFinal: pedido.valorFinal, cupomId: pedido.cupomId } : null}
                  cupomCodigo={cupomCodigo}
                  setCupomCodigo={setCupomCodigo}
                  aplicandoCupom={aplicandoCupom}
                  metodoPag={metodoPag}
                  setMetodoPag={setMetodoPag}
                  tokenCartao={tokenCartao}
                  cpfUsuario={usuario?.cpf?.replace(/\D/g, "") ?? ""}
                  nomeUsuario={usuario?.nome ?? ""}
                  salvando={salvando}
                  erroForm={erroForm}
                  onBack={() => setFase("carrinho")}
                  onAplicarCupom={aplicarCupom}
                  onRemoverCupom={removerCupom}
                  onCartaoTokenizado={async (token, p) => { setTokenCartao(token); setParcelas(p); }}
                  onFinalizar={finalizarCompra}
                />
              )}

              {fase === "pagamento" && pedido?.pagamento?.metodoPagamento === "PIX" && (
                <PixPaymentView
                  pagamento={{
                    pixQrCodeBase64: pedido.pagamento.pixQrCodeBase64,
                    pixCopiaECola: pedido.pagamento.pixCopiaECola,
                    valor: pedido.pagamento.valor,
                  }}
                  expiraEm={pedido.expiraEm}
                  onExpire={handleTimerExpire}
                />
              )}

              {fase === "pagamento" && checkout3dsUrl && pedido && (
                <Tds3Modal
                  externalResourceUrl={checkout3dsUrl}
                  creq={checkout3dsCreq ?? ""}
                  onClose={() => setCheckout3dsUrl(null)}
                  onFailure={() => {
                    setCheckout3dsUrl(null);
                    setErroForm("Autenticação 3DS falhou. Tente novamente.");
                  }}
                  onSuccess={async () => {
                    setCheckout3dsUrl(null);
                    setFase("confirmado");
                    clearCookiePedido(slug);
                    carregarPedido(pedido.id).catch(() => { /* não-crítico */ });
                  }}
                />
              )}

              {fase === "confirmado" && pedido && (
                <ConfirmadoView inscricoes={pedido.inscricoes} slug={slug} />
              )}
            </div>
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-4 sticky top-24 space-y-6">
            <OrderSummary
              inscricoesAtivas={inscricoesAtivas}
              valorBruto={pedido?.valorBruto ?? 0}
              valorDesconto={pedido?.valorDesconto ?? 0}
              valorFinal={pedido?.valorFinal ?? 0}
              expiraEm={pedido?.expiraEm ?? null}
              onExpire={handleTimerExpire}
              showRemoveButton={fase === "carrinho"}
              onRemoverInscricao={removerInscricao}
              showCheckoutButton={fase === "carrinho" && inscricoesAtivas.length > 0}
              onAvancarPagamento={handleAvancarPagamento}
            />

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

// ─── Subcomponentes inline (pequenos, baixa frequência de re-render) ──────────

function StepsIndicator({ step, fase }: { step: Step; fase: Fase }) {
  const passo1 = step === "categoria" && fase === "carrinho";
  const passo2 = (step === "beneficiario" || step === "kit") && fase === "carrinho";
  const passo3 = fase === "checkout";

  return (
    <div className="flex items-center justify-between opacity-90 px-4 sm:px-8">
      <PassoLabel ativo={passo1} numero={1} label="Ingressos" />
      <div className="flex-1 h-0.5 bg-slate-200 mx-4 rounded-full" />
      <PassoLabel ativo={passo2} numero={2} label="Detalhes" />
      <div className="flex-1 h-0.5 bg-slate-200 mx-4 rounded-full" />
      <PassoLabel ativo={passo3} numero={3} label="Pagamento" />
    </div>
  );
}

function PassoLabel({ ativo, numero, label }: { ativo: boolean; numero: number; label: string }) {
  return (
    <div className={`flex flex-col text-[10px] font-black uppercase tracking-widest transition-colors ${ativo ? "text-[#274BB5]" : "text-slate-400"}`}>
      <span className="flex items-center gap-1.5">
        <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] text-white ${ativo ? "bg-[#274BB5]" : "bg-slate-300"}`}>
          {numero}
        </div>
        {label}
      </span>
    </div>
  );
}

interface MobileCartBannerProps {
  inscricoesAtivas: PedidoInscricao[];
  valorFinal: number;
  onAvancarPagamento: () => void;
}

function MobileCartBanner({ inscricoesAtivas, valorFinal, onAvancarPagamento }: MobileCartBannerProps) {
  return (
    <div className="lg:hidden bg-white rounded-[2rem] border border-slate-200/80 shadow-[0_8px_30px_rgb(0,0,0,0.04)] p-5 sm:p-6 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-1.5 bg-[#274BB5]" />
      <div className="flex items-center gap-3 mb-4">
        <div className="w-8 h-8 rounded-full bg-emerald-50 flex items-center justify-center shrink-0">
          <CheckCircle className="w-4 h-4 text-emerald-600" />
        </div>
        <p className="text-sm font-black text-slate-900 tracking-tight">
          {inscricoesAtivas.length} {inscricoesAtivas.length === 1 ? "inscrição adicionada" : "inscrições adicionadas"}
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
        <span className="text-lg font-black text-slate-900 tracking-tight">{formatarPreco(valorFinal)}</span>
      </div>

      <button
        onClick={onAvancarPagamento}
        className="w-full flex items-center justify-center gap-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-[15px] rounded-2xl py-4 transition-colors shadow-[0_8px_20px_rgb(5,150,105,0.25)] active:scale-[0.98] cursor-pointer"
      >
        Avançar Pagamento
      </button>

      <p className="text-center text-[11px] font-semibold text-slate-400 mt-4 tracking-wide">
        ou adicione mais ingressos abaixo
      </p>
    </div>
  );
}

// ─── Boundary Suspense (necessário para useSearchParams) ─────────────────────

export default function InscricaoPage() {
  return (
    <Suspense fallback={<LoadingScreen />}>
      <InscricaoContent />
    </Suspense>
  );
}
