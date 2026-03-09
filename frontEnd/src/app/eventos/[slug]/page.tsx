"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Ticket, ArrowLeft } from "lucide-react";
import Loading from "@/app/loading";
import { EventHero } from "@/components/eventos/EventHero";
import { EventContent } from "@/components/eventos/EventContent";
import { EventSidebar } from "@/components/eventos/EventSidebar";
import { API_BASE } from "@/lib/api";

interface TamanhoItem {
  id: string;
  nome: string;
  ordem: number;
}

interface ItemKit {
  id: string;
  nome: string;
  descricao: string | null;
  temTamanhos: boolean;
  tamanhos: TamanhoItem[];
}

interface KitGrupo {
  id: string;
  nome: string;
  itens: ItemKit[];
}

interface Categoria {
  id: string;
  nome: string;
  descricao: string | null;
  distancia: string;
  genero: string;
  vagasTotal: number | null;
  vagasOcupadas: number;
  idadeMinima: number | null;
  idadeMaxima: number | null;
}

interface Evento {
  id: string;
  titulo: string;
  slug: string;
  descricao: string;
  regulamento: string;
  dataEvento: string;
  horarioLargada: string | null;
  localNome: string;
  endereco: string;
  cidade: string;
  estado: string;
  cardImagemUrl: string | null;
  bannerImagemUrl: string | null;
  kitImagemUrl: string | null;
  percursoVideoUrl: string | null;
  status: string;
  destaque: boolean;
  limiteInscricoes: number | null;
  permitePcd: boolean;
  permiteIdoso: boolean;
  idadeMinima: number;
  possuiKit: boolean;
  descricaoKit: string | null;
  tamanhosDisponiveis: string[];
  localRetirada: string | null;
  dataRetiradaInicio: string | null;
  dataRetiradaFim: string | null;
  horarioRetirada: string | null;
  informacoesEntregaKit: string | null;
  mapaPercurso: string | null;
  coordenadas: string | null;
  observacoes: string | null;
  contatoEvento: string | null;
  categorias: Categoria[];
}

export default function EventoDetalhesPage() {
  const params = useParams();
  const router = useRouter();
  const [evento, setEvento] = useState<Evento | null>(null);
  const [loading, setLoading] = useState(true);
  const [kitsData, setKitsData] = useState<KitGrupo[]>([]);

  useEffect(() => {
    if (params.slug) {
      fetchEvento();
    }
  }, [params.slug]);

  async function fetchEvento() {
    try {
      const response = await fetch(`${API_BASE}/eventos/${params.slug}`);

      if (response.ok) {
        const data = await response.json();
        setEvento(data.evento);

        // Busca os itens do kit separadamente
        if (data.evento?.id) {
          fetch(`${API_BASE}/kits/evento/${data.evento.id}`)
            .then(r => r.ok ? r.json() : { kits: [] })
            .then(d => setKitsData(d.kits ?? []))
            .catch(() => { });
        }
      } else if (response.status === 404) {
        router.push("/");
      }
    } catch (error) {
      console.error("Erro ao buscar evento:", error);
    } finally {
      setLoading(false);
    }
  }

  function formatDate(dateString: string) {
    const opts = { timeZone: "UTC" } as const;
    const date = new Date(dateString);
    return {
      dia: date.toLocaleDateString("pt-BR", { ...opts, day: "2-digit" }),
      mes: date.toLocaleDateString("pt-BR", { ...opts, month: "short" }).toUpperCase().replace(".", ""),
      mesLongo: date.toLocaleDateString("pt-BR", { ...opts, month: "long" }),
      ano: parseInt(date.toLocaleDateString("pt-BR", { ...opts, year: "numeric" })),
      diaSemana: date.toLocaleDateString("pt-BR", { ...opts, weekday: "long" }),
      completa: date.toLocaleDateString("pt-BR", { ...opts, day: "2-digit", month: "long", year: "numeric" }),
    };
  }

function getStatusEvento() {
    if (!evento) return null;

    const statusMap: Record<string, { label: string; color: string; canRegister: boolean }> = {
      // Inscrições Abertas
      PRE_VENDA: { label: "Pré-Venda", color: "bg-purple-500", canRegister: true },
      INSCRICOES_ABERTAS: { label: "Inscrições Abertas", color: "bg-emerald-500", canRegister: true },
      ULTIMAS_UNIDADES: { label: "Últimas Vagas", color: "bg-orange-500", canRegister: true },
      // Inscrições Fechadas
      EM_BREVE: { label: "Em Breve", color: "bg-blue-500", canRegister: false },
      INSCRICOES_ESGOTADAS: { label: "Esgotado", color: "bg-red-500", canRegister: false },
      INSCRICOES_CANCELADAS: { label: "Cancelado", color: "bg-slate-500", canRegister: false },
    };

    return statusMap[evento.status] || { label: evento.status, color: "bg-gray-500", canRegister: false };
  }

  function getTotalVagas() {
    if (!evento) return { total: 0, ocupadas: 0 };
    const total = evento.categorias.reduce((acc, cat) => acc + (cat.vagasTotal || 0), 0);
    const ocupadas = evento.categorias.reduce((acc, cat) => acc + cat.vagasOcupadas, 0);
    return { total, ocupadas };
  }

  if (loading) return <Loading />;

  if (!evento) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50">
        <Ticket className="w-16 h-16 text-slate-300 mb-4" />
        <h1 className="text-2xl font-bold text-slate-900 mb-2">Evento não encontrado</h1>
        <p className="text-slate-500 mb-6">O evento que você procura não existe ou foi removido.</p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold rounded-xl"
        >
          <ArrowLeft className="w-5 h-5" />
          Voltar para Home
        </Link>
      </div>
    );
  }

  const dateInfo = formatDate(evento.dataEvento);
  const statusEvento = getStatusEvento();
  const vagas = getTotalVagas();

  return (
    <div className="min-h-screen bg-slate-50 pb-20">

      {/* 1. HERO SECTION */}
      <EventHero
        titulo={evento.titulo}
        slug={evento.slug}
        eventoId={evento.id}
        bannerImagemUrl={evento.bannerImagemUrl}
        dataEvento={dateInfo}
        horarioLargada={evento.horarioLargada}
        cidade={evento.cidade}
        estado={evento.estado}
        localNome={evento.localNome}
      />

      <div className="container-custom mx-auto px-4 py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">

          {/* 2. MAIN CONTENT (LEFT) */}
          <div className="lg:col-span-8 space-y-8 order-2 lg:order-1">
            <EventContent
              descricao={evento.descricao}
              regulamento={evento.regulamento}
              localNome={evento.localNome}
              endereco={evento.endereco}
              cidade={evento.cidade}
              estado={evento.estado}
              coordenadas={evento.coordenadas ?? null}
              percursoVideoUrl={evento.percursoVideoUrl}
              kitImagemUrl={evento.kitImagemUrl}
              descricaoKit={evento.descricaoKit}
              tamanhosDisponiveis={evento.tamanhosDisponiveis}
              categorias={evento.categorias}
              observacoes={evento.observacoes}
              contatoEvento={evento.contatoEvento}
              kits={kitsData}
              localRetirada={evento.localRetirada}
              dataRetiradaInicio={evento.dataRetiradaInicio}
              dataRetiradaFim={evento.dataRetiradaFim}
              horarioRetirada={evento.horarioRetirada}
              informacoesEntregaKit={evento.informacoesEntregaKit}
            />
          </div>

          {/* 3. SIDEBAR (RIGHT) */}
          <div className="lg:col-span-4 order-1 lg:order-2">
            <EventSidebar
              eventoSlug={evento.slug}
              tituloEvento={evento.titulo}
              statusEvento={statusEvento}
              vagas={vagas}
              possuiKit={evento.possuiKit}
            />
          </div>

        </div>
      </div>

    </div>
  );
}
