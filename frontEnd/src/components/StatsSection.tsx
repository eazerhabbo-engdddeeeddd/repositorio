"use client";

import { useEffect, useRef, useState } from "react";

const stats = [
  {
    value: 100,
    suffix: "%",
    label: "Qualidade Consistente",
    sublabel: "O mesmo padrão em cada corrida",
  },
  {
    value: 1200,
    suffix: "+",
    label: "Eventos realizados",
  },
  {
    value: 100,
    suffix: "%",
    label: "Entrega Profissional",
    sublabel: "Do planejamento à linha de chegada",
  },
  {
    value: 100,
    suffix: "%",
    label: "Garantia de segurança",
  },
];

function CountUp({ end, decimals = 0 }: { end: number; decimals?: number }) {
  const [count, setCount] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
        }
      },
      { threshold: 0.5 }
    );

    if (ref.current) {
      observer.observe(ref.current);
    }

    return () => {
      if (ref.current) {
        observer.unobserve(ref.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!inView) return;

    const duration = 2000;
    const startTime = performance.now();
    let rafId: number;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3); // ease-out cubic
      setCount(eased * end);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setCount(end);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [inView, end]);

  return (
    <span ref={ref}>
      {count.toLocaleString('pt-BR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}
    </span>
  );
}

export default function StatsSection() {
  return (
    <section className="py-24 bg-slate-900 border-t border-slate-800">
      <div className="w-full max-w-[1400px] mx-auto px-4 md:px-6">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-12">

          {/* Headline Sóbrio */}
          <div className="max-w-xl">
            <h2 className="text-3xl md:text-5xl font-black text-white tracking-tight mb-4 leading-tight">
              Conta Passos: produção de corrida com <span className="text-[#ed7424]">padrão alto</span>
            </h2>
            <p className="text-slate-400 text-lg">
              Da estrutura à experiência do atleta, cuidamos de cada etapa para transformar eventos em grandes momentos.
            </p>
          </div>

          {/* Grid de Números Tipográficos */}
          <div className="grid grid-cols-2 gap-x-12 gap-y-10">
            {stats.map((stat, index) => (
              <div key={index} className="flex flex-col">
                <div className="flex items-baseline text-4xl md:text-5xl font-black text-white tracking-tighter mb-1">
                  <CountUp end={stat.value} />
                  <span className="text-2xl text-[#ed7424] ml-1">{stat.suffix}</span>
                </div>
                <div className="text-sm font-semibold text-slate-400 uppercase tracking-widest">
                  {stat.label}
                </div>
                {"sublabel" in stat && stat.sublabel && (
                  <div className="text-xs text-slate-500 mt-1">{stat.sublabel}</div>
                )}
              </div>
            ))}
          </div>

        </div>
      </div>
    </section>
  );
}
