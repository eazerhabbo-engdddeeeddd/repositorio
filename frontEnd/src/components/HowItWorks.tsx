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
    description: "Busque eventos pelo nome ou data para iniciar a inscrição.",
    color: "text-[#ed7424]",
    bg: "bg-orange-50",
  },
  {
    icon: CreditCard,
    title: "Garanta sua Vaga",
    description: "Inscreva-se em menos de 1 minuto. Pagamento via PIX, ou cartão.",
    color: "text-blue-600",
    bg: "bg-blue-50",
  },
  {
    icon: Mail,
    title: "Confirmação e Kit",
    description: "Sua inscrição vai diretamente para o seu email e para sua conta do atleta. No dia da entrega de kits, apresente seus dados e retire.",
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
    <>
      {/* Separador de Seções (Estilo Header) para camuflar o corte de fundos */}
      <div className="w-full py-4 bg-gradient-to-r from-[#0C307A] via-[#041235] to-[#0C307A] shadow-[0_10px_30px_rgba(4,18,53,0.3)] relative z-30 border-y border-[#274BB5]/20">
        <div className="h-14 md:h-16 w-full" />
      </div>

      <section id="how-it-works" className="relative py-24 bg-white overflow-hidden">
        
        {/* Background de Onda */}
      <div 
        className="absolute inset-0 z-0 pointer-events-none opacity-40 mix-blend-multiply"
        style={{
          backgroundImage: "url('/bg-white.png')",
          backgroundPosition: "center",
          backgroundSize: "cover",
          backgroundRepeat: "no-repeat",
        }}
        aria-hidden="true"
      />

      {/* Logo Gigante CP usando mask-image para pintar de azul */}
      <div className="absolute left-[-2%] md:left-[2%] top-0 md:-top-10 w-[400px] md:w-[650px] h-[650px] z-0 pointer-events-none -rotate-6 hidden md:block">
        <div 
          className="w-full h-full bg-[#041235] opacity-[0.05]"
          style={{
            WebkitMaskImage: "url('/logoading.png')",
            WebkitMaskSize: "contain",
            WebkitMaskRepeat: "no-repeat",
            maskImage: "url('/logoading.png')",
            maskSize: "contain",
            maskRepeat: "no-repeat",
          }}
        />
      </div>

      <div className="relative z-10 w-full max-w-[1400px] mx-auto px-4 md:px-6">

        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-20">
          <div className="flex flex-col items-center justify-center mb-5">
            <span className="text-sm font-black text-[#274BB5] tracking-widest uppercase">
              Simples e Seguro
            </span>
            <div className="h-[3px] w-12 bg-[#274BB5] rounded-full mt-3" />
          </div>
          
          <h2 className="text-4xl md:text-5xl lg:text-6xl font-black text-[#041235] mb-6 tracking-tight leading-tight">
            Seu foco é correr, <br className="hidden md:block" /> nós <span className="text-[#274BB5]">facilitamos</span> o resto.
          </h2>
          <p className="text-lg text-slate-500 font-medium max-w-2xl mx-auto">
            Da escolha do evento até a linha de chegada, nossa plataforma foi desenhada para atletas não perderem tempo burocrático.
          </p>
        </div>

        {/* Steps Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-24 relative">
          {steps.map((step, index) => (
            <div key={index} className="relative group">
              {/* Line connector desktop */}
              {index < steps.length - 1 && (
                <div className="hidden lg:block absolute top-10 left-[60%] w-[80%] h-px border-t-2 border-dashed border-blue-200/60" />
              )}

              <div className="relative z-10 font-sans flex flex-col items-center text-center lg:items-start lg:text-left">
                {/* Ícone */}
                <div className={`w-20 h-20 mb-6 rounded-3xl flex items-center justify-center ${step.bg} ${step.color} shadow-sm border border-white group-hover:scale-110 transition-transform duration-300`}>
                  <step.icon className="w-10 h-10" strokeWidth={1.5} />
                </div>

                {/* Conteúdo */}
                <h3 className="text-xl font-bold text-[#041235] mb-3 flex items-center justify-center lg:justify-start gap-3">
                  <span className="flex items-center justify-center w-7 h-7 rounded-full bg-blue-50 text-[#274BB5] text-sm font-black shadow-sm ring-1 ring-blue-100/50">
                    {index + 1}
                  </span>
                  {step.title}
                </h3>
                <p className="text-slate-500 text-sm leading-relaxed max-w-xs mx-auto lg:mx-0">
                  {step.description}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Trust Banner / Prova Social */}
        <div className="relative bg-[#041235] rounded-[32px] p-8 md:p-12 overflow-hidden shadow-2xl shadow-blue-900/20 border border-[#274BB5]/10">
          
          {/* Imagem de Fundo (Escalada a partir do canto inferior direito para empurrar os "+" da esquerda para fora do banner) */}
          <div className="absolute inset-0 z-0 pointer-events-none opacity-80 scale-[1.3] origin-bottom-right"
               style={{
                 backgroundImage: "url('/bg-blue.png')",
                 backgroundSize: "cover",
                 backgroundPosition: "bottom center",
                 backgroundRepeat: "no-repeat"
               }}
          />

          <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12">
            {trustBadges.map((badge, i) => (
              <div key={i} className="flex flex-col md:flex-row gap-5 items-center md:items-start text-center md:text-left group">
                <div className="flex items-center justify-center w-16 h-16 rounded-2xl bg-white text-[#274BB5] shrink-0 shadow-lg group-hover:scale-105 transition-transform duration-300">
                  <badge.icon className="w-8 h-8" strokeWidth={2} />
                </div>
                <div className="flex flex-col justify-center h-full">
                  <h4 className="text-lg font-bold text-white mb-1.5">{badge.title}</h4>
                  <p className="text-sm text-blue-100/70 leading-relaxed font-medium">{badge.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>
    </section>
    </>
  );
}
