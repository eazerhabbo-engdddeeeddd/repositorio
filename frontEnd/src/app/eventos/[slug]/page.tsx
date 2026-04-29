import { notFound } from "next/navigation";
import { EventoDetalhesClient } from "@/components/eventos/EventoDetalhesClient";
import type { EventoDetalhes } from "@/components/eventos/EventoDetalhesClient";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
interface KitGrupo { id: string; nome: string; itens: any[]; }

// Busca evento, depois kits (sequencial — kits dependem do eventoId).
// revalidate: 60 = ISR: CDN/Vercel cacheia por 60s e serve stale enquanto revalida.
async function fetchEventoComKits(slug: string): Promise<{
  evento: EventoDetalhes;
  kits: KitGrupo[];
} | null> {
  const backendUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/api";

  const eventoRes = await fetch(`${backendUrl}/eventos/${slug}`, {
    next: { revalidate: 60 },
  });

  if (!eventoRes.ok) {
    if (eventoRes.status === 404) return null;
    throw new Error(`Failed to fetch evento: ${eventoRes.status}`);
  }

  const eventoData = await eventoRes.json();
  const evento: EventoDetalhes = eventoData.evento;

  let kits: KitGrupo[] = [];
  if (evento?.id) {
    const kitsRes = await fetch(`${backendUrl}/kits/evento/${evento.id}`, {
      next: { revalidate: 60 },
    });
    if (kitsRes.ok) {
      const kitsData = await kitsRes.json();
      kits = kitsData.kits ?? [];
    }
  }

  return { evento, kits };
}

export default async function EventoDetalhesPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const result = await fetchEventoComKits(slug);

  if (!result) {
    notFound();
  }

  const { evento, kits } = result;

  return <EventoDetalhesClient evento={evento} kits={kits} />;
}
