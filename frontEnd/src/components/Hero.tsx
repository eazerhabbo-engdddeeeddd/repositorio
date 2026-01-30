"use client";

import Link from "next/link";

export default function Hero() {
  return (
    <section className="relative min-h-[85vh] flex items-center justify-center overflow-hidden bg-slate-950 pt-24 pb-32">
      {/* Background Image */}
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{
          backgroundImage: `url('https://images.unsplash.com/photo-1552674605-db6ffd4facb5?ixlib=rb-4.0.3&auto=format&fit=crop&w=2070&q=80')`,
        }}
      />

      {/* Gradient Overlays */}
      <div className="absolute inset-0 bg-gradient-to-r from-slate-950/95 via-slate-900/85 to-slate-950/75" />
      <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-slate-950/50" />

      {/* Animated gradient orbs */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-[#ed7424]/20 rounded-full blur-[128px] animate-pulse" />
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-[#ed7424]/10 rounded-full blur-[128px] animate-pulse" style={{ animationDelay: '1s' }} />

      {/* Content */}
      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center flex flex-col items-center">
        {/* Badge */}
        <div className="inline-flex items-center gap-2 mb-8 bg-slate-800/50 backdrop-blur-sm px-4 py-2 rounded-full border border-slate-700/50">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
          </span>
          <span className="text-sm font-medium text-slate-300">
            Inscrições abertas para novos eventos
          </span>
        </div>

        {/* Title */}
        <h1
          className="text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-black leading-[0.95] tracking-tighter mb-6 uppercase"
          style={{
            fontFamily: "var(--font-montserrat), 'Montserrat', sans-serif",
            fontWeight: 900
          }}
        >
          <span className="text-white">SUA </span>
          <span className="text-[#ed7424]">JORNADA</span>
          <br />
          <span className="text-[#ed7424]">COMEÇA </span>
          <span className="text-white">AQUI</span>
        </h1>

        {/* Subtitle */}
        <p className="text-lg sm:text-xl text-slate-300 leading-relaxed mb-10 max-w-3xl mx-auto">
          A plataforma oficial da Conta Passos para inscrições em corridas de rua pelo Brasil.
          <br />
          <span className="text-slate-400">Encontre seu próximo desafio e supere seus limites.</span>
        </p>

        {/* CTA Buttons */}
        <div className="flex flex-col sm:flex-row gap-4 mb-16">
          <Link
            href="#eventos"
            className="group h-14 inline-flex items-center justify-center gap-2 px-10 bg-gradient-to-r from-[#ed7424] to-[#d66620] text-white font-bold text-base rounded-lg shadow-[0_20px_40px_-12px_rgba(237,116,36,0.6)] hover:shadow-[0_25px_50px_-12px_rgba(237,116,36,0.7)] transition-all duration-300 hover:-translate-y-1 hover:scale-105"
          >
            <span>Explorar Eventos</span>
            <svg className="w-5 h-5 transition-transform duration-300 group-hover:translate-x-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
            </svg>
          </Link>
          <Link
            href="/cadastro"
            className="h-14 inline-flex items-center justify-center gap-2 px-10 bg-white text-slate-900 font-bold text-base rounded-lg shadow-lg hover:bg-slate-100 transition-all duration-300 hover:-translate-y-1 hover:scale-105"
          >
            <span>Criar Conta Gratuita</span>
          </Link>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-8 w-full max-w-3xl">
          {[
            { value: "+500.000", label: "Atletas inscritos" },
            { value: "1", label: "Eventos ativos" },
            { value: "+1.000", label: "Corridas produzidas" },
          ].map((stat, index) => (
            <div key={index} className="text-center">
              <div className="text-4xl sm:text-5xl font-extrabold text-white mb-2" style={{ fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', sans-serif" }}>
                {stat.value}
              </div>
              <div className="text-sm text-slate-400 font-medium uppercase tracking-wide">
                {stat.label}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom gradient fade */}
      <div className="absolute bottom-0 left-0 right-0 h-40 bg-gradient-to-t from-slate-50 to-transparent" />
    </section>
  );
}
