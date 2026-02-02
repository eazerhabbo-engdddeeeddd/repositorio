"use client";

import Link from "next/link";
import { ArrowRight, ChevronRight } from "lucide-react";

export default function Hero() {
  return (
   <section className="relative h-screen min-h-[700px] flex items-center justify-center text-center overflow-hidden mb-16"> 
      {/* Background Video */}
      <div className="absolute inset-0 z-0">
        <video
          autoPlay
          loop
          muted
          playsInline
          className="w-full h-full object-cover"
          poster="https://images.unsplash.com/photo-1571008887538-b36bb32f4571?q=80&w=2070&auto=format&fit=crop"
        >
          {/* Video by Tima Miroshnichenko: https://www.pexels.com/video/a-man-running-on-a-treadmill-7579422/ */}
          <source src="https://videos.pexels.com/video-files/7579422/7579422-hd_1920_1080_25fps.mp4" type="video/mp4" />
        </video>
        <div className="absolute inset-0 bg-navy-dark/80" />
      </div>

      {/* Content */}
      <div className="relative z-10 container-custom flex flex-col items-center">
        {/* Badge */}
        <Link
          href="#events"
          className="group inline-flex items-center gap-2 mb-6 bg-navy-light/50 backdrop-blur-sm px-4 py-2 rounded-full border border-orange-600 animate-enter"
          style={{ "--delay": "100ms" } as React.CSSProperties}
        >
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-orange"></span>
          </span>
          <span className="text-sm font-medium text-orange-600 group-hover:text-orange transition-colors">
            Novos eventos de corrida em Brasília
          </span>
          <ChevronRight className="w-4 h-4 text-slate-dark group-hover:text-orange transition-colors" />
        </Link>

        {/* Headline */}
        <h1
          className="text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-black leading-tight tracking-tighter mb-6 animate-enter"
          style={{ "--delay": "200ms" } as React.CSSProperties}
        >
          <span className="block">Sua Próxima</span>
          <span className="text-gradient">Linha de Chegada</span>
        </h1>

        {/* Subtitle */}
        <p
          className="text-lg md:text-xl text-white leading-relaxed max-w-3xl mx-auto mb-10 animate-enter"
          style={{ "--delay": "300ms" } as React.CSSProperties}
        >
          A plataforma definitiva para atletas em Brasília. Encontre,
          inscreva-se e supere seus limites nos melhores eventos de corrida de rua.
        </p>

        {/* CTA Buttons */}
        <div
          className="flex flex-col sm:flex-row gap-4 animate-enter"
          style={{ "--delay": "400ms" } as React.CSSProperties}
        >
          <Link
            href="#events"
            className="group relative h-14 inline-flex items-center justify-center gap-2.5 px-8 overflow-hidden rounded-md bg-orange text-white font-semibold text-base shadow-lg shadow-orange/20 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-orange/30"
          >
            <span>Explorar Eventos</span>
            <ArrowRight className="w-5 h-5 transition-transform duration-300 group-hover:translate-x-1" />
          </Link>
        </div>
      </div>

      {/* Scroll Down Hint */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 z-10">
        <div className="w-6 h-10 border-2 border-white rounded-full flex justify-center p-1">
          <div className="w-1 h-2 bg-white rounded-full animate-bounce" />
        </div>
      </div>
    </section>
  );
}
