"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  FileText,
  Users,
  MapPin,
  Settings,
  Ticket,
  Package,
  Image as ImageIcon,
  CheckCircle2,
  Loader2,
  Save,
  ChevronRight,
  ChevronLeft,
  Eye,
  Box,
} from "lucide-react";
import { Kit } from "@/components/eventos/GerenciadorKits";
import { apiFetch, API_BASE } from "@/lib/api";
import Loading from "@/app/loading";

// ─── TYPES ──────────────────────────────────────────────────────────────────
export interface Modalidade {
  id: string;
  nome: string;
  distancia: string;
  tipo: "UNISSEX" | "SENIOR" | "PCD";
  descricao?: string;
  isNew?: boolean;
}

export interface Cupom {
  id: string;
  codigo: string;
  descricao: string;
  tipo: "PORCENTAGEM" | "VALOR_FIXO";
  valor: number;
  quantidadeTotal: number | null;
  quantidadeUsada?: number;
  dataInicio: string;
  dataFim: string;
  valorMinimo: number | null;
  ativo: boolean;
  isNew?: boolean;
}

export interface FormData {
  titulo: string;
  slug: string;
  descricao: string;
  regulamento: string;
  dataEvento: string;
  horarioLargada: string;
  cep: string;
  endereco: string;
  numero: string;
  localNome: string;
  cidade: string;
  estado: string;
  coordenadas: string;
  informacoesEntregaKit: string;
  limiteInscricoes: string;
  dataAberturaInscricoes: string;
  horaAberturaInscricoes: string;
  dataEncerramentoInscricoes: string;
  horaEncerramentoInscricoes: string;
  idadeMinima: string;
  idadeMaxima: string;
  descricaoKit: string;
  tamanhosDisponiveis: string[];
  localRetirada: string;
  dataRetiradaInicio: string;
  dataRetiradaFim: string;
  horarioRetirada: string;
  contatoEvento: string;
  observacoes: string;
  status: string;
  destaque: boolean;
  cardImagemUrl: string;
  cardImagemFile: File | null;
  kitImagemUrl: string;
  kitImagemFile: File | null;
  bannerImagemUrl: string;
  bannerImagemFile: File | null;
  percursoVideoUrl: string;
}

// ─── STEP COMPONENTS ────────────────────────────────────────────────────────
import { BasicInfoStep } from "./_components/steps/BasicInfoStep";
import { DatesStep } from "./_components/steps/DatesStep";
import { LocationStep } from "./_components/steps/LocationStep";
import { CategoriesStep } from "./_components/steps/CategoriesStep";
import { KitsStep } from "./_components/steps/KitsStep";
import { CouponsStep } from "./_components/steps/CouponsStep";
import { MediaStep } from "./_components/steps/MediaStep";
import { ConfigStep } from "./_components/steps/ConfigStep";
import { ItensStep } from "./_components/steps/ItensStep";
import type { ItemEvento } from "@/types/item-evento";

// ─── STEPPER CONFIG ─────────────────────────────────────────────────────────
const STEPS = [
  { id: 1, label: "Informações Básicas", icon: FileText, short: "Básico" },
  { id: 2, label: "Datas e Inscrições", icon: Users, short: "Datas" },
  { id: 3, label: "Localização", icon: MapPin, short: "Local" },
  { id: 4, label: "Modalidades", icon: ChevronRight, short: "Modal." },
  { id: 5, label: "Itens", icon: Box, short: "Itens" },
  { id: 6, label: "Kits e Retirada", icon: Package, short: "Kits" },
  { id: 7, label: "Cupons", icon: Ticket, short: "Cupons" },
  { id: 8, label: "Mídia e Imagens", icon: ImageIcon, short: "Mídia" },
  { id: 9, label: "Configurações", icon: Settings, short: "Config" },
];

// ─── STATUS LABELS ───────────────────────────────────────────────────────────
function statusLabel(s: string) {
  const map: Record<string, { label: string; color: string }> = {
    RASCUNHO: { label: "Rascunho", color: "bg-slate-100 text-slate-600 ring-1 ring-slate-300" },
    PRE_VENDA: { label: "Pré-Venda", color: "bg-purple-50 text-purple-700 ring-1 ring-purple-300" },
    INSCRICOES_ABERTAS: { label: "Inscrições Abertas", color: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-300" },
    ULTIMAS_UNIDADES: { label: "Últimas Vagas", color: "bg-orange-50 text-orange-700 ring-1 ring-orange-300" },
  };
  return map[s] ?? { label: s, color: "bg-slate-100 text-slate-600 ring-1 ring-slate-300" };
}

// ─── MAIN PAGE ───────────────────────────────────────────────────────────────
export default function EditarEventoPage() {
  const params = useParams();
  const eventoId = params.id as string;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [erro, setErro] = useState("");
  const [step, setStep] = useState(1);
  const autoSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const kitAutoSaveTimerRef = useRef<NodeJS.Timeout | null>(null);
  const skipNextKitSaveRef = useRef(false);
  const kitIsSavingRef = useRef(false);
  const kitsRef = useRef<Kit[]>([]);
  const kitsOriginaisRef = useRef<Kit[]>([]);

  // ── Status toggle
  const [isAtivo, setIsAtivo] = useState(false);
  const [modalStatusAberto, setModalStatusAberto] = useState(false);
  const [statusSelecionado, setStatusSelecionado] = useState("");

  // ── Modalidades
  const [modalidades, setModalidades] = useState<Modalidade[]>([]);

  // ── Cupons
  const [cupons, setCupons] = useState<Cupom[]>([]);
  const [cuponsParaDeletar, setCuponsParaDeletar] = useState<string[]>([]);

  // ── Kits
  const [kits, setKits] = useState<Kit[]>([]);
  const [kitsOriginais, setKitsOriginais] = useState<Kit[]>([]);

  // ── Itens do Evento
  const [itensEvento, setItensEvento] = useState<ItemEvento[]>([]);

  // ── Kit↔Categoria links  (kitId → catIds[])
  const [kitCatLinks, setKitCatLinks] = useState<Record<string, string[]>>({});

  // ── Upload states
  const [uploadingImage, setUploadingImage] = useState<{ card: boolean; kit: boolean; banner: boolean }>({ card: false, kit: false, banner: false });
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [previewLocal, setPreviewLocal] = useState<{ card: string | null; kit: string | null; banner: string | null }>({ card: null, kit: null, banner: null });

  // ── FormData
  const [formData, setFormData] = useState<FormData>({
    titulo: "", slug: "", descricao: "", regulamento: "",
    dataEvento: "", horarioLargada: "",
    cep: "", endereco: "", numero: "", localNome: "", cidade: "", estado: "", coordenadas: "",
    informacoesEntregaKit: "",
    limiteInscricoes: "", dataAberturaInscricoes: "", horaAberturaInscricoes: "",
    dataEncerramentoInscricoes: "", horaEncerramentoInscricoes: "",
    idadeMinima: "16", idadeMaxima: "",
    descricaoKit: "", tamanhosDisponiveis: ["PP", "P", "M", "G", "GG"],
    localRetirada: "", dataRetiradaInicio: "", dataRetiradaFim: "", horarioRetirada: "",
    contatoEvento: "", observacoes: "",
    status: "RASCUNHO", destaque: false,
    cardImagemUrl: "", cardImagemFile: null,
    kitImagemUrl: "", kitImagemFile: null,
    bannerImagemUrl: "", bannerImagemFile: null,
    percursoVideoUrl: "",
  });

  // ── Load Event
  useEffect(() => {
    async function carregarEvento() {
      try {
        const response = await apiFetch(`/eventos/admin/${eventoId}`);
        if (!response.ok) { setErro("Evento não encontrado"); setLoading(false); return; }
        const data = await response.json();
        const evento = data.evento;

        let endereco = evento.endereco || "";
        let numero = "";
        if (endereco.includes(",")) {
          const partes = endereco.split(",");
          endereco = partes[0].trim();
          numero = partes[1]?.trim() || "";
        }

        setFormData({
          titulo: evento.titulo || "", slug: evento.slug || "",
          descricao: evento.descricao || "", regulamento: evento.regulamento || "",
          dataEvento: evento.dataEvento ? evento.dataEvento.split("T")[0] : "",
          horarioLargada: evento.horarioLargada || "",
          cep: evento.cep ? formatarCep(evento.cep) : "",
          endereco, numero,
          localNome: evento.localNome || "", cidade: evento.cidade || "", estado: evento.estado || "",
          coordenadas: evento.coordenadas || "",
          informacoesEntregaKit: (evento as any).informacoesEntregaKit || "",
          limiteInscricoes: evento.limiteInscricoes?.toString() || "",
          dataAberturaInscricoes: evento.dataAberturaInscricoes ? evento.dataAberturaInscricoes.split("T")[0] : "",
          horaAberturaInscricoes: evento.dataAberturaInscricoes ? evento.dataAberturaInscricoes.split("T")[1]?.substring(0, 5) : "",
          dataEncerramentoInscricoes: evento.dataEncerramentoInscricoes ? evento.dataEncerramentoInscricoes.split("T")[0] : "",
          horaEncerramentoInscricoes: evento.dataEncerramentoInscricoes ? evento.dataEncerramentoInscricoes.split("T")[1]?.substring(0, 5) : "",
          idadeMinima: evento.idadeMinima?.toString() || "16",
          idadeMaxima: evento.idadeMaxima?.toString() || "",
          descricaoKit: evento.descricaoKit || "",
          tamanhosDisponiveis: evento.tamanhosDisponiveis || ["PP", "P", "M", "G", "GG"],
          localRetirada: evento.localRetirada || "",
          dataRetiradaInicio: evento.dataRetiradaInicio ? evento.dataRetiradaInicio.split("T")[0] : "",
          dataRetiradaFim: evento.dataRetiradaFim ? evento.dataRetiradaFim.split("T")[0] : "",
          horarioRetirada: evento.horarioRetirada || "",
          contatoEvento: evento.contatoEvento || "",
          observacoes: evento.observacoes || "",
          status: evento.status || "RASCUNHO", destaque: evento.destaque ?? false,
          cardImagemUrl: evento.cardImagemUrl || "", cardImagemFile: null,
          kitImagemUrl: evento.kitImagemUrl || "", kitImagemFile: null,
          bannerImagemUrl: evento.bannerImagemUrl || "", bannerImagemFile: null,
          percursoVideoUrl: evento.percursoVideoUrl || "",
        });

        setIsAtivo(evento.status !== "RASCUNHO");
        if (evento.status && evento.status !== "RASCUNHO") setStatusSelecionado(evento.status);

        if (evento.cupons?.length > 0) {
          setCupons(evento.cupons.map((c: any) => ({
            id: c.id, codigo: c.codigo, descricao: c.descricao || "",
            tipo: c.tipo, valor: c.valor, quantidadeTotal: c.quantidadeTotal,
            quantidadeUsada: c.quantidadeUsada || 0, dataInicio: c.dataInicio,
            dataFim: c.dataFim, valorMinimo: c.valorMinimo, ativo: c.ativo, isNew: false,
          })));
        }

        if (evento.categorias?.length > 0) {
          setModalidades(evento.categorias.map((cat: any) => ({
            id: cat.id,
            nome: cat.nome,
            distancia: cat.distancia,
            tipo: cat.tipo ?? "UNISSEX",
            descricao: cat.descricao || "",
            isNew: false,
          })));
        }

        try {
          const kitsResponse = await apiFetch(`/kits/evento/${eventoId}?admin=true`);
          if (kitsResponse.ok) {
            const kitsData = await kitsResponse.json();
            if (kitsData.kits?.length > 0) {
              const loaded = kitsData.kits.map((k: any) => ({
                id: k.id, nome: k.nome, descricao: k.descricao || "",
                valor: k.valor ?? 0,
                quantidade: k.quantidade ?? null, ordem: k.ordem,
                habilitadoParaPdv: k.habilitadoParaPdv ?? false,
                itens: k.itens.map((item: any) => ({
                  id: item.id, nome: item.nome, descricao: item.descricao || "",
                  temTamanhos: item.temTamanhos, isOpcional: item.isOpcional ?? false,
                  preco: item.preco ?? null, quantidade: item.quantidade ?? null,
                  quantidadeExtra: item.quantidadeExtra ?? 0, ordem: item.ordem,
                  itemEventoId: item.itemEventoId ?? undefined,
                  tamanhos: item.tamanhos.map((t: any) => ({ id: t.id, nome: t.nome, ordem: t.ordem })),
                })),
              }));
              setKits(loaded);
              setKitsOriginais(loaded);
            }
          }
        } catch { }

        try {
          const itensRes = await apiFetch(`/itens-evento/evento/${eventoId}`);
          if (itensRes.ok) {
            const itensData = await itensRes.json();
            setItensEvento(itensData.itens ?? []);
          }
        } catch { }

        try {
          const linksRes = await apiFetch(`/eventos/${eventoId}/kit-categorias`);
          if (linksRes.ok) {
            const linksData = await linksRes.json();
            // API retorna catId→kitIds[]; invertemos para kitId→catIds[]
            const catToKits = (linksData.kitLinks ?? {}) as Record<string, string[]>;
            const kitToCats: Record<string, string[]> = {};
            for (const [catId, kitIds] of Object.entries(catToKits)) {
              for (const kitId of kitIds) {
                (kitToCats[kitId] ??= []).push(catId);
              }
            }
            setKitCatLinks(kitToCats);
          }
        } catch { }
        setLoading(false);
      } catch {
        setErro("Erro ao carregar evento");
        setLoading(false);
      }
    }
    if (eventoId) carregarEvento();
  }, [eventoId]);

  // ── Helpers
  function formatarCep(valor: string) {
    const n = valor.replace(/\D/g, "");
    if (n.length <= 5) return n;
    return `${n.slice(0, 5)}-${n.slice(5, 8)}`;
  }

  async function buscarCep(cep: string) {
    const cepLimpo = cep.replace(/\D/g, "");
    if (cepLimpo.length !== 8) return;
    try {
      const res = await fetch(`https://viacep.com.br/ws/${cepLimpo}/json/`);
      const data = await res.json();
      if (!data.erro) {
        setFormData(prev => ({
          ...prev,
          endereco: data.logradouro || prev.endereco,
          cidade: data.localidade || prev.cidade,
          estado: data.uf || prev.estado,
          localNome: data.bairro || prev.localNome,
        }));
      }
    } catch { }
  }

  // Manter refs sempre atualizados para evitar closures stale
  useEffect(() => { kitsRef.current = kits; }, [kits]);
  useEffect(() => { kitsOriginaisRef.current = kitsOriginais; }, [kitsOriginais]);

  async function salvarKitsAuto() {
    if (kitIsSavingRef.current) return; // evita execuções concorrentes
    kitIsSavingRef.current = true;

    const kitsSnap = kitsRef.current;
    const kitsOrigSnap = kitsOriginaisRef.current;
    const kitsOrigIds = kitsOrigSnap.map(k => k.id);
    const kitsSnapIds = kitsSnap.map(k => k.id);
    const kitIdMap = new Map<string, string>();

    setSaving(true);
    try {
      // 1. Excluir kits removidos
      for (const kitId of kitsOrigIds) {
        if (!kitsSnapIds.includes(kitId)) {
          await apiFetch(`/kits/${kitId}`, { method: "DELETE" }).catch(() => null);
        }
      }

      // 2. Criar ou atualizar kits válidos
      for (const kit of kitsSnap) {
        if (!kit.nome.trim()) continue;
        const payload = {
          eventoId,
          kit: {
            nome: kit.nome,
            descricao: kit.descricao || undefined,
            valor: kit.valor ?? 0,
            quantidade: kit.quantidade ?? null,
            ordem: kit.ordem,
            habilitadoParaPdv: kit.habilitadoParaPdv ?? false,
            itens: kit.itens.filter(i => i.nome.trim()).map(item => ({
              id: kitsOrigIds.includes(kit.id) ? item.id : undefined,
              nome: item.nome,
              descricao: item.descricao || undefined,
              temTamanhos: item.temTamanhos,
              isOpcional: item.isOpcional,
              preco: item.preco ?? null,
              quantidade: item.quantidade ?? null,
              quantidadeExtra: item.quantidadeExtra ?? 0,
              ordem: item.ordem,
              itemEventoId: item.itemEventoId ?? null,
              tamanhos: item.tamanhos.map(t => ({ nome: t.nome, ordem: t.ordem })),
            })),
          },
        };
        if (kitsOrigIds.includes(kit.id)) {
          const r = await apiFetch(`/kits/${kit.id}`, { method: "PUT", body: JSON.stringify(payload) }).catch(() => null);
          if (r?.ok) kitIdMap.set(kit.id, kit.id);
        } else {
          const r = await apiFetch("/kits", { method: "POST", body: JSON.stringify(payload) }).catch(() => null);
          if (r?.ok) {
            const body = await r.json().catch(() => null);
            const realId = body?.kit?.id;
            if (realId) kitIdMap.set(kit.id, realId);
          }
        }
      }

      // 3. Atualizar IDs temporários para IDs reais no state
      const hasNewIds = [...kitIdMap.entries()].some(([temp, real]) => temp !== real);
      if (hasNewIds) {
        skipNextKitSaveRef.current = true;
        setKits(prev => prev.map(k => ({ ...k, id: kitIdMap.get(k.id) ?? k.id })));
        setKitCatLinks(prev => {
          const next: Record<string, string[]> = {};
          for (const [tempId, catIds] of Object.entries(prev)) {
            next[kitIdMap.get(tempId) ?? tempId] = catIds;
          }
          return next;
        });
      }

      // 4. Sincronizar kitsOriginais com o que foi salvo
      // Mantém: kits originais (mesmo se PUT falhou, para não tratar como novos)
      // Mantém: kits novos que o POST teve sucesso (com ID real)
      // Remove: kits novos que o POST falhou (ID temporário) → serão tentados como POST novamente
      setKitsOriginais(
        kitsSnap
          .filter(k => kitsOrigIds.includes(k.id) || kitIdMap.has(k.id))
          .map(k => ({ ...k, id: kitIdMap.get(k.id) ?? k.id }))
      );

      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } finally {
      setSaving(false);
      kitIsSavingRef.current = false;
    }
  }

  // Auto-save kits com debounce de 800ms
  useEffect(() => {
    if (loading) return;
    if (skipNextKitSaveRef.current) {
      skipNextKitSaveRef.current = false;
      return;
    }
    if (kitAutoSaveTimerRef.current) clearTimeout(kitAutoSaveTimerRef.current);
    kitAutoSaveTimerRef.current = setTimeout(salvarKitsAuto, 800);
    return () => {
      if (kitAutoSaveTimerRef.current) clearTimeout(kitAutoSaveTimerRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kits]);

  const autoSave = useCallback(async (data: FormData) => {
    try {
      setSaving(true);
      const enderecoCompleto = data.numero ? `${data.endereco}, ${data.numero}` : data.endereco;
      await apiFetch(`/eventos/${eventoId}`, {
        method: "PUT",
        body: JSON.stringify({
          titulo: data.titulo || "Novo Evento",
          descricao: data.descricao || "Descrição do evento",
          regulamento: data.regulamento || "Regulamento do evento",
          dataEvento: data.dataEvento ? new Date(data.dataEvento).toISOString() : new Date().toISOString(),
          horarioLargada: data.horarioLargada || undefined,
          localNome: data.localNome || data.cidade || "Local",
          endereco: enderecoCompleto || "Endereço",
          cidade: data.cidade || "Cidade",
          estado: data.estado || "DF",
          coordenadas: data.coordenadas || undefined,
          cep: data.cep?.replace(/\D/g, "") || undefined,
          limiteInscricoes: data.limiteInscricoes ? parseInt(data.limiteInscricoes) : undefined,
          dataAberturaInscricoes: data.dataAberturaInscricoes && data.horaAberturaInscricoes
            ? `${data.dataAberturaInscricoes}T${data.horaAberturaInscricoes}:00.000Z` : null,
          dataEncerramentoInscricoes: data.dataEncerramentoInscricoes && data.horaEncerramentoInscricoes
            ? `${data.dataEncerramentoInscricoes}T${data.horaEncerramentoInscricoes}:00.000Z` : null,
          idadeMinima: parseInt(data.idadeMinima) || 16,
          idadeMaxima: data.idadeMaxima ? parseInt(data.idadeMaxima) : undefined,
          descricaoKit: data.descricaoKit || undefined,
          tamanhosDisponiveis: data.tamanhosDisponiveis,
          localRetirada: data.localRetirada || undefined,
          dataRetiradaInicio: data.dataRetiradaInicio ? new Date(data.dataRetiradaInicio).toISOString() : undefined,
          dataRetiradaFim: data.dataRetiradaFim ? new Date(data.dataRetiradaFim).toISOString() : undefined,
          horarioRetirada: data.horarioRetirada || undefined,
          contatoEvento: data.contatoEvento || undefined,
          observacoes: data.observacoes || undefined,
          status: data.status, destaque: data.destaque,
        }),
      });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch { /* silent */ } finally { setSaving(false); }
  }, [eventoId]);

  function handleChange(e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;
    const next = { ...formData, [name]: type === "checkbox" ? checked : value };
    setFormData(next);
    if (autoSaveTimeoutRef.current) clearTimeout(autoSaveTimeoutRef.current);
    autoSaveTimeoutRef.current = setTimeout(() => autoSave(next), 1000);
    if (name === "cep" && value.replace(/\D/g, "").length === 8) buscarCep(value);
  }

  function handleCepChange(e: React.ChangeEvent<HTMLInputElement>) {
    const formatted = formatarCep(e.target.value);
    setFormData(prev => ({ ...prev, cep: formatted }));
    if (formatted.replace(/\D/g, "").length === 8) buscarCep(formatted);
  }

  async function uploadImagem(file: File, tipo: "card" | "kit" | "banner") {
    setUploadingImage(prev => ({ ...prev, [tipo]: true }));
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("eventoId", eventoId);
      fd.append("tipo", tipo);
      const response = await fetch(`${API_BASE}/uploads/upload`, { method: "POST", credentials: "include", body: fd });
      if (!response.ok) { const e = await response.json(); throw new Error(e.error || "Erro ao enviar imagem"); }
      const { evento } = await response.json();
      const urlField = tipo === "card" ? "cardImagemUrl" : tipo === "kit" ? "kitImagemUrl" : "bannerImagemUrl";
      setFormData(prev => ({ ...prev, [urlField]: evento[urlField] }));
    } catch (error: any) { setErro(error.message || "Erro ao fazer upload"); } finally {
      setUploadingImage(prev => ({ ...prev, [tipo]: false }));
    }
  }

  async function uploadVideo(file: File) {
    setUploadingVideo(true); setVideoProgress(0); setErro("");
    try {
      const presignRes = await apiFetch("/uploads/presign", { method: "POST", body: JSON.stringify({ eventoId, tipo: "percurso", fileName: file.name, contentType: file.type }) });
      if (!presignRes.ok) { const e = await presignRes.json(); throw new Error(e.error || "Falha ao obter URL de upload"); }
      const { key, uploadUrl } = await presignRes.json();
      if (!uploadUrl) throw new Error("URL de upload inválida");
      await new Promise<void>((res, rej) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", uploadUrl);
        xhr.setRequestHeader("Content-Type", file.type);
        xhr.upload.onprogress = ev => { if (ev.lengthComputable) setVideoProgress(Math.round((ev.loaded / ev.total) * 100)); };
        xhr.onload = () => (xhr.status < 300 ? res() : rej(new Error("Upload falhou")));
        xhr.onerror = () => rej(new Error("Erro de rede"));
        xhr.send(file);
      });
      const confirmRes = await apiFetch("/uploads/confirm", { method: "POST", body: JSON.stringify({ eventoId, tipo: "percurso", key }) });
      const { evento } = await confirmRes.json();
      setFormData(prev => ({ ...prev, percursoVideoUrl: evento.percursoVideoUrl || "" }));
    } catch (err: any) { setErro(err.message || "Erro ao fazer upload do vídeo"); } finally { setUploadingVideo(false); }
  }

  async function deletarCategoria(m: Modalidade) {
    if (!m.isNew) {
      setErro("");
      const r = await apiFetch(`/categorias/${m.id}`, { method: "DELETE" });
      if (!r.ok) {
        const data = await r.json().catch(() => ({}));
        setErro(data.error || "Erro ao excluir modalidade");
        return;
      }
    }
    setModalidades(prev => prev.filter(x => x.id !== m.id));
    // Remove a categoria excluída de todos os kits em kitCatLinks
    setKitCatLinks(prev => {
      const next: Record<string, string[]> = {};
      for (const [kitId, catIds] of Object.entries(prev)) {
        const filtered = catIds.filter(id => id !== m.id);
        if (filtered.length > 0) next[kitId] = filtered;
      }
      return next;
    });
  }

  async function handleSubmit(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (autoSaveTimeoutRef.current) { clearTimeout(autoSaveTimeoutRef.current); autoSaveTimeoutRef.current = null; }
    // Cancela timer pendente de kits e aguarda qualquer save em progresso
    if (kitAutoSaveTimerRef.current) { clearTimeout(kitAutoSaveTimerRef.current); kitAutoSaveTimerRef.current = null; }
    const deadline = Date.now() + 5000;
    while (kitIsSavingRef.current && Date.now() < deadline) {
      await new Promise(r => setTimeout(r, 50));
    }
    setSaving(true); setErro("");
    try {
      const enderecoCompleto = formData.numero ? `${formData.endereco}, ${formData.numero}` : formData.endereco;
      const res = await apiFetch(`/eventos/${eventoId}`, {
        method: "PUT",
        body: JSON.stringify({
          titulo: formData.titulo, slug: formData.slug || undefined,
          descricao: formData.descricao, regulamento: formData.regulamento,
          dataEvento: new Date(formData.dataEvento).toISOString(),
          horarioLargada: formData.horarioLargada || undefined,
          localNome: formData.localNome || formData.cidade, endereco: enderecoCompleto,
          cidade: formData.cidade, estado: formData.estado,
          coordenadas: formData.coordenadas || undefined,
          cep: formData.cep?.replace(/\D/g, "") || undefined,
          limiteInscricoes: formData.limiteInscricoes ? parseInt(formData.limiteInscricoes) : undefined,
          dataAberturaInscricoes: formData.dataAberturaInscricoes && formData.horaAberturaInscricoes
            ? `${formData.dataAberturaInscricoes}T${formData.horaAberturaInscricoes}:00.000Z` : null,
          dataEncerramentoInscricoes: formData.dataEncerramentoInscricoes && formData.horaEncerramentoInscricoes
            ? `${formData.dataEncerramentoInscricoes}T${formData.horaEncerramentoInscricoes}:00.000Z` : null,
          idadeMinima: parseInt(formData.idadeMinima),
          idadeMaxima: formData.idadeMaxima ? parseInt(formData.idadeMaxima) : undefined,
          descricaoKit: formData.descricaoKit || undefined,
          tamanhosDisponiveis: formData.tamanhosDisponiveis,
          localRetirada: formData.localRetirada || undefined,
          dataRetiradaInicio: formData.dataRetiradaInicio ? new Date(formData.dataRetiradaInicio).toISOString() : undefined,
          dataRetiradaFim: formData.dataRetiradaFim ? new Date(formData.dataRetiradaFim).toISOString() : undefined,
          horarioRetirada: formData.horarioRetirada || undefined,
          informacoesEntregaKit: formData.informacoesEntregaKit || undefined,
          contatoEvento: formData.contatoEvento || undefined,
          observacoes: formData.observacoes || undefined,
          status: formData.status, destaque: formData.destaque,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        // Gerenciar categorias — captura IDs reais de categorias novas para salvar kit links
        const catIdMap = new Map<string, string>();
        for (const m of modalidades) {
          const idx = modalidades.findIndex(x => x.id === m.id);
          if (m.isNew) {
            try {
              const r = await apiFetch(`/eventos/${eventoId}/categorias`, { method: "POST", body: JSON.stringify({ nome: m.nome, distancia: m.distancia, tipo: m.tipo, genero: "MISTO", ativo: true, ordem: idx, descricao: m.descricao || undefined }) });
              if (r.ok) { const body = await r.json(); catIdMap.set(m.id, body.categoria.id); }
            } catch { }
          } else {
            catIdMap.set(m.id, m.id);
            try { await apiFetch(`/categorias/${m.id}`, { method: "PUT", body: JSON.stringify({ nome: m.nome, distancia: m.distancia, tipo: m.tipo, ordem: idx, descricao: m.descricao || undefined }) }); } catch { }
          }
        }
        // Cupons
        for (const cupomId of cuponsParaDeletar) { try { await apiFetch(`/cupons/${cupomId}`, { method: "DELETE" }); } catch { } }
        for (const cupom of cupons) {
          try {
            if (cupom.isNew) {
              await apiFetch("/cupons", { method: "POST", body: JSON.stringify({ codigo: cupom.codigo, descricao: cupom.descricao || undefined, tipo: cupom.tipo, valor: cupom.valor, eventoId, quantidadeTotal: cupom.quantidadeTotal || undefined, dataInicio: new Date(cupom.dataInicio).toISOString(), dataFim: new Date(cupom.dataFim).toISOString(), valorMinimo: cupom.valorMinimo || undefined, ativo: cupom.ativo }) });
            } else {
              await apiFetch(`/cupons/${cupom.id}`, { method: "PUT", body: JSON.stringify({ codigo: cupom.codigo, descricao: cupom.descricao || undefined, tipo: cupom.tipo, valor: cupom.valor, quantidadeTotal: cupom.quantidadeTotal || undefined, dataInicio: new Date(cupom.dataInicio).toISOString(), dataFim: new Date(cupom.dataFim).toISOString(), valorMinimo: cupom.valorMinimo || undefined, ativo: cupom.ativo }) });
            }
          } catch { }
        }

        // ── Kits ──────────────────────────────────────────────────────────────
        // kitIdMap mapeia tempId (Date.now()) → id real do banco após POST
        const kitIdMap = new Map<string, string>();
        const kitErros: string[] = [];
        const kitsOriginaisIds = kitsOriginais.map(k => k.id);
        const kitsAtuaisIds = kits.map(k => k.id);

        // Excluir kits removidos pelo admin
        for (const kitId of kitsOriginaisIds) {
          if (!kitsAtuaisIds.includes(kitId)) {
            const r = await apiFetch(`/kits/${kitId}`, { method: "DELETE" }).catch(() => null);
            if (!r || !r.ok) {
              const b = await r?.json().catch(() => ({})) ?? {};
              kitErros.push(b.error || "Erro ao excluir kit");
            }
          }
        }

        // Criar ou atualizar kits, rastreando IDs reais
        for (const kit of kits) {
          if (!kit.nome.trim()) {
            kitErros.push(`Kit sem nome: informe um nome para continuar`);
            continue;
          }
          const payload = {
            eventoId,
            kit: {
              nome: kit.nome,
              descricao: kit.descricao || undefined,
              valor: kit.valor ?? 0,
              quantidade: kit.quantidade ?? null,
              ordem: kit.ordem,
              habilitadoParaPdv: kit.habilitadoParaPdv ?? false,
              itens: kit.itens.filter(i => i.nome.trim()).map(item => ({
                id: item.id,
                nome: item.nome,
                descricao: item.descricao || undefined,
                temTamanhos: item.temTamanhos,
                isOpcional: item.isOpcional,
                preco: item.preco ?? null,
                quantidade: item.quantidade ?? null,
                quantidadeExtra: item.quantidadeExtra ?? 0,
                ordem: item.ordem,
                itemEventoId: item.itemEventoId ?? null,
                tamanhos: item.tamanhos.map(t => ({ nome: t.nome, ordem: t.ordem })),
              })),
            },
          };
          if (kitsOriginaisIds.includes(kit.id)) {
            // Kit existente → PUT
            const r = await apiFetch(`/kits/${kit.id}`, { method: "PUT", body: JSON.stringify(payload) }).catch(() => null);
            if (r?.ok) {
              kitIdMap.set(kit.id, kit.id);
            } else {
              const b = await r?.json().catch(() => ({})) ?? {};
              kitErros.push(b.error || `Erro ao salvar kit "${kit.nome}"`);
            }
          } else {
            // Kit novo → POST; captura ID real do banco
            const r = await apiFetch("/kits", { method: "POST", body: JSON.stringify(payload) }).catch(() => null);
            if (r?.ok) {
              const body = await r.json().catch(() => null);
              kitIdMap.set(kit.id, body?.kit?.id ?? kit.id);
            } else {
              const b = await r?.json().catch(() => ({})) ?? {};
              kitErros.push(b.error || `Erro ao criar kit "${kit.nome}"`);
            }
          }
        }

        if (kitErros.length > 0) {
          setErro(kitErros[0]);
          // Reload kits do banco para sincronizar IDs reais dos kits já salvos
          try {
            const kr = await apiFetch(`/kits/evento/${eventoId}?admin=true`);
            if (kr.ok) {
              const kd = await kr.json();
              const loaded: Kit[] = (kd.kits ?? []).map((k: any) => ({
                id: k.id, nome: k.nome, descricao: k.descricao || "",
                valor: k.valor ?? 0, quantidade: k.quantidade ?? null, ordem: k.ordem,
                habilitadoParaPdv: k.habilitadoParaPdv ?? false,
                itens: k.itens.map((item: any) => ({
                  id: item.id, nome: item.nome, descricao: item.descricao || "",
                  temTamanhos: item.temTamanhos, isOpcional: item.isOpcional ?? false,
                  preco: item.preco ?? null, quantidade: item.quantidade ?? null,
                  quantidadeExtra: item.quantidadeExtra ?? 0, ordem: item.ordem,
                  tamanhos: item.tamanhos.map((t: any) => ({ id: t.id, nome: t.nome, ordem: t.ordem })),
                })),
              }));
              setKits(loaded);
              setKitsOriginais(loaded);
              // Remapear kitCatLinks para usar IDs reais dos kits salvos com sucesso
              setKitCatLinks(prev => {
                const next: Record<string, string[]> = {};
                for (const [tempId, catIds] of Object.entries(prev)) {
                  const realId = kitIdMap.get(tempId) ?? tempId;
                  next[realId] = catIds;
                }
                return next;
              });
            }
          } catch { }
          return;
        }

        // ── Vínculos kit↔categoria usando IDs reais ───────────────────────────
        // Inverte kitCatLinks (kitId→catIds) para o formato da API (catId→kitIds)
        const catToKitsMap: Record<string, string[]> = {};
        for (const [tempKitId, catIds] of Object.entries(kitCatLinks)) {
          const realKitId = kitIdMap.get(tempKitId) ?? tempKitId;
          for (const tempCatId of catIds) {
            const realCatId = catIdMap.get(tempCatId) ?? tempCatId;
            (catToKitsMap[realCatId] ??= []).push(realKitId);
          }
        }
        const linksPayload = Object.entries(catToKitsMap)
          .map(([categoriaId, kitIds]) => ({ categoriaId, kitIds }));
        await apiFetch(`/eventos/${eventoId}/kit-categorias`, {
          method: "PUT",
          body: JSON.stringify({ links: linksPayload }),
        }).catch(() => null);

        setSaved(true);
        setTimeout(() => setSaved(false), 2500);
      } else { setErro(data.error || "Erro ao atualizar evento"); }
    } catch { setErro("Erro ao conectar com o servidor"); } finally { setSaving(false); }
  }

  // ── Common props for steps
  const stepProps = { formData, setFormData, handleChange, handleCepChange, buscarCep };

  const status = statusLabel(formData.status);

  if (loading) {
    return <Loading />;
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* ── PAGE HEADER ─────────────────────────────────────────── */}
      <div className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-screen-xl mx-auto px-4 sm:px-6 py-3 sm:h-[60px] flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          {/* Left - Row 1 no Mobile */}
          <div className="flex items-center justify-between sm:justify-start gap-3 min-w-0">
            <div className="flex items-center gap-3">
              <Link href="/admin/eventos" className="flex items-center gap-1.5 text-slate-500 hover:text-slate-800 text-sm font-medium transition-colors shrink-0">
                <ArrowLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Eventos</span>
              </Link>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <span className="text-slate-800 font-semibold text-sm truncate max-w-[200px]">{formData.titulo || "Editar Evento"}</span>
              <span className={`hidden sm:inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0 ${status.color}`}>{status.label}</span>
            </div>

            <div className="flex sm:hidden items-center gap-2">
              {saving && <Loader2 className="w-4 h-4 animate-spin text-slate-400" />}
              {saved && !saving && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
            </div>
          </div>

          {/* Right - Row 2 no Mobile */}
          <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-3">
              {saving && (
                <span className="flex items-center gap-1.5 text-xs text-slate-400">
                  <Loader2 className="w-3 h-3 animate-spin" /> Salvando…
                </span>
              )}
              {saved && !saving && (
                <span className="flex items-center gap-1.5 text-xs text-emerald-600">
                  <CheckCircle2 className="w-3 h-3" /> Salvo
                </span>
              )}
            </div>

            {/* ── Toggle Rascunho / Ativo ── */}
            <div className="flex flex-1 sm:flex-none justify-center sm:justify-start items-center gap-2 py-1.5 px-3 sm:px-0 sm:py-0 bg-slate-50 sm:bg-transparent rounded-lg sm:rounded-none border sm:border-0 border-slate-200 sm:border-l sm:pl-3">
              <span className={`text-xs font-semibold uppercase tracking-wider ${isAtivo ? "text-slate-400" : "text-slate-700"}`}>Rascunho</span>
              <button
                type="button"
                onClick={() => {
                  if (!isAtivo) {
                    if (statusSelecionado && statusSelecionado !== "RASCUNHO") {
                      setIsAtivo(true);
                      const next = { ...formData, status: statusSelecionado };
                      setFormData(next);
                      autoSave(next);
                    } else {
                      setModalStatusAberto(true);
                    }
                  } else {
                    setIsAtivo(false);
                    const next = { ...formData, status: "RASCUNHO" };
                    setFormData(next);
                    autoSave(next);
                  }
                }}
                className={`relative inline-flex h-6 w-12 items-center rounded-full transition-colors ${isAtivo ? "bg-emerald-500" : "bg-slate-300"}`}
              >
                <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${isAtivo ? "translate-x-6" : "translate-x-0.5"}`} />
              </button>
              <span className={`text-xs font-semibold uppercase tracking-wider ${isAtivo ? "text-emerald-600" : "text-slate-400"}`}>Aberto</span>
            </div>

            {formData.slug && (
              <a href={`/eventos/${formData.slug}`} target="_blank" rel="noopener noreferrer"
                className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-800 border border-slate-200 rounded-lg px-3 py-1.5 transition-colors">
                <Eye className="w-3.5 h-3.5" /> Ver Página
              </a>
            )}
          </div>

          {/* ── Modal de escolha de status ── */}
          {modalStatusAberto && (
            <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
              <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl">
                <h2 className="text-base font-bold text-slate-900 mb-4">Escolha o status do evento</h2>
                <div className="space-y-1.5">
                  <p className="text-[10px] font-bold text-emerald-600 uppercase tracking-widest mb-2">Inscrições Abertas</p>
                  {[
                    { value: "PRE_VENDA", label: "Pré-Venda", color: "bg-purple-400" },
                    { value: "INSCRICOES_ABERTAS", label: "Inscrições Abertas", color: "bg-emerald-400" },
                    { value: "ULTIMAS_UNIDADES", label: "Últimas Vagas", color: "bg-orange-400" },
                  ].map(s => (
                    <button key={s.value} onClick={() => setStatusSelecionado(s.value)} type="button"
                      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border text-left transition-all ${statusSelecionado === s.value ? "border-[#ed7424] bg-orange-50" : "border-slate-200 hover:bg-slate-50"}`}>
                      <span className={`w-2.5 h-2.5 rounded-full ${s.color}`} />
                      <span className="text-sm font-medium text-slate-700">{s.label}</span>
                      {statusSelecionado === s.value && <CheckCircle2 className="w-4 h-4 text-[#ed7424] ml-auto" />}
                    </button>
                  ))}
                </div>
                <div className="flex gap-3 mt-5">
                  <button type="button" onClick={() => setModalStatusAberto(false)}
                    className="flex-1 px-4 py-2.5 border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors">
                    Cancelar
                  </button>
                  <button type="button"
                    onClick={() => {
                      if (statusSelecionado) {
                        setIsAtivo(true);
                        const next = { ...formData, status: statusSelecionado };
                        setFormData(next);
                        autoSave(next);
                        setModalStatusAberto(false);
                      }
                    }}
                    disabled={!statusSelecionado}
                    className="flex-1 px-4 py-2.5 bg-[#ed7424] hover:bg-[#de5a1a] text-white rounded-xl text-sm font-semibold transition-colors disabled:opacity-40">
                    Confirmar
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── BODY ────────────────────────────────────────────────── */}
      <div className="max-w-screen-xl mx-auto px-4 sm:px-6 py-6 flex gap-6 items-start">

        {/* ── STEPPER LATERAL ───────────────────────────────────── */}
        <aside className="hidden lg:flex flex-col w-[220px] shrink-0 sticky top-[76px]">
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            <div className="px-4 py-3 border-b border-slate-100">
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-widest">Seções</p>
            </div>
            <nav className="p-2 space-y-0.5">
              {STEPS.map(s => {
                const Icon = s.icon;
                const isActive = step === s.id;
                const isDone = step > s.id;
                return (
                  <button key={s.id} onClick={() => setStep(s.id)} type="button"
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all text-sm font-medium ${isActive
                      ? "bg-[#ed7424]/10 text-[#ed7424]"
                      : isDone
                        ? "text-emerald-600 hover:bg-emerald-50"
                        : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                      }`}>
                    <span className={`w-5 h-5 flex items-center justify-center rounded-full text-[10px] font-bold shrink-0 ${isActive ? "bg-[#ed7424] text-white" : isDone ? "bg-emerald-500 text-white" : "bg-slate-100 text-slate-400"
                      }`}>
                      {isDone ? "✓" : s.id}
                    </span>
                    {s.label}
                  </button>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* ── MAIN CONTENT ──────────────────────────────────────── */}
        <div className="flex-1 min-w-0 space-y-5 pb-32">
          {/* Mobile step pills */}
          <div
            className="lg:hidden flex gap-2 overflow-x-auto pb-3 mb-2 snap-x table-scroll"
          >
            {STEPS.map(s => (
              <button key={s.id} onClick={() => setStep(s.id)} type="button"
                className={`shrink-0 snap-center px-4 py-2 rounded-full text-xs font-bold tracking-wide transition-all border ${step === s.id ? "bg-[#ed7424] text-white border-[#ed7424] shadow-md shadow-orange-500/20" : step > s.id ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-white text-slate-500 border-slate-200"
                  }`}>
                {s.short}
              </button>
            ))}
          </div>

          {/* Error */}
          {erro && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm flex items-start gap-2">
              <span className="font-medium">Erro:</span> {erro}
              <button onClick={() => setErro("")} className="ml-auto text-red-400 hover:text-red-600">✕</button>
            </div>
          )}

          {/* Step content */}
          <form onSubmit={handleSubmit}>
            {step === 1 && <BasicInfoStep {...stepProps} />}
            {step === 2 && <DatesStep {...stepProps} />}
            {step === 3 && <LocationStep {...stepProps} handleCepChange={handleCepChange} buscarCep={buscarCep} />}
            {step === 4 && (
              <CategoriesStep
                modalidades={modalidades}
                setModalidades={setModalidades}
                onDeletar={deletarCategoria}
                formData={formData}
                handleChange={handleChange}
              />
            )}
            {step === 5 && <ItensStep eventoId={eventoId} itensEvento={itensEvento} setItensEvento={setItensEvento} />}
            {step === 6 && (
              <KitsStep
                formData={formData}
                setFormData={setFormData}
                handleChange={handleChange}
                kits={kits}
                setKits={setKits}
                modalidades={modalidades}
                kitCatLinks={kitCatLinks}
                onKitCatLinksChange={setKitCatLinks}
                itensEvento={itensEvento}
              />
            )}
            {step === 7 && (
              <CouponsStep
                cupons={cupons}
                setCupons={setCupons}
                cuponsParaDeletar={cuponsParaDeletar}
                setCuponsParaDeletar={setCuponsParaDeletar}
              />
            )}
            {step === 8 && (
              <MediaStep
                formData={formData}
                setFormData={setFormData}
                uploadingImage={uploadingImage}
                uploadingVideo={uploadingVideo}
                videoProgress={videoProgress}
                previewLocal={previewLocal}
                setPreviewLocal={setPreviewLocal}
                uploadImagem={uploadImagem}
                uploadVideo={uploadVideo}
              />
            )}
            {step === 9 && (
              <ConfigStep
                formData={formData}
                setFormData={setFormData}
                handleChange={handleChange}
                isAtivo={isAtivo}
                setIsAtivo={setIsAtivo}
                modalStatusAberto={modalStatusAberto}
                setModalStatusAberto={setModalStatusAberto}
                statusSelecionado={statusSelecionado}
                setStatusSelecionado={setStatusSelecionado}
                autoSave={autoSave}
              />
            )}
          </form>
        </div>
      </div>

      {/* ── STICKY FOOTER ACTIONS ─────────────────────────────── */}
      <div className="fixed bottom-0 left-0 right-0 z-40 bg-white/90 border-t border-slate-200">
        <div className="max-w-screen-xl mx-auto px-6 py-3 flex items-center justify-between gap-4">
          {/* Left: back */}
          <button type="button" disabled={step === 1} onClick={() => setStep(s => Math.max(1, s - 1))}
            className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-600 border border-slate-200 bg-white rounded-xl hover:bg-slate-50 transition-colors disabled:opacity-40 disabled:cursor-not-allowed">
            <ChevronLeft className="w-4 h-4" /> Voltar
          </button>

          {/* Center: step indicator */}
          <div className="hidden sm:flex items-center gap-1.5">
            {STEPS.map(s => (
              <div key={s.id} className={`rounded-full transition-all ${step === s.id ? "w-5 h-2 bg-[#ed7424]" : step > s.id ? "w-2 h-2 bg-emerald-400" : "w-2 h-2 bg-slate-200"}`} />
            ))}
          </div>
          <span className="sm:hidden text-xs text-slate-500 font-medium">{step} / {STEPS.length}</span>

          {/* Right: save + next */}
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => handleSubmit()} disabled={saving}
              className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-700 border border-slate-200 bg-white rounded-xl hover:bg-slate-50 transition-colors disabled:opacity-50">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span className="hidden sm:inline">{saving ? "Salvando…" : "Salvar"}</span>
            </button>

            {step < STEPS.length ? (
              <button type="button" onClick={() => setStep(s => Math.min(STEPS.length, s + 1))}
                className="flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-[#ed7424] hover:bg-[#de5a1a] rounded-xl transition-colors shadow-sm">
                Próximo <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button type="button" onClick={() => handleSubmit()}
                disabled={saving}
                className="flex items-center gap-2 px-5 py-2 text-sm font-semibold text-white bg-[#ed7424] hover:bg-[#de5a1a] rounded-xl transition-colors shadow-sm disabled:opacity-50">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Salvar Evento
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
