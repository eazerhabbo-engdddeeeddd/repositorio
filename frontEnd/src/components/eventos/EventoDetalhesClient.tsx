"use client";

import { useEffect } from "react";
import { EventHero } from "@/components/eventos/EventHero";
import { EventContent } from "@/components/eventos/EventContent";
import { EventSidebar } from "@/components/eventos/EventSidebar";

// Tipos espelhados do page.tsx (Server Component)
interface TamanhoItem { id: string; nome: string; ordem: number; }
interface ItemKit { id: string; nome: string; descricao: string | null; temTamanhos: boolean; tamanhos: TamanhoItem[]; }
interface KitGrupo { id: string; nome: string; itens: ItemKit[]; }
interface Categoria {
  id: string; nome: string; descricao: string | null; distancia: string;
  genero: string; vagasTotal: number | null; vagasOcupadas: number;
  idadeMinima: number | null; idadeMaxima: number | null;
}
export interface EventoDetalhes {
  id: string; titulo: string; slug: string; descricao: string; regulamento: string;
  dataEvento: string; horarioLargada: string | null; localNome: string; endereco: string;
  cidade: string; estado: string; cardImagemUrl: string | null; bannerImagemUrl: string | null;
  kitImagemUrl: string | null; percursoVideoUrl: string | null; status: string;
  destaque: boolean; limiteInscricoes: number | null; permitePcd: boolean; permiteIdoso: boolean;
  idadeMinima: number; possuiKit: boolean; descricaoKit: string | null;
  tamanhosDisponiveis: string[]; localRetirada: string | null; dataRetiradaInicio: string | null;
  dataRetiradaFim: string | null; horarioRetirada: string | null; informacoesEntregaKit: string | null;
  mapaPercurso: string | null; coordenadas: string | null; observacoes: string | null;
  contatoEvento: string | null; categorias: Categoria[];
}

interface EventoDetalhesClientProps {
  evento: EventoDetalhes;
  kits: KitGrupo[];
}

export function EventoDetalhesClient({ evento, kits }: EventoDetalhesClientProps) {
  // Salva dados no sessionStorage para reutilização na página de inscrição
  useEffect(() => {
    try {
      sessionStorage.setItem(`cp_evento_${evento.slug}`, JSON.stringify({
        data: { evento },
        expiresAt: Date.now() + 5 * 60 * 1000, // 5 minutos
      }));
    } catch { }
  }, [evento.slug]);

  const opts = { timeZone: "UTC" } as const;
  const date = new Date(evento.dataEvento);

  const dateInfo = {
    dia: date.toLocaleDateString("pt-BR", { ...opts, day: "2-digit" }),
    mes: date.toLocaleDateString("pt-BR", { ...opts, month: "short" }).toUpperCase().replace(".", ""),
    mesLongo: date.toLocaleDateString("pt-BR", { ...opts, month: "long" }),
    ano: parseInt(date.toLocaleDateString("pt-BR", { ...opts, year: "numeric" })),
    diaSemana: date.toLocaleDateString("pt-BR", { ...opts, weekday: "long" }),
    completa: date.toLocaleDateString("pt-BR", { ...opts, day: "2-digit", month: "long", year: "numeric" }),
  };

  const statusMap: Record<string, { label: string; color: string; canRegister: boolean }> = {
    PRE_VENDA: { label: "Pré-Venda", color: "bg-purple-500", canRegister: true },
    INSCRICOES_ABERTAS: { label: "Inscrições Abertas", color: "bg-emerald-500", canRegister: true },
    ULTIMAS_UNIDADES: { label: "Últimas Vagas", color: "bg-orange-500", canRegister: true },
  };
  const statusEvento = statusMap[evento.status] || { label: evento.status, color: "bg-gray-500", canRegister: false };

  const total = evento.categorias.reduce((acc, cat) => acc + (cat.vagasTotal || 0), 0);
  const ocupadas = evento.categorias.reduce((acc, cat) => acc + cat.vagasOcupadas, 0);
  const vagas = { total, ocupadas };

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
              kits={kits}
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
