import { Suspense } from "react";
import Header from "@/components/Header";
import Hero, { type EventoDestaque } from "@/components/Hero";
import EventList, { type Evento } from "@/components/EventList";
import HowItWorks from "@/components/HowItWorks";
import StatsSection from "@/components/StatsSection";
import Newsletter from "@/components/Newsletter";
import Footer from "@/components/Footer";

// Busca events server-side — 1 request no servidor, zero no cliente.
// next: { revalidate: 60 } = Incremental Static Regeneration (ISR): revalida a cada 60s.
async function getEventos(): Promise<Evento[]> {
  try {
    const backendUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';
    const res = await fetch(`${backendUrl}/eventos`, {
      next: { revalidate: 60 }, // ISR: cacheia 60s no servidor
    });
    if (!res.ok) return [];
    const data = await res.json();
    return data.eventos ?? [];
  } catch {
    return [];
  }
}

export default async function Home() {
  const eventos = await getEventos();

  const destaques: EventoDestaque[] = eventos
    .filter((e: Evento): e is Evento & { bannerImagemUrl: string } =>
      !!e.destaque && typeof e.bannerImagemUrl === "string" && e.bannerImagemUrl.length > 0
    )
    .map((e) => ({
      id: e.id,
      titulo: e.titulo,
      slug: e.slug,
      bannerImagemUrl: e.bannerImagemUrl,
      cardImagemUrl: e.cardImagemUrl,
      dataEvento: e.dataEvento,
      cidade: e.cidade,
      estado: e.estado,
    }));

  return (
    <div className="bg-slate-50 min-h-screen text-slate-900 font-sans">
      <Header />
      <main>
        <Hero destaques={destaques} />
        <Suspense>
          {/* Eventos pré-carregados no servidor — zero fetch no cliente */}
          <EventList initialEventos={eventos} />
        </Suspense>
        <HowItWorks />
        <StatsSection />
        <Newsletter />
      </main>
      <Footer />
    </div>
  );
}