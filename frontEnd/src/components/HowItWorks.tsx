"use client";

import { Search, CreditCard, Mail, Trophy } from "lucide-react";
import type { LucideIcon } from "lucide-react";

interface Step {
  icon: LucideIcon;
  title: string;
  description: string;
  color: string;
}

const steps: Step[] = [
  {
    icon: Search,
    title: "Encontre seu Evento",
    description: "Navegue e filtre para achar a corrida perfeita para você.",
    color: "blue",
  },
  {
    icon: CreditCard,
    title: "Inscrição Rápida",
    description: "Processo seguro e otimizado para você não perder tempo.",
    color: "green",
  },
  {
    icon: Mail,
    title: "Confirmação Imediata",
    description: "Receba todos os detalhes e QR code no seu e-mail na hora.",
    color: "yellow",
  },
  {
    icon: Trophy,
    title: "Dia da Corrida",
    description: "Retire seu kit, alinhe para a largada e divirta-se.",
    color: "red",
  },
];

const colorClasses = {
  blue: {
    glow: "group-hover:bg-accent-blue/20",
    icon: "text-accent-blue",
  },
  green: {
    glow: "group-hover:bg-emerald-400/20",
    icon: "text-emerald-400",
  },
  yellow: {
    glow: "group-hover:bg-amber-400/20",
    icon: "text-amber-400",
  },
  red: {
    glow: "group-hover:bg-rose-400/20",
    icon: "text-rose-400",
  },
};

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="section-padding bg-navy-dark">
      <div className="container-custom">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-20">
          <h2 className="text-5xl font-black text-off-white mb-4">
            Como Funciona?
          </h2>
          <p className="text-xl text-slate-light">
            Em 4 passos simples, você vai da busca pela corrida ideal à emoção da linha de chegada.
          </p>
        </div>

        {/* Steps Grid */}
        <div className="relative grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Connecting Line - needs careful placement */}
          <div className="hidden lg:block absolute top-1/2 left-0 w-full h-px bg-navy-light mt-[-64px]" />
          
          {steps.map((step, index) => (
            <div key={index} className="group relative text-center">
              {/* Step Number */}
              <div className="absolute -top-4 left-1/2 -translate-x-1/2 w-8 h-8 flex items-center justify-center bg-orange text-off-white font-bold rounded-full z-10">
                {index + 1}
              </div>

              {/* Icon */}
              <div className={`relative w-32 h-32 mx-auto mb-6 flex items-center justify-center bg-navy-medium rounded-2xl border border-navy-light transition-all duration-300 ${colorClasses[step.color as keyof typeof colorClasses].glow}`}>
                <step.icon className={`w-16 h-16 transition-colors duration-300 ${colorClasses[step.color as keyof typeof colorClasses].icon}`} />
              </div>
              
              {/* Content */}
              <h3 className="text-2xl font-bold text-off-white mb-2">{step.title}</h3>
              <p className="text-slate-light">{step.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
