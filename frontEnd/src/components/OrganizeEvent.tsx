"use client";

import Link from "next/link";
import { ArrowRight, Check } from "lucide-react";

const features = [
  "Plataforma com a menor taxa do mercado",
  "Dashboard de acompanhamento em tempo real",
  "Gestão de lotes, categorias e cupons",
  "Pagamentos seguros via PIX e Cartão",
  "Página do evento personalizável",
  "Suporte dedicado para organizadores",
];

export default function OrganizeEvent() {
  return (
    <section id="organizers" className="relative section-padding overflow-hidden">
      {/* Background Video */}
      <div className="absolute inset-0 z-0">
        <video
          autoPlay
          loop
          muted
          playsInline
          className="w-full h-full object-cover"
          poster="https://images.unsplash.com/photo-1517649763962-0c623066013b?q=80&w=2070&auto=format&fit=crop"
        >
          <source src="https://videos.pexels.com/video-files/853879/853879-hd_1920_1080_25fps.mp4" type="video/mp4" />
        </video>
        <div className="absolute inset-0 bg-navy-dark/90" />
      </div>

      <div className="relative z-10 container-custom text-center">
        <h2 className="text-5xl font-black text-off-white mb-4">
          Organize seu Evento <span className="text-gradient">Conosco</span>
        </h2>
        <p className="text-xl text-slate-light max-w-3xl mx-auto mb-12">
          Junte-se aos melhores organizadores de eventos e ofereça uma experiência inesquecível para seus atletas.
        </p>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-x-8 gap-y-6 max-w-4xl mx-auto mb-12 text-left">
          {features.map((feature, index) => (
            <div key={index} className="flex items-center gap-3">
              <Check className="w-6 h-6 text-emerald-400 flex-shrink-0" />
              <span className="text-lg text-slate-light">{feature}</span>
            </div>
          ))}
        </div>

        <Link
          href="/cadastro-organizador"
          className="group relative h-16 inline-flex items-center justify-center gap-3 px-10 overflow-hidden rounded-md bg-orange text-off-white font-semibold text-lg shadow-lg shadow-orange/20 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-orange/30"
        >
          <span>Quero ser um Organizador</span>
          <ArrowRight className="w-6 h-6 transition-transform duration-300 group-hover:translate-x-1" />
        </Link>
      </div>
    </section>
  );
}
