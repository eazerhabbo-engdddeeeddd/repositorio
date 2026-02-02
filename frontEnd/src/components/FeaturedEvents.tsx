"use client";

import EventCard, { Evento } from "./EventCard";

const featuredEvents: Evento[] = [
  {
    id: "1",
    titulo: "Corrida Noturna de Brasília",
    slug: "corrida-noturna-de-brasilia",
    dataEvento: "2024-08-15T20:00:00.000Z",
    cidade: "Brasília",
    estado: "DF",
    imagemCapa: "https://plus.unsplash.com/premium_photo-1679938885972-180ed418f466?q=80&w=1170&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    status: "INSCRICOES_ABERTAS",
    categorias: [
      { id: "1", nome: "5km", distancia: "5km" },
      { id: "2", nome: "10km", distancia: "10km" },
      { id: "3", nome: "21km", distancia: "21km" },
    ],
    lotes: [{ id: "1", valor: 9500, status: "ATIVO" }],
  },
  {
    id: "2",
    titulo: "Desafio do Lago",
    slug: "desafio-do-lago",
    dataEvento: "2024-09-22T08:00:00.000Z",
    cidade: "Brasília",
    estado: "DF",
    imagemCapa: "https://images.unsplash.com/photo-1718248028293-934f04a578db?q=80&w=986&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    status: "INSCRICOES_ABERTAS",
    categorias: [
        { id: "4", nome: "10km", distancia: "10km" },
        { id: "5", nome: "21km", distancia: "21km" },
    ],
    lotes: [{ id: "2", valor: 8000, status: "ATIVO" }],
  },
  {
    id: "3",
    titulo: "Corrida das Cores",
    slug: "corrida-das-cores",
    dataEvento: "2024-10-05T16:00:00.000Z",
    cidade: "Taguatinga",
    estado: "DF",
    imagemCapa: "https://images.unsplash.com/photo-1452626038306-9aae5e071dd3?q=80&w=1174&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D",
    status: "EM_BREVE",
    categorias: [{ id: "6", nome: "5km", distancia: "5km" }],
    lotes: [],
  },
];

export default function FeaturedEvents() {
  return (
    <section className="section-padding">
      <div className="container-custom">
        <div className="text-center mb-12">
          <h2 className="text-4xl lg:text-5xl font-extrabold text-off-white mb-4">
            Corridas em Destaque
          </h2>
          <p className="text-lg text-slate-light max-w-2xl mx-auto">
            Confira os eventos mais aguardados e prepare-se para seu próximo desafio.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {featuredEvents.map((event) => (
            <EventCard key={event.id} evento={event} />
          ))}
        </div>
      </div>
    </section>
  );
}