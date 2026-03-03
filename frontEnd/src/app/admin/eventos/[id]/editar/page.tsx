"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  MapPin,
  FileText,
  Settings,
  Save,
  Loader2,
  Link as LinkIcon,
  Clock,
  Package,
  Users,
  CalendarClock,
  Route,
  Plus,
  Trash2,
  Check,
  Ticket,
  X,
  Pencil,
  Percent,
  DollarSign,
  Upload,
  Image as ImageIcon,
} from "lucide-react";
import { GerenciadorKits, Kit } from "@/components/eventos/GerenciadorKits";
import { apiFetch, API_BASE } from "@/lib/api";

export default function EditarEventoPage() {
  const router = useRouter();
  const params = useParams();
  const eventoId = params.id as string;

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [erro, setErro] = useState("");
  const [etapa, setEtapa] = useState(1);
  const [subEtapaInscricoes, setSubEtapaInscricoes] = useState<"quantidade" | "modalidades" | "kits">("quantidade");

  // Estados para toggle ativar/desativar
  const [isAtivo, setIsAtivo] = useState(false);
  const [modalStatusAberto, setModalStatusAberto] = useState(false);
  const [statusSelecionado, setStatusSelecionado] = useState("");
  const autoSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Interface para modalidades
  interface Modalidade {
    id: string;
    nome: string;
    distancia: string;
    tipo: "UNISSEX" | "SENIOR" | "PCD";
    ativo: boolean;
    valor: number;          // em centavos
    vagasTotal: number | null; // null = sem limite
  }

  // Interface para cupons
  interface Cupom {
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
    isNew?: boolean; // Para identificar cupons novos vs existentes
  }

  // 9 modalidades fixas
  const [modalidades, setModalidades] = useState<Modalidade[]>([
    { id: "2_5_UNISSEX", nome: "2,5KM Unissex", distancia: "2.5KM", tipo: "UNISSEX", ativo: false, valor: 0, vagasTotal: null },
    { id: "2_5_SENIOR",  nome: "2,5KM 60+",     distancia: "2.5KM", tipo: "SENIOR",  ativo: false, valor: 0, vagasTotal: null },
    { id: "2_5_PCD",     nome: "2,5KM PCD",      distancia: "2.5KM", tipo: "PCD",     ativo: false, valor: 0, vagasTotal: null },
    { id: "5_UNISSEX",   nome: "5KM Unissex",    distancia: "5KM",   tipo: "UNISSEX", ativo: false, valor: 0, vagasTotal: null },
    { id: "5_SENIOR",    nome: "5KM 60+",        distancia: "5KM",   tipo: "SENIOR",  ativo: false, valor: 0, vagasTotal: null },
    { id: "5_PCD",       nome: "5KM PCD",        distancia: "5KM",   tipo: "PCD",     ativo: false, valor: 0, vagasTotal: null },
    { id: "10_UNISSEX",  nome: "10KM Unissex",   distancia: "10KM",  tipo: "UNISSEX", ativo: false, valor: 0, vagasTotal: null },
    { id: "10_SENIOR",   nome: "10KM 60+",       distancia: "10KM",  tipo: "SENIOR",  ativo: false, valor: 0, vagasTotal: null },
    { id: "10_PCD",      nome: "10KM PCD",       distancia: "10KM",  tipo: "PCD",     ativo: false, valor: 0, vagasTotal: null },
  ]);

  // Mapeamento de categorias existentes no banco (modalidadeId -> categoriaId no banco)
  const [categoriasExistentes, setCategoriasExistentes] = useState<Record<string, string>>({});

  // Estado para cupons
  const [cupons, setCupons] = useState<Cupom[]>([]);
  const [cuponsParaDeletar, setCuponsParaDeletar] = useState<string[]>([]);
  const [modalCupom, setModalCupom] = useState<{ open: boolean; cupom: Cupom | null }>({
    open: false,
    cupom: null,
  });
  const [cupomForm, setCupomForm] = useState<Cupom>({
    id: "",
    codigo: "",
    descricao: "",
    tipo: "PORCENTAGEM",
    valor: 0,
    quantidadeTotal: null,
    dataInicio: "",
    dataFim: "",
    valorMinimo: null,
    ativo: true,
    isNew: true,
  });

  // Estado para kits
  const [kits, setKits] = useState<Kit[]>([]);
  const [kitsOriginais, setKitsOriginais] = useState<Kit[]>([]);

  // Estado para upload de imagens
  const [uploadingImage, setUploadingImage] = useState<{
    card: boolean;
    kit: boolean;
    banner: boolean;
  }>({ card: false, kit: false, banner: false });
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);

  const [previewLocal, setPreviewLocal] = useState<{
    card: string | null;
    kit: string | null;
    banner: string | null;
  }>({ card: null, kit: null, banner: null });

  // Função para fazer upload de imagem no R2
  async function uploadImagem(file: File, tipo: "card" | "kit" | "banner") {
    setUploadingImage(prev => ({ ...prev, [tipo]: true }));

    try {
      // Criar FormData para enviar arquivo
      const formDataUpload = new FormData();
      formDataUpload.append("file", file);
      formDataUpload.append("eventoId", eventoId);
      formDataUpload.append("tipo", tipo);

      // Upload via backend (evita CORS do R2)
      const response = await fetch(`${API_BASE}/uploads/upload`, {
        method: "POST",
        credentials: "include",
        body: formDataUpload,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Erro ao enviar imagem");
      }

      const { evento } = await response.json();

      // Atualizar URL no formData
      const urlField = tipo === "card" ? "cardImagemUrl" : tipo === "kit" ? "kitImagemUrl" : "bannerImagemUrl";
      setFormData(prev => ({ ...prev, [urlField]: evento[urlField] }));

      console.log(`[Upload] ${tipo} salvo com sucesso!`);
    } catch (error: any) {
      console.error("[Upload] Erro:", error);
      setErro(error.message || "Erro ao fazer upload da imagem");
    } finally {
      setUploadingImage(prev => ({ ...prev, [tipo]: false }));
    }
  }

  // Função para fazer upload de vídeo no R2 via presigned URL
  async function uploadVideo(file: File) {
    setUploadingVideo(true);
    setVideoProgress(0);
    try {
      const presignRes = await apiFetch("/uploads/presign", {
        method: "POST",
        body: JSON.stringify({ eventoId, tipo: "percurso", fileName: file.name, contentType: file.type }),
      });
      const { key, uploadUrl } = await presignRes.json();

      await new Promise<void>((res, rej) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", uploadUrl);
        xhr.setRequestHeader("Content-Type", file.type);
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) setVideoProgress(Math.round((ev.loaded / ev.total) * 100));
        };
        xhr.onload = () => (xhr.status < 300 ? res() : rej(new Error("Upload falhou")));
        xhr.onerror = () => rej(new Error("Erro de rede"));
        xhr.send(file);
      });

      const confirmRes = await apiFetch("/uploads/confirm", {
        method: "POST",
        body: JSON.stringify({ eventoId, tipo: "percurso", key }),
      });
      const { evento } = await confirmRes.json();
      setFormData(prev => ({ ...prev, percursoVideoUrl: evento.percursoVideoUrl || "" }));
    } catch (err: any) {
      console.error("[Upload] Erro no vídeo:", err);
      setErro(err.message || "Erro ao fazer upload do vídeo");
    } finally {
      setUploadingVideo(false);
    }
  }

  // Dados do formulário
  const [formData, setFormData] = useState({
    // Informações básicas
    titulo: "",
    slug: "",
    descricao: "",
    regulamento: "",
    // Data e horário do evento
    dataEvento: "",
    horarioLargada: "",
    // Localização
    cep: "",
    endereco: "",
    numero: "",
    localNome: "",
    cidade: "",
    estado: "",
    // Entrega de Kit
    informacoesEntregaKit: "",
    // Inscrições - Quantidade e Data
    limiteInscricoes: "",
    dataAberturaInscricoes: "",
    horaAberturaInscricoes: "",
    dataEncerramentoInscricoes: "",
    horaEncerramentoInscricoes: "",
    // Configurações
    idadeMinima: "16",
    idadeMaxima: "",
    // Kit
    descricaoKit: "",
    tamanhosDisponiveis: ["PP", "P", "M", "G", "GG"],
    // Retirada do kit
    localRetirada: "",
    dataRetiradaInicio: "",
    dataRetiradaFim: "",
    horarioRetirada: "",
    // Contato
    contatoEvento: "",
    observacoes: "",
    // Status
    status: "RASCUNHO",
    destaque: false,
    // Imagens
    cardImagemUrl: "",
    cardImagemFile: null as File | null,
    kitImagemUrl: "",
    kitImagemFile: null as File | null,
    bannerImagemUrl: "",
    bannerImagemFile: null as File | null,
    // Vídeo
    percursoVideoUrl: "",
  });

  // Carregar dados do evento
  useEffect(() => {
    async function carregarEvento() {
      try {
        const response = await apiFetch(`/eventos/admin/${eventoId}`);

        if (!response.ok) {
          setErro("Evento não encontrado");
          setLoading(false);
          return;
        }

        const data = await response.json();
        const evento = data.evento;

        // Extrair número do endereço se tiver vírgula
        let endereco = evento.endereco || "";
        let numero = "";
        if (endereco.includes(",")) {
          const partes = endereco.split(",");
          endereco = partes[0].trim();
          numero = partes[1]?.trim() || "";
        }

        // Preencher formulário com dados do evento
        setFormData({
          titulo: evento.titulo || "",
          slug: evento.slug || "",
          descricao: evento.descricao || "",
          regulamento: evento.regulamento || "",
          dataEvento: evento.dataEvento ? evento.dataEvento.split("T")[0] : "",
          horarioLargada: evento.horarioLargada || "",
          cep: evento.cep ? formatarCep(evento.cep) : "",
          endereco: endereco,
          numero: numero,
          localNome: evento.localNome || "",
          cidade: evento.cidade || "",
          estado: evento.estado || "",
          informacoesEntregaKit: "",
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
          status: evento.status || "RASCUNHO",
          destaque: evento.destaque ?? false,
          // Imagens
          cardImagemUrl: evento.cardImagemUrl || "",
          cardImagemFile: null,
          kitImagemUrl: evento.kitImagemUrl || "",
          kitImagemFile: null,
          bannerImagemUrl: evento.bannerImagemUrl || "",
          bannerImagemFile: null,
          // Vídeo
          percursoVideoUrl: evento.percursoVideoUrl || "",
        });

        // Setar estado ativo (não é rascunho)
        setIsAtivo(evento.status !== "RASCUNHO");
        if (evento.status && evento.status !== "RASCUNHO") {
          setStatusSelecionado(evento.status);
        }

        // Carregar cupons do evento
        if (evento.cupons && evento.cupons.length > 0) {
          setCupons(
            evento.cupons.map((c: any) => ({
              id: c.id,
              codigo: c.codigo,
              descricao: c.descricao || "",
              tipo: c.tipo,
              valor: c.valor,
              quantidadeTotal: c.quantidadeTotal,
              quantidadeUsada: c.quantidadeUsada || 0,
              dataInicio: c.dataInicio,
              dataFim: c.dataFim,
              valorMinimo: c.valorMinimo,
              ativo: c.ativo,
              isNew: false,
            }))
          );
        }

        // Carregar categorias e marcar modalidades ativas
        if (evento.categorias && evento.categorias.length > 0) {
          const categoriasMap: Record<string, string> = {};

          evento.categorias.forEach((cat: any) => {
            // Encontrar modalidade correspondente pelo nome
            const modalidadeEncontrada = [
              { id: "2_5_UNISSEX", nome: "2,5KM Unissex" },
              { id: "2_5_SENIOR",  nome: "2,5KM 60+" },
              { id: "2_5_PCD",     nome: "2,5KM PCD" },
              { id: "5_UNISSEX",   nome: "5KM Unissex" },
              { id: "5_SENIOR",    nome: "5KM 60+" },
              { id: "5_PCD",       nome: "5KM PCD" },
              { id: "10_UNISSEX",  nome: "10KM Unissex" },
              { id: "10_SENIOR",   nome: "10KM 60+" },
              { id: "10_PCD",      nome: "10KM PCD" },
            ].find(m => m.nome === cat.nome);

            if (modalidadeEncontrada) {
              categoriasMap[modalidadeEncontrada.id] = cat.id;
            }
          });

          setCategoriasExistentes(categoriasMap);

          // Marcar modalidades correspondentes como ativas e preencher valores
          setModalidades((prev) =>
            prev.map((m) => {
              if (categoriasMap[m.id]) {
                const cat = evento.categorias.find((c: any) => c.id === categoriasMap[m.id]);
                return { ...m, ativo: true, valor: cat?.valor ?? 0, vagasTotal: cat?.vagasTotal ?? null };
              }
              return m;
            })
          );
        }

        // Carregar kits do evento
        try {
          const kitsResponse = await apiFetch(`/kits/evento/${eventoId}`);
          if (kitsResponse.ok) {
            const kitsData = await kitsResponse.json();
            if (kitsData.kits && kitsData.kits.length > 0) {
              const kitsCarregados = kitsData.kits.map((k: any) => ({
                id: k.id,
                nome: k.nome,
                descricao: k.descricao || "",
                quantidade: k.quantidade ?? null,
                ordem: k.ordem,
                itens: k.itens.map((item: any) => ({
                  id: item.id,
                  nome: item.nome,
                  descricao: item.descricao || "",
                  temTamanhos: item.temTamanhos,
                  preco: item.preco ?? null,
                  quantidade: item.quantidade ?? null,
                  ordem: item.ordem,
                  tamanhos: item.tamanhos.map((t: any) => ({
                    id: t.id,
                    nome: t.nome,
                    ordem: t.ordem,
                  })),
                })),
              }));
              setKits(kitsCarregados);
              setKitsOriginais(kitsCarregados);
            }
          }
        } catch (error) {
          console.error("Erro ao carregar kits:", error);
        }

        setLoading(false);
      } catch (error) {
        console.error("Erro ao carregar evento:", error);
        setErro("Erro ao carregar evento");
        setLoading(false);
      }
    }

    if (eventoId) {
      carregarEvento();
    }
  }, [eventoId]);

  // Funções para gerenciar modalidades
  function toggleModalidade(id: string) {
    setModalidades((prev) =>
      prev.map((m) => (m.id === id ? { ...m, ativo: !m.ativo } : m))
    );
  }

  function atualizarValorModalidade(id: string, valor: number) {
    setModalidades((prev) =>
      prev.map((m) => (m.id === id ? { ...m, valor } : m))
    );
  }

  function atualizarVagasModalidade(id: string, vagas: number | null) {
    setModalidades((prev) =>
      prev.map((m) => (m.id === id ? { ...m, vagasTotal: vagas } : m))
    );
  }

  // Funções para gerenciar cupons
  function abrirModalCupom(cupom?: Cupom) {
    if (cupom) {
      setCupomForm({
        ...cupom,
        dataInicio: cupom.dataInicio.split("T")[0],
        dataFim: cupom.dataFim.split("T")[0],
      });
      setModalCupom({ open: true, cupom });
    } else {
      setCupomForm({
        id: Date.now().toString(),
        codigo: "",
        descricao: "",
        tipo: "PORCENTAGEM",
        valor: 0,
        quantidadeTotal: null,
        dataInicio: "",
        dataFim: "",
        valorMinimo: null,
        ativo: true,
        isNew: true,
      });
      setModalCupom({ open: true, cupom: null });
    }
  }

  function fecharModalCupom() {
    setModalCupom({ open: false, cupom: null });
  }

  function salvarCupom() {
    if (!cupomForm.codigo || !cupomForm.dataInicio || !cupomForm.dataFim || cupomForm.valor <= 0) {
      return;
    }

    if (modalCupom.cupom) {
      // Editando cupom existente
      setCupons((prev) =>
        prev.map((c) => (c.id === cupomForm.id ? { ...cupomForm, codigo: cupomForm.codigo.toUpperCase() } : c))
      );
    } else {
      // Criando novo cupom
      setCupons((prev) => [...prev, { ...cupomForm, codigo: cupomForm.codigo.toUpperCase(), isNew: true }]);
    }
    fecharModalCupom();
  }

  function removerCupom(cupom: Cupom) {
    if (!cupom.isNew) {
      // Marcar para deletar no servidor
      setCuponsParaDeletar((prev) => [...prev, cupom.id]);
    }
    setCupons((prev) => prev.filter((c) => c.id !== cupom.id));
  }

  function handleCupomFormChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;

    setCupomForm((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  const estados = [
    "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA",
    "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN",
    "RS", "RO", "RR", "SC", "SP", "SE", "TO"
  ];

  // Buscar endereço pelo CEP
  async function buscarCep(cep: string) {
    const cepLimpo = cep.replace(/\D/g, "");
    if (cepLimpo.length !== 8) return;

    try {
      const response = await fetch(`https://viacep.com.br/ws/${cepLimpo}/json/`);
      const data = await response.json();

      if (!data.erro) {
        setFormData((prev) => ({
          ...prev,
          endereco: data.logradouro || prev.endereco,
          cidade: data.localidade || prev.cidade,
          estado: data.uf || prev.estado,
          localNome: data.bairro || prev.localNome,
        }));
      }
    } catch (error) {
      console.error("Erro ao buscar CEP:", error);
    }
  }

  // Função de auto-save com debounce
  const autoSave = useCallback(async (dataToSave: typeof formData) => {
    try {
      setSaving(true);

      const enderecoCompleto = dataToSave.numero
        ? `${dataToSave.endereco}, ${dataToSave.numero}`
        : dataToSave.endereco;

      const dadosEvento: any = {
        titulo: dataToSave.titulo || "Novo Evento",
        descricao: dataToSave.descricao || "Descrição do evento",
        regulamento: dataToSave.regulamento || "Regulamento do evento",
        dataEvento: dataToSave.dataEvento ? new Date(dataToSave.dataEvento).toISOString() : new Date().toISOString(),
        horarioLargada: dataToSave.horarioLargada || undefined,
        localNome: dataToSave.localNome || dataToSave.cidade || "Local",
        endereco: enderecoCompleto || "Endereço",
        cidade: dataToSave.cidade || "Cidade",
        estado: dataToSave.estado || "DF",
        cep: dataToSave.cep?.replace(/\D/g, "") || undefined,
        limiteInscricoes: dataToSave.limiteInscricoes ? parseInt(dataToSave.limiteInscricoes) : undefined,
        dataAberturaInscricoes: dataToSave.dataAberturaInscricoes && dataToSave.horaAberturaInscricoes
          ? new Date(`${dataToSave.dataAberturaInscricoes}T${dataToSave.horaAberturaInscricoes}`).toISOString()
          : null,
        dataEncerramentoInscricoes: dataToSave.dataEncerramentoInscricoes && dataToSave.horaEncerramentoInscricoes
          ? new Date(`${dataToSave.dataEncerramentoInscricoes}T${dataToSave.horaEncerramentoInscricoes}`).toISOString()
          : null,
        idadeMinima: parseInt(dataToSave.idadeMinima) || 16,
        idadeMaxima: dataToSave.idadeMaxima ? parseInt(dataToSave.idadeMaxima) : undefined,
        descricaoKit: dataToSave.descricaoKit || undefined,
        tamanhosDisponiveis: dataToSave.tamanhosDisponiveis,
        localRetirada: dataToSave.localRetirada || undefined,
        dataRetiradaInicio: dataToSave.dataRetiradaInicio ? new Date(dataToSave.dataRetiradaInicio).toISOString() : undefined,
        dataRetiradaFim: dataToSave.dataRetiradaFim ? new Date(dataToSave.dataRetiradaFim).toISOString() : undefined,
        horarioRetirada: dataToSave.horarioRetirada || undefined,
        contatoEvento: dataToSave.contatoEvento || undefined,
        observacoes: dataToSave.observacoes || undefined,
        status: dataToSave.status,
        destaque: dataToSave.destaque,
      };

      await apiFetch(`/eventos/${eventoId}`, {
        method: "PUT",
        body: JSON.stringify(dadosEvento),
      });
    } catch (error) {
      console.error("Erro no auto-save:", error);
    } finally {
      setSaving(false);
    }
  }, [eventoId]);

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;

    if (name === "descricao" && value.length > 200) {
      return;
    }

    const newFormData = {
      ...formData,
      [name]: type === "checkbox" ? checked : value,
    };

    setFormData(newFormData);

    // Auto-save com debounce de 1 segundo
    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
    }
    autoSaveTimeoutRef.current = setTimeout(() => {
      autoSave(newFormData);
    }, 1000);

    if (name === "cep" && value.replace(/\D/g, "").length === 8) {
      buscarCep(value);
    }
  }

  function formatarCep(valor: string) {
    const numeros = valor.replace(/\D/g, "");
    if (numeros.length <= 5) return numeros;
    return `${numeros.slice(0, 5)}-${numeros.slice(5, 8)}`;
  }

  function handleCepChange(e: React.ChangeEvent<HTMLInputElement>) {
    const valorFormatado = formatarCep(e.target.value);
    setFormData((prev) => ({ ...prev, cep: valorFormatado }));

    if (valorFormatado.replace(/\D/g, "").length === 8) {
      buscarCep(valorFormatado);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErro("");

    try {
      const enderecoCompleto = formData.numero
        ? `${formData.endereco}, ${formData.numero}`
        : formData.endereco;

      const dadosEvento: any = {
        titulo: formData.titulo,
        slug: formData.slug || undefined,
        descricao: formData.descricao,
        regulamento: formData.regulamento,
        dataEvento: new Date(formData.dataEvento).toISOString(),
        horarioLargada: formData.horarioLargada || undefined,
        localNome: formData.localNome || formData.cidade,
        endereco: enderecoCompleto,
        cidade: formData.cidade,
        estado: formData.estado,
        cep: formData.cep?.replace(/\D/g, "") || undefined,
        limiteInscricoes: formData.limiteInscricoes ? parseInt(formData.limiteInscricoes) : undefined,
        dataAberturaInscricoes: formData.dataAberturaInscricoes && formData.horaAberturaInscricoes
          ? new Date(`${formData.dataAberturaInscricoes}T${formData.horaAberturaInscricoes}`).toISOString()
          : null,
        dataEncerramentoInscricoes: formData.dataEncerramentoInscricoes && formData.horaEncerramentoInscricoes
          ? new Date(`${formData.dataEncerramentoInscricoes}T${formData.horaEncerramentoInscricoes}`).toISOString()
          : null,
        idadeMinima: parseInt(formData.idadeMinima),
        idadeMaxima: formData.idadeMaxima ? parseInt(formData.idadeMaxima) : undefined,
        descricaoKit: formData.descricaoKit || undefined,
        tamanhosDisponiveis: formData.tamanhosDisponiveis,
        localRetirada: formData.localRetirada || undefined,
        dataRetiradaInicio: formData.dataRetiradaInicio ? new Date(formData.dataRetiradaInicio).toISOString() : undefined,
        dataRetiradaFim: formData.dataRetiradaFim ? new Date(formData.dataRetiradaFim).toISOString() : undefined,
        horarioRetirada: formData.horarioRetirada || undefined,
        contatoEvento: formData.contatoEvento || undefined,
        observacoes: formData.informacoesEntregaKit
          ? `Entrega de Kit: ${formData.informacoesEntregaKit}${formData.observacoes ? `\n\n${formData.observacoes}` : ""}`
          : formData.observacoes || undefined,
        status: formData.status,
        destaque: formData.destaque,
      };

      const response = await apiFetch(`/eventos/${eventoId}`, {
        method: "PUT",
        body: JSON.stringify(dadosEvento),
      });

      const data = await response.json();

      if (response.ok) {
        // Gerenciar categorias (modalidades)
        const modalidadesSelecionadas = modalidades.filter((m) => m.ativo);

        // Deletar categorias que foram desmarcadas
        for (const modalidade of modalidades) {
          if (!modalidade.ativo && categoriasExistentes[modalidade.id]) {
            try {
              await apiFetch(`/categorias/${categoriasExistentes[modalidade.id]}`, {
                method: "DELETE",
              });
            } catch (error) {
              console.error("Erro ao deletar categoria:", error);
            }
          }
        }

        // Criar ou atualizar categorias ativas
        for (const modalidade of modalidadesSelecionadas) {
          const ordemIndex = modalidades.findIndex((m) => m.id === modalidade.id);
          if (!categoriasExistentes[modalidade.id]) {
            // Criar nova categoria
            try {
              await apiFetch(`/eventos/${eventoId}/categorias`, {
                method: "POST",
                body: JSON.stringify({
                  nome: modalidade.nome,
                  distancia: modalidade.distancia,
                  tipo: modalidade.tipo,
                  valor: modalidade.valor,
                  vagasTotal: modalidade.vagasTotal ?? undefined,
                  genero: "MISTO",
                  ativo: true,
                  ordem: ordemIndex,
                }),
              });
            } catch (error) {
              console.error("Erro ao criar categoria:", error);
            }
          } else {
            // Atualizar categoria existente (valor/vagas/ordem podem ter mudado)
            try {
              await apiFetch(`/categorias/${categoriasExistentes[modalidade.id]}`, {
                method: "PUT",
                body: JSON.stringify({
                  valor: modalidade.valor,
                  vagasTotal: modalidade.vagasTotal ?? null,
                  ordem: ordemIndex,
                }),
              });
            } catch (error) {
              console.error("Erro ao atualizar categoria:", error);
            }
          }
        }


        // Deletar cupons marcados para deleção
        for (const cupomId of cuponsParaDeletar) {
          try {
            await apiFetch(`/cupons/${cupomId}`, {
              method: "DELETE",
            });
          } catch (error) {
            console.error("Erro ao deletar cupom:", error);
          }
        }

        // Criar novos cupons e atualizar existentes
        for (const cupom of cupons) {
          try {
            if (cupom.isNew) {
              // Criar novo cupom
              await apiFetch("/cupons", {
                method: "POST",
                body: JSON.stringify({
                  codigo: cupom.codigo,
                  descricao: cupom.descricao || undefined,
                  tipo: cupom.tipo,
                  valor: cupom.valor,
                  eventoId: eventoId,
                  quantidadeTotal: cupom.quantidadeTotal || undefined,
                  dataInicio: new Date(cupom.dataInicio).toISOString(),
                  dataFim: new Date(cupom.dataFim).toISOString(),
                  valorMinimo: cupom.valorMinimo || undefined,
                  ativo: cupom.ativo,
                }),
              });
            } else {
              // Atualizar cupom existente
              await apiFetch(`/cupons/${cupom.id}`, {
                method: "PUT",
                body: JSON.stringify({
                  codigo: cupom.codigo,
                  descricao: cupom.descricao || undefined,
                  tipo: cupom.tipo,
                  valor: cupom.valor,
                  quantidadeTotal: cupom.quantidadeTotal || undefined,
                  dataInicio: new Date(cupom.dataInicio).toISOString(),
                  dataFim: new Date(cupom.dataFim).toISOString(),
                  valorMinimo: cupom.valorMinimo || undefined,
                  ativo: cupom.ativo,
                }),
              });
            }
          } catch (error) {
            console.error("Erro ao salvar cupom:", error);
          }
        }

        // Gerenciar kits
        const kitsOriginaisIds = kitsOriginais.map((k) => k.id);
        const kitsAtuaisIds = kits.map((k) => k.id);

        // Deletar kits que foram removidos
        for (const kitId of kitsOriginaisIds) {
          if (!kitsAtuaisIds.includes(kitId)) {
            try {
              await apiFetch(`/kits/${kitId}`, {
                method: "DELETE",
              });
            } catch (error) {
              console.error("Erro ao deletar kit:", error);
            }
          }
        }

        // Criar novos kits e atualizar existentes
        for (const kit of kits) {
          try {
            const isNovoKit = !kitsOriginaisIds.includes(kit.id);

            if (isNovoKit) {
              // Criar novo kit
              await apiFetch("/kits", {
                method: "POST",
                body: JSON.stringify({
                  eventoId: eventoId,
                  kit: {
                    nome: kit.nome,
                    descricao: kit.descricao || undefined,
                    quantidade: kit.quantidade ?? undefined,
                    ordem: kit.ordem,
                    itens: kit.itens.map((item) => ({
                      nome: item.nome,
                      descricao: item.descricao || undefined,
                      temTamanhos: item.temTamanhos,
                      preco: item.preco ?? null,
                      quantidade: item.quantidade ?? null,
                      ordem: item.ordem,
                      tamanhos: item.tamanhos.map((tamanho) => ({
                        nome: tamanho.nome,
                        ordem: tamanho.ordem,
                      })),
                    })),
                  },
                }),
              });
            } else {
              // Atualizar kit existente
              await apiFetch(`/kits/${kit.id}`, {
                method: "PUT",
                body: JSON.stringify({
                  kit: {
                    nome: kit.nome,
                    descricao: kit.descricao || undefined,
                    quantidade: kit.quantidade ?? undefined,
                    ordem: kit.ordem,
                    itens: kit.itens.map((item) => ({
                      nome: item.nome,
                      descricao: item.descricao || undefined,
                      temTamanhos: item.temTamanhos,
                      preco: item.preco ?? null,
                      quantidade: item.quantidade ?? null,
                      ordem: item.ordem,
                      tamanhos: item.tamanhos.map((tamanho) => ({
                        nome: tamanho.nome,
                        ordem: tamanho.ordem,
                      })),
                    })),
                  },
                }),
              });
            }
          } catch (error) {
            console.error("Erro ao salvar kit:", error);
          }
        }

        router.push("/admin/eventos");
      } else {
        setErro(data.error || "Erro ao atualizar evento");
      }
    } catch (error) {
      console.error("Erro ao atualizar evento:", error);
      setErro("Erro ao conectar com o servidor");
    } finally {
      setSaving(false);
    }
  }

  const etapas = [
    { numero: 1, titulo: "Informações Básicas", icon: FileText },
    { numero: 2, titulo: "Inscrições", icon: Users },
    { numero: 3, titulo: "Configurações", icon: Settings },
    { numero: 4, titulo: "Cupons", icon: Ticket },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <Loader2 className="w-12 h-12 text-[#ed7424] animate-spin mx-auto mb-4" />
          <p className="text-slate-500">Carregando evento...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <Link
          href="/admin/eventos"
          className="inline-flex items-center gap-2 text-slate-500 hover:text-slate-700 mb-4 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar para eventos
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Editar Evento</h1>
            <p className="text-slate-500 mt-1">Atualize as informações do evento</p>
          </div>
          <div className="flex items-center gap-3">
            {/* Indicador de salvamento */}
            {saving && (
              <span className="text-sm text-slate-400 flex items-center gap-1">
                <Loader2 className="w-3 h-3 animate-spin" />
                Salvando...
              </span>
            )}
            {/* Toggle Ativar/Desativar */}
            <div className="flex items-center gap-2">
              <span className={`text-sm font-medium ${isAtivo ? "text-slate-400" : "text-slate-700"}`}>
                Rascunho
              </span>
              <button
                type="button"
                onClick={() => {
                  if (!isAtivo) {
                    // Ativar - verificar se já tem status selecionado
                    if (statusSelecionado && statusSelecionado !== "RASCUNHO") {
                      // Já tem status, ativar diretamente
                      setIsAtivo(true);
                      setFormData(prev => ({ ...prev, status: statusSelecionado }));
                      autoSave({ ...formData, status: statusSelecionado });
                    } else {
                      // Não tem status, abrir modal
                      setModalStatusAberto(true);
                    }
                  } else {
                    // Desativar - voltar para rascunho
                    setIsAtivo(false);
                    setFormData(prev => ({ ...prev, status: "RASCUNHO" }));
                    autoSave({ ...formData, status: "RASCUNHO" });
                  }
                }}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  isAtivo ? "bg-emerald-500" : "bg-slate-300"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    isAtivo ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
              <span className={`text-sm font-medium ${isAtivo ? "text-emerald-600" : "text-slate-400"}`}>
                Inscrições Abertas
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Modal de escolha de status */}
      {modalStatusAberto && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md mx-4 shadow-xl">
            <h2 className="text-xl font-bold text-slate-900 mb-4">Escolha o status do evento</h2>

            <div className="space-y-2">
              <p className="text-xs font-semibold text-slate-400 uppercase mb-2">Inscrições Abertas</p>
              {[
                { value: "PRE_VENDA", label: "Pré-Venda", color: "bg-purple-500" },
                { value: "INSCRICOES_ABERTAS", label: "Inscrições Abertas", color: "bg-emerald-500" },
                { value: "ULTIMAS_UNIDADES", label: "Últimas Vagas", color: "bg-orange-500" },
              ].map((status) => (
                <button
                  key={status.value}
                  onClick={() => setStatusSelecionado(status.value)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border transition-colors ${
                    statusSelecionado === status.value
                      ? "border-emerald-500 bg-emerald-50"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <span className={`w-3 h-3 rounded-full ${status.color}`}></span>
                  <span className="font-medium text-slate-700">{status.label}</span>
                  {statusSelecionado === status.value && (
                    <Check className="w-4 h-4 text-emerald-500 ml-auto" />
                  )}
                </button>
              ))}

              <p className="text-xs font-semibold text-slate-400 uppercase mb-2 mt-4">Inscrições Fechadas</p>
              {[
                { value: "EM_BREVE", label: "Em Breve", color: "bg-blue-500" },
                { value: "INSCRICOES_ESGOTADAS", label: "Inscrições Esgotadas", color: "bg-red-500" },
                { value: "INSCRICOES_CANCELADAS", label: "Inscrições Canceladas", color: "bg-slate-500" },
              ].map((status) => (
                <button
                  key={status.value}
                  onClick={() => setStatusSelecionado(status.value)}
                  className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border transition-colors ${
                    statusSelecionado === status.value
                      ? "border-emerald-500 bg-emerald-50"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <span className={`w-3 h-3 rounded-full ${status.color}`}></span>
                  <span className="font-medium text-slate-700">{status.label}</span>
                  {statusSelecionado === status.value && (
                    <Check className="w-4 h-4 text-emerald-500 ml-auto" />
                  )}
                </button>
              ))}
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={() => setModalStatusAberto(false)}
                className="flex-1 px-4 py-2.5 border border-slate-200 rounded-xl font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={() => {
                  if (statusSelecionado) {
                    setIsAtivo(true);
                    setFormData(prev => ({ ...prev, status: statusSelecionado }));
                    autoSave({ ...formData, status: statusSelecionado });
                    setModalStatusAberto(false);
                  }
                }}
                disabled={!statusSelecionado}
                className="flex-1 px-4 py-2.5 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white rounded-xl font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Indicador de etapas */}
      <div className="mb-8 bg-white rounded-2xl p-4 overflow-x-auto">
        <div className="flex items-center justify-between min-w-max">
          {etapas.map((e, index) => (
            <div key={e.numero} className="flex items-center">
              <button
                onClick={() => setEtapa(e.numero)}
                className={`flex items-center gap-2 px-3 py-2 rounded-xl transition-colors ${
                  etapa === e.numero
                    ? "bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-slate-900"
                    : etapa > e.numero
                    ? "bg-green-500/20 text-green-400"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                <e.icon className="w-4 h-4" />
                <span className="hidden sm:inline font-medium text-sm">{e.titulo}</span>
              </button>
              {index < etapas.length - 1 && (
                <div className={`w-6 sm:w-12 h-0.5 mx-1 ${etapa > e.numero ? "bg-green-500" : "bg-slate-200"}`} />
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Erro */}
      {erro && (
        <div className="mb-6 p-4 bg-red-500/20 border border-red-500/50 rounded-xl text-red-400">
          {erro}
        </div>
      )}

      {/* Formulário */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Etapa 1: Informações Básicas */}
        {etapa === 1 && (
          <div className="space-y-6">
            {/* Título e URL */}
            <div className="bg-white rounded-2xl p-6 space-y-6">
              <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#ed7424]" />
                Informações do Evento
              </h2>

              <div>
                <label className="block text-sm font-medium text-slate-600 mb-2">
                  Título do Evento
                </label>
                <input
                  type="text"
                  name="titulo"
                  value={formData.titulo}
                  onChange={handleChange}
                  required
                  placeholder="Ex: Corrida de Natal 2025"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-600 mb-2">
                  <span className="flex items-center gap-2">
                    <LinkIcon className="w-4 h-4" />
                    URL Personalizada
                  </span>
                </label>
                <div className="flex items-center">
                  <span className="px-4 py-3 bg-slate-50 border border-r-0 border-slate-200 rounded-l-xl text-slate-400 text-sm">
                    contapassos.com.br/eventos/
                  </span>
                  <input
                    type="text"
                    name="slug"
                    value={formData.slug}
                    onChange={handleChange}
                    placeholder="corrida-de-natal-2025"
                    className="flex-1 px-4 py-3 bg-slate-50 border border-slate-200 rounded-r-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>
              </div>
            </div>

            {/* Data e Hora */}
            <div className="bg-white rounded-2xl p-6 space-y-6">
              <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-[#ed7424]" />
                Data e Hora
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-2">
                    Data do Evento
                  </label>
                  <input
                    type="date"
                    name="dataEvento"
                    value={formData.dataEvento}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-2">
                    <span className="flex items-center gap-2">
                      <Clock className="w-4 h-4" />
                      Hora de Início
                    </span>
                  </label>
                  <input
                    type="time"
                    name="horarioLargada"
                    value={formData.horarioLargada}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>
              </div>
            </div>

            {/* Localização */}
            <div className="bg-white rounded-2xl p-6 space-y-6">
              <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <MapPin className="w-5 h-5 text-[#ed7424]" />
                Localização
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-2">
                    CEP
                  </label>
                  <input
                    type="text"
                    name="cep"
                    value={formData.cep}
                    onChange={handleCepChange}
                    required
                    maxLength={9}
                    placeholder="00000-000"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                  />
                  <p className="text-xs text-slate-400 mt-1">
                    Digite o CEP para preencher automaticamente
                  </p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-2">
                    Nome do Local
                  </label>
                  <input
                    type="text"
                    name="localNome"
                    value={formData.localNome}
                    onChange={handleChange}
                    placeholder="Ex: Parque Ibirapuera"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div className="sm:col-span-3">
                  <label className="block text-sm font-medium text-slate-600 mb-2">
                    Endereço
                  </label>
                  <input
                    type="text"
                    name="endereco"
                    value={formData.endereco}
                    onChange={handleChange}
                    required
                    placeholder="Ex: Av. Pedro Alvares Cabral"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-2">
                    Número
                  </label>
                  <input
                    type="text"
                    name="numero"
                    value={formData.numero}
                    onChange={handleChange}
                    placeholder="S/N"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-2">
                    Cidade
                  </label>
                  <input
                    type="text"
                    name="cidade"
                    value={formData.cidade}
                    onChange={handleChange}
                    required
                    placeholder="São Paulo"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-2">
                    UF
                  </label>
                  <select
                    name="estado"
                    value={formData.estado}
                    onChange={handleChange}
                    required
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424]"
                  >
                    <option value="">Selecione</option>
                    {estados.map((uf) => (
                      <option key={uf} value={uf}>
                        {uf}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Descrição e Regulamento */}
            <div className="bg-white rounded-2xl p-6 space-y-6">
              <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <FileText className="w-5 h-5 text-[#ed7424]" />
                Descrição e Regulamento
              </h2>

              <div>
                <label className="block text-sm font-medium text-slate-600 mb-2">
                  Descrição do Evento
                  <span className="text-slate-400 font-normal ml-2">
                    ({formData.descricao.length}/200 caracteres)
                  </span>
                </label>
                <textarea
                  name="descricao"
                  value={formData.descricao}
                  onChange={handleChange}
                  required
                  rows={3}
                  placeholder="Descrição do evento"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424] resize-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-600 mb-2">
                  Regulamento
                </label>
                <textarea
                  name="regulamento"
                  value={formData.regulamento}
                  onChange={handleChange}
                  required
                  rows={6}
                  placeholder="Regulamento completo do evento..."
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424] resize-none"
                />
              </div>
            </div>

            {/* Entrega de Kit */}
            <div className="bg-white rounded-2xl p-6 space-y-6">
              <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <Package className="w-5 h-5 text-[#ed7424]" />
                Informações de Entrega de Kit
              </h2>

              <div>
                <label className="block text-sm font-medium text-slate-600 mb-2">
                  Informações sobre entrega do kit
                </label>
                <textarea
                  name="informacoesEntregaKit"
                  value={formData.informacoesEntregaKit}
                  onChange={handleChange}
                  rows={4}
                  placeholder="Ex: A entrega dos kits será realizada no dia 23/12 das 9h às 18h no Ginásio Municipal..."
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424] resize-none"
                />
              </div>
            </div>

            {/* Status do Evento */}
            <div className="bg-white rounded-2xl p-6 space-y-6">
              <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <Settings className="w-5 h-5 text-[#ed7424]" />
                Status do Evento
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Grupo: Inscrições Abertas */}
                <div className="p-4 bg-slate-50 rounded-xl space-y-3">
                  <h4 className="text-sm font-medium text-green-400 flex items-center gap-2">
                    <span className="w-2 h-2 bg-green-400 rounded-full"></span>
                    Inscrições Abertas
                  </h4>
                  <div className="space-y-2">
                    <label className="flex items-center gap-3 cursor-pointer p-2 rounded-lg hover:bg-white transition-colors">
                      <input
                        type="radio"
                        name="status"
                        value="PRE_VENDA"
                        checked={formData.status === "PRE_VENDA"}
                        onChange={handleChange}
                        className="w-4 h-4 text-[#ed7424] bg-slate-50 border-slate-200 focus:ring-[#ed7424]"
                      />
                      <span className="text-slate-600">Pré-Venda</span>
                    </label>
                    <label className="flex items-center gap-3 cursor-pointer p-2 rounded-lg hover:bg-white transition-colors">
                      <input
                        type="radio"
                        name="status"
                        value="INSCRICOES_ABERTAS"
                        checked={formData.status === "INSCRICOES_ABERTAS"}
                        onChange={handleChange}
                        className="w-4 h-4 text-[#ed7424] bg-slate-50 border-slate-200 focus:ring-[#ed7424]"
                      />
                      <span className="text-slate-600">Inscrições Abertas</span>
                    </label>
                    <label className="flex items-center gap-3 cursor-pointer p-2 rounded-lg hover:bg-white transition-colors">
                      <input
                        type="radio"
                        name="status"
                        value="ULTIMAS_UNIDADES"
                        checked={formData.status === "ULTIMAS_UNIDADES"}
                        onChange={handleChange}
                        className="w-4 h-4 text-[#ed7424] bg-slate-50 border-slate-200 focus:ring-[#ed7424]"
                      />
                      <span className="text-slate-600">Últimas Vagas</span>
                    </label>
                  </div>
                </div>

                {/* Grupo: Inscrições Fechadas */}
                <div className="p-4 bg-slate-50 rounded-xl space-y-3">
                  <h4 className="text-sm font-medium text-red-400 flex items-center gap-2">
                    <span className="w-2 h-2 bg-red-400 rounded-full"></span>
                    Inscrições Fechadas
                  </h4>
                  <div className="space-y-2">
                    <label className="flex items-center gap-3 cursor-pointer p-2 rounded-lg hover:bg-white transition-colors">
                      <input
                        type="radio"
                        name="status"
                        value="EM_BREVE"
                        checked={formData.status === "EM_BREVE"}
                        onChange={handleChange}
                        className="w-4 h-4 text-[#ed7424] bg-slate-50 border-slate-200 focus:ring-[#ed7424]"
                      />
                      <span className="text-slate-600">Em Breve</span>
                    </label>
                    <label className="flex items-center gap-3 cursor-pointer p-2 rounded-lg hover:bg-white transition-colors">
                      <input
                        type="radio"
                        name="status"
                        value="INSCRICOES_ESGOTADAS"
                        checked={formData.status === "INSCRICOES_ESGOTADAS"}
                        onChange={handleChange}
                        className="w-4 h-4 text-[#ed7424] bg-slate-50 border-slate-200 focus:ring-[#ed7424]"
                      />
                      <span className="text-slate-600">Inscrições Esgotadas</span>
                    </label>
                    <label className="flex items-center gap-3 cursor-pointer p-2 rounded-lg hover:bg-white transition-colors">
                      <input
                        type="radio"
                        name="status"
                        value="INSCRICOES_CANCELADAS"
                        checked={formData.status === "INSCRICOES_CANCELADAS"}
                        onChange={handleChange}
                        className="w-4 h-4 text-[#ed7424] bg-slate-50 border-slate-200 focus:ring-[#ed7424]"
                      />
                      <span className="text-slate-600">Inscrições Canceladas</span>
                    </label>
                  </div>
                </div>
              </div>

            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setEtapa(2)}
                className="px-6 py-3 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-slate-900 font-semibold rounded-xl hover:opacity-90 transition-opacity"
              >
                Próximo
              </button>
            </div>
          </div>
        )}

        {/* Etapa 2: Inscrições */}
        {etapa === 2 && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl p-6">
              <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                <Users className="w-5 h-5 text-[#ed7424]" />
                Inscrições
              </h2>

              <div className="flex gap-2 mt-4 border-b border-slate-200 pb-4 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setSubEtapaInscricoes("quantidade")}
                  className={`shrink-0 flex items-center gap-2 px-4 py-2 rounded-xl transition-colors ${
                    subEtapaInscricoes === "quantidade"
                      ? "bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-slate-900"
                      : "bg-slate-50 text-slate-500 hover:text-slate-700"
                  }`}
                >
                  <CalendarClock className="w-4 h-4" />
                  Período de Inscrições
                </button>
                <button
                  type="button"
                  onClick={() => setSubEtapaInscricoes("modalidades")}
                  className={`shrink-0 flex items-center gap-2 px-4 py-2 rounded-xl transition-colors ${
                    subEtapaInscricoes === "modalidades"
                      ? "bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-slate-900"
                      : "bg-slate-50 text-slate-500 hover:text-slate-700"
                  }`}
                >
                  <Route className="w-4 h-4" />
                  Categorias
                </button>
                <button
                  type="button"
                  onClick={() => setSubEtapaInscricoes("kits")}
                  className={`shrink-0 flex items-center gap-2 px-4 py-2 rounded-xl transition-colors ${
                    subEtapaInscricoes === "kits"
                      ? "bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-slate-900"
                      : "bg-slate-50 text-slate-500 hover:text-slate-700"
                  }`}
                >
                  <Package className="w-4 h-4" />
                  Kits
                </button>
              </div>
            </div>

            {subEtapaInscricoes === "quantidade" && (
              <div className="bg-white rounded-2xl p-6 space-y-6">

                <div className="p-4 bg-slate-50 rounded-xl space-y-4">
                  <h4 className="text-sm font-medium text-green-400 flex items-center gap-2">
                    <span className="w-2 h-2 bg-green-400 rounded-full"></span>
                    Abertura das Inscrições
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-500 mb-2">
                        Data de Abertura
                      </label>
                      <input
                        type="date"
                        name="dataAberturaInscricoes"
                        value={formData.dataAberturaInscricoes}
                        onChange={handleChange}
                        required
                        className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424]"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-500 mb-2">
                        Horário de Abertura
                      </label>
                      <input
                        type="time"
                        name="horaAberturaInscricoes"
                        value={formData.horaAberturaInscricoes}
                        onChange={handleChange}
                        required
                        className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424]"
                      />
                    </div>
                  </div>
                </div>

                <div className="p-4 bg-slate-50 rounded-xl space-y-4">
                  <h4 className="text-sm font-medium text-red-400 flex items-center gap-2">
                    <span className="w-2 h-2 bg-red-400 rounded-full"></span>
                    Encerramento das Inscrições
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-slate-500 mb-2">
                        Data de Encerramento
                      </label>
                      <input
                        type="date"
                        name="dataEncerramentoInscricoes"
                        value={formData.dataEncerramentoInscricoes}
                        onChange={handleChange}
                        required
                        className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424]"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-slate-500 mb-2">
                        Horário de Encerramento
                      </label>
                      <input
                        type="time"
                        name="horaEncerramentoInscricoes"
                        value={formData.horaEncerramentoInscricoes}
                        onChange={handleChange}
                        required
                        className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424]"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {subEtapaInscricoes === "modalidades" && (
              <div className="bg-white rounded-2xl p-6 space-y-6">
                <div className="border-b border-slate-200 pb-4">
                  <h3 className="text-md font-medium text-slate-600 flex items-center gap-2">
                    <Route className="w-4 h-4 text-[#ed7424]" />
                    Percursos / Distâncias
                  </h3>
                  <p className="text-sm text-slate-400 mt-1">
                    Ative as modalidades disponíveis e defina o valor de cada uma.
                  </p>
                </div>

                {/* Selecionar todas + Total de vagas */}
                {(() => {
                  const todasAtivas = modalidades.every((m) => m.ativo);
                  const totalVagas = modalidades
                    .filter((m) => m.ativo && m.vagasTotal !== null)
                    .reduce((acc, m) => acc + (m.vagasTotal ?? 0), 0);
                  const temLimite = modalidades.some((m) => m.ativo && m.vagasTotal !== null);
                  return (
                    <div className="flex items-center gap-3">
                      <div className="flex-1 flex items-center justify-between px-4 py-3 bg-slate-50 rounded-xl border border-slate-200">
                        <span className="text-sm font-medium text-slate-600">Total de vagas</span>
                        <span className="text-sm font-bold text-slate-900">
                          {temLimite ? totalVagas.toLocaleString("pt-BR") : "Sem limite definido"}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setModalidades((prev) => prev.map((m) => ({ ...m, ativo: !todasAtivas })))}
                        className="px-6 py-3 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-slate-900 font-semibold rounded-xl hover:opacity-90 transition-opacity whitespace-nowrap"
                      >
                        {todasAtivas ? "Desmarcar todas" : "Selecionar todas"}
                      </button>
                    </div>
                  );
                })()}

                <div className="space-y-3">
                  {modalidades.map((modalidade) => (
                    <div
                      key={modalidade.id}
                      onClick={() => toggleModalidade(modalidade.id)}
                      className={`p-4 rounded-xl border transition-colors cursor-pointer select-none ${
                        modalidade.ativo
                          ? "bg-slate-50 border-[#ed7424]"
                          : "bg-slate-50/50 border-slate-200 hover:border-slate-300"
                      }`}
                    >
                      <div className="flex flex-wrap items-start sm:items-center gap-3 sm:gap-4">
                        {/* Toggle (visual only) */}
                        <div
                          className={`w-6 h-6 flex-shrink-0 mt-0.5 sm:mt-0 rounded-lg border-2 flex items-center justify-center transition-colors ${
                            modalidade.ativo
                              ? "bg-[#ed7424] border-[#ed7424]"
                              : "border-slate-200"
                          }`}
                        >
                          {modalidade.ativo && <Check className="w-4 h-4 text-slate-900" />}
                        </div>

                        {/* Info */}
                        <div className="flex-1 flex items-center gap-3 min-w-0">
                          <p className={`font-medium text-sm ${modalidade.ativo ? "text-slate-900" : "text-slate-500"}`}>
                            {modalidade.nome}
                          </p>
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium shrink-0 ${
                            modalidade.tipo === "UNISSEX" ? "bg-orange-100 text-orange-600" :
                            modalidade.tipo === "SENIOR" ? "bg-blue-100 text-blue-600" :
                            "bg-green-100 text-green-600"
                          }`}>
                            {modalidade.tipo === "UNISSEX" ? "Unissex" : modalidade.tipo === "SENIOR" ? "60+" : "PCD"}
                          </span>
                        </div>

                        {/* Valor + Vagas */}
                        {modalidade.ativo && (
                          <div className="w-full sm:w-auto flex items-center gap-3 pl-9 sm:pl-0" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center gap-2">
                              <span className="text-sm text-slate-500">R$</span>
                              <input
                                type="number"
                                value={modalidade.valor ? modalidade.valor / 100 : ""}
                                onChange={(e) =>
                                  atualizarValorModalidade(
                                    modalidade.id,
                                    Math.round(parseFloat(e.target.value || "0") * 100)
                                  )
                                }
                                placeholder="0.00"
                                step="0.01"
                                min="0"
                                className="w-24 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-slate-900 text-sm placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                              />
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm text-slate-500">Vagas</span>
                              <input
                                type="number"
                                value={modalidade.vagasTotal ?? ""}
                                onChange={(e) =>
                                  atualizarVagasModalidade(
                                    modalidade.id,
                                    e.target.value ? parseInt(e.target.value) : null
                                  )
                                }
                                placeholder="∞"
                                min="1"
                                className="w-20 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-slate-900 text-sm placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Resumo */}
                {modalidades.filter((m) => m.ativo).length > 0 && (
                  <div className="p-4 bg-slate-50 rounded-xl">
                    <p className="text-sm text-slate-500">
                      <span className="text-slate-900 font-medium">
                        {modalidades.filter((m) => m.ativo).length}
                      </span>{" "}
                      modalidade(s) ativa(s):{" "}
                      <span className="text-[#ed7424]">
                        {modalidades
                          .filter((m) => m.ativo)
                          .map((m) => m.nome)
                          .join(", ")}
                      </span>
                    </p>
                  </div>
                )}
              </div>
            )}

            {subEtapaInscricoes === "kits" && (
              <div className="bg-white rounded-2xl p-6 space-y-6">
                <div className="border-b border-slate-200 pb-4">
                  <h3 className="text-md font-medium text-slate-900 flex items-center gap-2">
                    <Package className="w-4 h-4 text-[#ed7424]" />
                    Kits do Evento
                  </h3>
                  <p className="text-sm text-slate-500 mt-1">
                    Configure os kits que serão entregues aos participantes
                  </p>
                </div>

                <GerenciadorKits
                  kits={kits}
                  onChange={setKits}
                  totalVagas={
                    modalidades.some((m) => m.ativo && m.vagasTotal !== null)
                      ? modalidades.filter((m) => m.ativo && m.vagasTotal !== null).reduce((acc, m) => acc + (m.vagasTotal ?? 0), 0)
                      : null
                  }
                />

                {kits.length > 0 && (
                  <div className="p-4 bg-slate-50 rounded-xl">
                    <p className="text-sm text-slate-500">
                      <span className="text-slate-900 font-medium">{kits.length}</span> kit(s) configurado(s)
                      {kits.reduce((acc, kit) => acc + kit.itens.length, 0) > 0 && (
                        <>
                          {" "}com{" "}
                          <span className="text-[#ed7424]">
                            {kits.reduce((acc, kit) => acc + kit.itens.length, 0)} item(ns)
                          </span>
                        </>
                      )}
                    </p>
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-between">
              <button
                type="button"
                onClick={() => setEtapa(1)}
                className="px-6 py-3 bg-slate-200 text-slate-900 font-semibold rounded-xl hover:bg-slate-300 transition-colors"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={() => setEtapa(3)}
                className="px-6 py-3 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-slate-900 font-semibold rounded-xl hover:opacity-90 transition-opacity"
              >
                Próximo
              </button>
            </div>
          </div>
        )}

        {/* Etapa 3: Configurações */}
        {etapa === 3 && (
          <div className="bg-white rounded-2xl p-6 space-y-6">
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <Settings className="w-5 h-5 text-[#ed7424]" />
              Configurações
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-2">
                  Idade Mínima
                </label>
                <input
                  type="number"
                  name="idadeMinima"
                  value={formData.idadeMinima}
                  onChange={handleChange}
                  min="0"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-600 mb-2">
                  Idade Máxima
                </label>
                <input
                  type="number"
                  name="idadeMaxima"
                  value={formData.idadeMaxima}
                  onChange={handleChange}
                  min="0"
                  placeholder="Sem limite"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                />
              </div>
            </div>

            <div className="space-y-3">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  name="destaque"
                  checked={formData.destaque}
                  onChange={handleChange}
                  className="w-5 h-5 rounded border-slate-200 bg-slate-50 text-[#ed7424] focus:ring-[#ed7424]"
                />
                <span className="text-slate-600">Destacar evento na página inicial</span>
              </label>
            </div>

            {/* Imagens do Evento */}
            <div className="space-y-6 p-4 bg-slate-50 rounded-xl">
              <h3 className="text-sm font-medium text-slate-600 flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-[#ed7424]" />
                Imagens do Evento
              </h3>

              {/* Foto do Card */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-slate-500">
                  Foto do Card
                </label>
                <p className="text-xs text-slate-400">
                  Formato: 1080x1080px (quadrado) - Exibida nos cards da página inicial
                </p>
                <div className="flex items-center gap-4">
                  <div className="w-32 h-32 bg-white border-2 border-dashed border-slate-300 rounded-xl flex items-center justify-center overflow-hidden relative">
                    {uploadingImage.card && (
                      <div className="absolute inset-0 bg-white/80 flex items-center justify-center z-10">
                        <Loader2 className="w-6 h-6 animate-spin text-[#ed7424]" />
                      </div>
                    )}
                    {(previewLocal.card || formData.cardImagemUrl) ? (
                      <img src={previewLocal.card || formData.cardImagemUrl} alt="Card" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-slate-400 text-xs text-center px-2">1080x1080px</span>
                    )}
                  </div>
                  <div className="flex flex-col gap-2">
                    <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 bg-[#ed7424] text-white text-sm font-medium rounded-lg hover:bg-[#d96a20] transition-colors">
                      <Upload className="w-4 h-4" />
                      {uploadingImage.card ? "Enviando..." : "Selecionar"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        disabled={uploadingImage.card}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            setPreviewLocal(prev => ({ ...prev, card: URL.createObjectURL(file) }));
                            uploadImagem(file, "card");
                          }
                        }}
                      />
                    </label>
                    {formData.cardImagemUrl && (
                      <span className="text-xs text-green-600 flex items-center gap-1">
                        <Check className="w-3 h-3" /> Imagem salva
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Foto do Kit */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-slate-500">
                  Foto do Kit
                </label>
                <p className="text-xs text-slate-400">
                  Formato: 600x400px - Exibida na seção do kit na inscrição
                </p>
                <div className="flex items-center gap-4">
                  <div className="w-36 h-24 bg-white border-2 border-dashed border-slate-300 rounded-xl flex items-center justify-center overflow-hidden relative">
                    {uploadingImage.kit && (
                      <div className="absolute inset-0 bg-white/80 flex items-center justify-center z-10">
                        <Loader2 className="w-6 h-6 animate-spin text-[#ed7424]" />
                      </div>
                    )}
                    {(previewLocal.kit || formData.kitImagemUrl) ? (
                      <img src={previewLocal.kit || formData.kitImagemUrl} alt="Kit" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-slate-400 text-xs text-center px-2">600x400px</span>
                    )}
                  </div>
                  <div className="flex flex-col gap-2">
                    <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 bg-[#ed7424] text-white text-sm font-medium rounded-lg hover:bg-[#d96a20] transition-colors">
                      <Upload className="w-4 h-4" />
                      {uploadingImage.kit ? "Enviando..." : "Selecionar"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        disabled={uploadingImage.kit}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            setPreviewLocal(prev => ({ ...prev, kit: URL.createObjectURL(file) }));
                            uploadImagem(file, "kit");
                          }
                        }}
                      />
                    </label>
                    {formData.kitImagemUrl && (
                      <span className="text-xs text-green-600 flex items-center gap-1">
                        <Check className="w-3 h-3" /> Imagem salva
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Foto do Banner */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-slate-500">
                  Foto do Banner
                </label>
                <p className="text-xs text-slate-400">
                  Formato: 1200x420px - Exibida na tela de inscrição do evento
                </p>
                <div className="flex items-center gap-4">
                  <div className="w-48 h-16 bg-white border-2 border-dashed border-slate-300 rounded-xl flex items-center justify-center overflow-hidden relative">
                    {uploadingImage.banner && (
                      <div className="absolute inset-0 bg-white/80 flex items-center justify-center z-10">
                        <Loader2 className="w-6 h-6 animate-spin text-[#ed7424]" />
                      </div>
                    )}
                    {(previewLocal.banner || formData.bannerImagemUrl) ? (
                      <img src={previewLocal.banner || formData.bannerImagemUrl} alt="Banner" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-slate-400 text-xs text-center px-2">1200x420px</span>
                    )}
                  </div>
                  <div className="flex flex-col gap-2">
                    <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 bg-[#ed7424] text-white text-sm font-medium rounded-lg hover:bg-[#d96a20] transition-colors">
                      <Upload className="w-4 h-4" />
                      {uploadingImage.banner ? "Enviando..." : "Selecionar"}
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        disabled={uploadingImage.banner}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            setPreviewLocal(prev => ({ ...prev, banner: URL.createObjectURL(file) }));
                            uploadImagem(file, "banner");
                          }
                        }}
                      />
                    </label>
                    {formData.bannerImagemUrl && (
                      <span className="text-xs text-green-600 flex items-center gap-1">
                        <Check className="w-3 h-3" /> Imagem salva
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Vídeo do Percurso */}
              <div className="space-y-2">
                <label className="block text-sm font-medium text-slate-500">
                  Vídeo do Percurso
                </label>
                <p className="text-xs text-slate-400">
                  Formato MP4 · 1920×1080 (16:9) · Exibido na tela de inscrição
                </p>
                <div className="flex items-center gap-4">
                  <div className="w-48 aspect-video bg-white border-2 border-dashed border-slate-300 rounded-xl flex items-center justify-center overflow-hidden relative">
                    {uploadingVideo && (
                      <div className="absolute inset-0 bg-white/80 flex flex-col items-center justify-center z-10 gap-1">
                        <Loader2 className="w-6 h-6 animate-spin text-[#ed7424]" />
                        <span className="text-xs text-slate-500">{videoProgress}%</span>
                      </div>
                    )}
                    {formData.percursoVideoUrl ? (
                      <video src={formData.percursoVideoUrl} className="w-full h-full object-cover" muted />
                    ) : (
                      <span className="text-slate-400 text-xs text-center px-2">1920×1080</span>
                    )}
                  </div>
                  <div className="flex flex-col gap-2">
                    <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 bg-[#ed7424] text-white text-sm font-medium rounded-lg hover:bg-[#d96a20] transition-colors">
                      <Upload className="w-4 h-4" />
                      {uploadingVideo ? `Enviando... ${videoProgress}%` : formData.percursoVideoUrl ? "Substituir vídeo" : "Selecionar vídeo"}
                      <input
                        type="file"
                        accept="video/mp4,video/webm,video/quicktime"
                        className="hidden"
                        disabled={uploadingVideo}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) uploadVideo(file);
                        }}
                      />
                    </label>
                    {formData.percursoVideoUrl && !uploadingVideo && (
                      <span className="text-xs text-green-600 flex items-center gap-1">
                        <Check className="w-3 h-3" /> Vídeo salvo
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-600 mb-2">
                Contato do Evento
              </label>
              <input
                type="text"
                name="contatoEvento"
                value={formData.contatoEvento}
                onChange={handleChange}
                placeholder="(11) 99999-9999"
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-600 mb-2">
                Observações Adicionais
              </label>
              <textarea
                name="observacoes"
                value={formData.observacoes}
                onChange={handleChange}
                rows={3}
                placeholder="Observações adicionais..."
                className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424] resize-none"
              />
            </div>

            <div className="flex justify-between">
              <button
                type="button"
                onClick={() => setEtapa(2)}
                className="px-6 py-3 bg-slate-200 text-slate-900 font-semibold rounded-xl hover:bg-slate-300 transition-colors"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={() => setEtapa(4)}
                className="px-6 py-3 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-slate-900 font-semibold rounded-xl hover:opacity-90 transition-opacity"
              >
                Próximo
              </button>
            </div>
          </div>
        )}

        {/* Etapa 4: Cupons */}
        {etapa === 4 && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl p-6 space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
                  <Ticket className="w-5 h-5 text-[#ed7424]" />
                  Cupons de Desconto
                </h2>
                <button
                  type="button"
                  onClick={() => abrirModalCupom()}
                  className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-slate-900 rounded-xl hover:opacity-90 transition-opacity"
                >
                  <Plus className="w-4 h-4" />
                  Novo Cupom
                </button>
              </div>

              <p className="text-sm text-slate-500">
                Gerencie os cupons de desconto deste evento.
              </p>

              {/* Lista de cupons */}
              {cupons.length === 0 ? (
                <div className="text-center py-12 bg-slate-50 rounded-xl">
                  <Ticket className="w-12 h-12 text-gray-600 mx-auto mb-4" />
                  <p className="text-slate-500">Nenhum cupom cadastrado</p>
                  <p className="text-sm text-slate-400 mt-1">
                    Clique em &quot;Novo Cupom&quot; para adicionar
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {cupons.map((cupom) => (
                    <div
                      key={cupom.id}
                      className={`p-4 rounded-xl border ${
                        cupom.ativo
                          ? "bg-slate-50 border-slate-200"
                          : "bg-slate-50/50 border-slate-200/50"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div
                            className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                              cupom.tipo === "PORCENTAGEM"
                                ? "bg-purple-500/20 text-purple-400"
                                : "bg-green-500/20 text-green-400"
                            }`}
                          >
                            {cupom.tipo === "PORCENTAGEM" ? (
                              <Percent className="w-6 h-6" />
                            ) : (
                              <DollarSign className="w-6 h-6" />
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-semibold text-slate-900">{cupom.codigo}</p>
                              {!cupom.ativo && (
                                <span className="text-xs px-2 py-0.5 bg-gray-500/20 text-slate-500 rounded-full">
                                  Inativo
                                </span>
                              )}
                              {cupom.isNew && (
                                <span className="text-xs px-2 py-0.5 bg-green-500/20 text-green-400 rounded-full">
                                  Novo
                                </span>
                              )}
                            </div>
                            <p className="text-sm text-slate-500">
                              {cupom.tipo === "PORCENTAGEM"
                                ? `${cupom.valor}% de desconto`
                                : `R$ ${(cupom.valor / 100).toFixed(2)} de desconto`}
                            </p>
                            {cupom.descricao && (
                              <p className="text-xs text-slate-400 mt-1">{cupom.descricao}</p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => abrirModalCupom(cupom)}
                            className="p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removerCupom(cupom)}
                            className="p-2 text-slate-500 hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      <div className="mt-3 pt-3 border-t border-slate-200 flex items-center gap-4 text-xs text-slate-400">
                        <span>
                          Válido: {cupom.dataInicio.split("T")[0].split("-").reverse().join("/")} até{" "}
                          {cupom.dataFim.split("T")[0].split("-").reverse().join("/")}
                        </span>
                        {cupom.quantidadeTotal && (
                          <span>
                            Usos: {cupom.quantidadeUsada || 0}/{cupom.quantidadeTotal}
                          </span>
                        )}
                        {cupom.valorMinimo && (
                          <span>Mínimo: R$ {(cupom.valorMinimo / 100).toFixed(2)}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-between">
              <button
                type="button"
                onClick={() => setEtapa(3)}
                className="px-6 py-3 bg-slate-200 text-slate-900 font-semibold rounded-xl hover:bg-slate-300 transition-colors"
              >
                Voltar
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-slate-900 font-semibold rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Salvando...
                  </>
                ) : (
                  <>
                    <Save className="w-5 h-5" />
                    Salvar Evento
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </form>

      {/* Modal de Cupom */}
      {modalCupom.open && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-slate-900">
                {modalCupom.cupom ? "Editar Cupom" : "Novo Cupom"}
              </h3>
              <button
                type="button"
                onClick={fecharModalCupom}
                className="p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              {/* Código */}
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-2">
                  Código do Cupom
                </label>
                <input
                  type="text"
                  name="codigo"
                  value={cupomForm.codigo}
                  onChange={handleCupomFormChange}
                  placeholder="Ex: DESCONTO10"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424] uppercase"
                />
              </div>

              {/* Descrição */}
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-2">
                  Descrição
                </label>
                <input
                  type="text"
                  name="descricao"
                  value={cupomForm.descricao}
                  onChange={handleCupomFormChange}
                  placeholder="Ex: 10% de desconto na inscrição"
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                />
              </div>

              {/* Tipo e Valor */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-2">
                    Tipo
                  </label>
                  <select
                    name="tipo"
                    value={cupomForm.tipo}
                    onChange={handleCupomFormChange}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424]"
                  >
                    <option value="PORCENTAGEM">Porcentagem (%)</option>
                    <option value="VALOR_FIXO">Valor Fixo (R$)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-2">
                    {cupomForm.tipo === "PORCENTAGEM" ? "Porcentagem" : "Valor (R$)"}
                  </label>
                  <input
                    type="number"
                    name="valor"
                    value={cupomForm.tipo === "PORCENTAGEM" ? cupomForm.valor : cupomForm.valor / 100 || ""}
                    onChange={(e) =>
                      setCupomForm((prev) => ({
                        ...prev,
                        valor:
                          cupomForm.tipo === "PORCENTAGEM"
                            ? parseInt(e.target.value) || 0
                            : Math.round(parseFloat(e.target.value) * 100) || 0,
                      }))
                    }
                    placeholder={cupomForm.tipo === "PORCENTAGEM" ? "10" : "50.00"}
                    step={cupomForm.tipo === "PORCENTAGEM" ? "1" : "0.01"}
                    min="0"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>
              </div>

              {/* Datas */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-2">
                    Data Início
                  </label>
                  <input
                    type="date"
                    name="dataInicio"
                    value={cupomForm.dataInicio}
                    onChange={handleCupomFormChange}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-2">
                    Data Fim
                  </label>
                  <input
                    type="date"
                    name="dataFim"
                    value={cupomForm.dataFim}
                    onChange={handleCupomFormChange}
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>
              </div>

              {/* Quantidade e Valor Mínimo */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-2">
                    Limite de Uso
                  </label>
                  <input
                    type="number"
                    name="quantidadeTotal"
                    value={cupomForm.quantidadeTotal || ""}
                    onChange={(e) =>
                      setCupomForm((prev) => ({
                        ...prev,
                        quantidadeTotal: e.target.value ? parseInt(e.target.value) : null,
                      }))
                    }
                    placeholder="Ilimitado"
                    min="1"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-2">
                    Valor Mínimo (R$)
                  </label>
                  <input
                    type="number"
                    name="valorMinimo"
                    value={cupomForm.valorMinimo ? cupomForm.valorMinimo / 100 : ""}
                    onChange={(e) =>
                      setCupomForm((prev) => ({
                        ...prev,
                        valorMinimo: e.target.value ? Math.round(parseFloat(e.target.value) * 100) : null,
                      }))
                    }
                    placeholder="Sem mínimo"
                    step="0.01"
                    min="0"
                    className="w-full px-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>
              </div>

              {/* Ativo */}
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  name="ativo"
                  checked={cupomForm.ativo}
                  onChange={handleCupomFormChange}
                  className="w-5 h-5 rounded border-slate-200 bg-slate-50 text-[#ed7424] focus:ring-[#ed7424]"
                />
                <span className="text-slate-600">Cupom ativo</span>
              </label>
            </div>

            <div className="p-6 border-t border-slate-200 flex justify-end gap-3">
              <button
                type="button"
                onClick={fecharModalCupom}
                className="px-4 py-2 bg-slate-200 text-slate-900 rounded-xl hover:bg-slate-300 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={salvarCupom}
                disabled={!cupomForm.codigo || !cupomForm.dataInicio || !cupomForm.dataFim || cupomForm.valor <= 0}
                className="px-4 py-2 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-slate-900 rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                {modalCupom.cupom ? "Salvar" : "Adicionar"}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
