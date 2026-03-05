"use client";

import { Search, CreditCard, Mail, Trophy, ShieldCheck, Clock, HeadphonesIcon } from "lucide-react";
import type { LucideIcon } from "lucide-react";

interface Step {
  icon: LucideIcon;
  title: string;
  description: string;
  color: string;
  bg: string;
}

const steps: Step[] = [
  {
    icon: Search,
    title: "Encontre seu Desafio",
    description: "Busque eventos pelo tipo, data ou distância ideal para seu condicionamento. Temos o maior catálogo esportivo local.",
    color: "text-[#ed7424]",
    bg: "bg-orange-50",
  },
  {
    icon: CreditCard,
    title: "Garanta sua Vaga",
    description: "Inscreva-se em menos de 1 minuto. Pagamento via PIX com baixa automática, ou cartão em até 3x.",
    color: "text-blue-600",
    bg: "bg-blue-50",
  },
  {
    icon: Mail,
    title: "Confirmação e Kit",
    description: "Seu comprovante e QR code vão direto pro email. No dia da entrega de kits, apresente pelo celular e retire.",
    color: "text-emerald-600",
    bg: "bg-emerald-50",
  },
  {
    icon: Trophy,
    title: "Hora de Correr!",
    description: "Chegue no evento, alinhe na largada e cruze a linha de chegada. Todo o processo garantido para o seu foco ser só a corrida.",
    color: "text-purple-600",
    bg: "bg-purple-50",
  },
];

const trustBadges = [
  { icon: ShieldCheck, title: "Transações Seguras", text: "Pagamento criptografado ponta-a-ponta" },
  { icon: Clock, title: "Aprovação Imediata", text: "Inscrição confirmada via PIX automático" },
  { icon: HeadphonesIcon, title: "Suporte Dedicado", text: "Equipe disponível para auxiliar atletas" },
];

export default function HowItWorks() {
  return (
    <section id="how-it-works" className="py-24 bg-white border-t border-slate-100">
      <div className="w-full max-w-[1400px] mx-auto px-4 md:px-6">

        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="text-sm font-bold text-[#ed7424] tracking-wider uppercase mb-3 block">
            Simples e Seguro
          </span>
          <h2 className="text-4xl md:text-5xl font-black text-slate-900 mb-6 tracking-tight">
            Seu foco é correr, <br /> nós <span className="text-[#ed7424]">facilitamos o resto.</span>
          </h2>
          <p className="text-lg text-slate-500">
            Da escolha do evento até a linha de chegada, nossa plataforma foi desenhada para atletas não perderem tempo burocrático.
          </p>
        </div>

        {/* Steps Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-24">
          {steps.map((step, index) => (
            <div key={index} className="relative group">
              {/* Line connector desktop */}
              {index < steps.length - 1 && (
                <div className="hidden lg:block absolute top-10 left-[60%] w-[80%] h-px border-t-2 border-dashed border-slate-200" />
              )}

              <div className="relative z-10 font-sans">
                {/* Ícone */}
                <div className={`w-20 h-20 mb-6 rounded-2xl flex items-center justify-center ${step.bg} ${step.color} shadow-sm border border-white group-hover:scale-110 transition-transform duration-300`}>
                  <step.icon className="w-10 h-10" strokeWidth={1.5} />
                </div>

                {/* Conteúdo */}
                <h3 className="text-xl font-bold text-slate-900 mb-3 flex items-center gap-2">
                  <span className="flex items-center justify-center w-6 h-6 rounded-full bg-slate-100 text-slate-400 text-xs font-black">
                    {index + 1}
                  </span>
                  {step.title}
                </h3>
                <p className="text-slate-500 text-sm leading-relaxed max-w-xs">
                  {step.description}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Trust Banner / Prova Social */}
        <div className="bg-slate-50 rounded-3xl p-8 md:p-12 border border-slate-200">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12">
            {trustBadges.map((badge, i) => (
              <div key={i} className="flex gap-4 items-start">
                <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-white border border-slate-200 shrink-0 text-slate-700 shadow-sm">
                  <badge.icon className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 mb-1">{badge.title}</h4>
                  <p className="text-sm text-slate-500 leading-relaxed">{badge.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>
    </section>
  );
}
