"use client";

import { useEffect, useRef, useState } from "react";

const stats = [
  {
    value: 500,
    suffix: "k",
    label: "Atletas ativos",
  },
  {
    value: 1200,
    suffix: "+",
    label: "Eventos realizados",
  },
  {
    value: 4.9,
    suffix: "/5",
    label: "Avaliação da plataforma",
    decimals: 1,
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
    const frameRate = 1000 / 60;
    const totalFrames = Math.round(duration / frameRate);
    let frame = 0;

    const counter = setInterval(() => {
      frame++;
      const progress = 1 - Math.pow(1 - frame / totalFrames, 3); // ease-out cubic
      const currentCount = progress * end;
      setCount(currentCount);

      if (frame === totalFrames) {
        setCount(end);
        clearInterval(counter);
      }
    }, frameRate);

    return () => clearInterval(counter);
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
              A força motriz de centenas de corridas pelo <span className="text-[#ed7424]">Brasil</span>
            </h2>
            <p className="text-slate-400 text-lg">
              Tecnologia de ponta em pagamentos, infraestrutura robusta e zero fricção para focar no que realmente importa: a próxima linha de chegada.
            </p>
          </div>

          {/* Grid de Números Tipográficos */}
          <div className="grid grid-cols-2 gap-x-12 gap-y-10">
            {stats.map((stat, index) => (
              <div key={index} className="flex flex-col">
                <div className="flex items-baseline text-4xl md:text-5xl font-black text-white tracking-tighter mb-1">
                  <CountUp end={stat.value} decimals={stat.decimals} />
                  <span className="text-2xl text-[#ed7424] ml-1">{stat.suffix}</span>
                </div>
                <div className="text-sm font-semibold text-slate-500 uppercase tracking-widest">
                  {stat.label}
                </div>
              </div>
            ))}
          </div>

        </div>
      </div>
    </section>
  );
}
