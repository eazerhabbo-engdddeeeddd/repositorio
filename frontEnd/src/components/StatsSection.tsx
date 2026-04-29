"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { Award, CalendarDays, ClipboardCheck, ShieldCheck } from "lucide-react";
import type { LucideIcon } from "lucide-react";

interface Stat {
  value: number;
  suffix: string;
  label: string;
  sublabel?: string;
  icon: LucideIcon;
}

const stats: Stat[] = [
  {
    value: 100,
    suffix: "%",
    label: "Qualidade Consistente",
    sublabel: "O mesmo padrão em cada corrida",
    icon: Award,
  },
  {
    value: 1200,
    suffix: "+",
    label: "Eventos realizados",
    icon: CalendarDays,
  },
  {
    value: 100,
    suffix: "%",
    label: "Entrega Profissional",
    sublabel: "Do planejamento à linha de chegada",
    icon: ClipboardCheck,
  },
  {
    value: 100,
    suffix: "%",
    label: "Garantia de segurança",
    icon: ShieldCheck,
  },
];

// Escreve direto no DOM via ref — zero re-renders React durante a animação
function CountUp({ end }: { end: number }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    let rafId: number;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();

        const duration = 2000;
        const startTime = performance.now();

        const tick = (now: number) => {
          const elapsed = now - startTime;
          const progress = Math.min(elapsed / duration, 1);
          const eased = 1 - Math.pow(1 - progress, 3);
          node.textContent = Math.round(eased * end).toLocaleString("pt-BR");
          if (progress < 1) {
            rafId = requestAnimationFrame(tick);
          }
        };

        rafId = requestAnimationFrame(tick);
      },
      { threshold: 0.5 }
    );

    observer.observe(node);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(rafId);
    };
  }, [end]);

  return <span ref={ref}>{end.toLocaleString("pt-BR")}</span>;
}

export default function StatsSection() {
  return (
    <section className="relative py-24 bg-[#041235] overflow-hidden">

      {/* bg-blue.png via Next/Image — entrega AVIF/WebP automático, sem bypass do pipeline */}
      <Image
        src="/bg-blue.png"
        alt=""
        fill
        sizes="100vw"
        className="object-cover object-right-top pointer-events-none select-none"
        style={{ opacity: 0.85 }}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-[1400px] mx-auto px-4 md:px-6">
        <div className="flex flex-col lg:flex-row items-start justify-between gap-16 lg:gap-8">

          {/* Headline */}
          <div className="max-w-xl">
            <h2 className="text-4xl md:text-5xl lg:text-[54px] font-black text-white tracking-tight mb-8 leading-[1.1]">
              Conta Passos: <br className="hidden md:block" />
              produção de corrida <br className="hidden md:block" />
              com <span className="text-[#274BB5]">padrão alto</span>
            </h2>

            <div className="h-1 w-16 bg-[#274BB5] rounded-full mb-8" />

            <p className="text-blue-100/70 text-lg md:text-xl font-medium leading-relaxed">
              Da estrutura à experiência do atleta, cuidamos de cada etapa para
              transformar eventos em grandes momentos.
            </p>
          </div>

          {/* Grid de Números com Ícones */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-12 gap-y-14 lg:pl-12 lg:pt-4">
            {stats.map((stat, index) => (
              <div key={index} className="flex gap-6 items-start">

                <div className="flex items-center justify-center w-14 h-14 rounded-full bg-[#041235] border-2 border-[#274BB5]/30 text-[#274BB5] shrink-0">
                  <stat.icon className="w-6 h-6" strokeWidth={1.5} />
                </div>

                <div className="flex flex-col mt-[-4px]">
                  <div className="flex items-baseline text-4xl md:text-5xl font-black text-white tracking-tighter mb-2">
                    <CountUp end={stat.value} />
                    <span className="text-3xl text-[#274BB5] ml-1">{stat.suffix}</span>
                  </div>
                  <div className="text-[11px] md:text-xs font-black text-[#274BB5] uppercase tracking-widest mb-1.5">
                    {stat.label}
                  </div>
                  {stat.sublabel && (
                    <div className="text-xs md:text-sm text-blue-100/50 font-medium">
                      {stat.sublabel}
                    </div>
                  )}
                </div>

              </div>
            ))}
          </div>

        </div>
      </div>
    </section>
  );
}
