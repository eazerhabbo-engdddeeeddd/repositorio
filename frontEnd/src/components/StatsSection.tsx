"use client";

import { Users, Calendar, MapPin, Star } from "lucide-react";
import { useEffect, useRef, useState } from "react";

const stats = [
  {
    icon: Users,
    value: 500,
    suffix: "K+",
    label: "Atletas na Plataforma",
    color: "blue",
  },
  {
    icon: Calendar,
    value: 1.2,
    suffix: "K+",
    label: "Eventos Realizados",
    color: "green",
    decimals: 1,
  },
  {
    icon: MapPin,
    value: 200,
    suffix: "+",
    label: "Cidades Cobertas",
    color: "yellow",
  },
  {
    icon: Star,
    value: 4.9,
    suffix: "/5",
    label: "Avaliação Média",
    color: "red",
    decimals: 1,
  },
];

const colorClasses = {
    blue: {
      glow: "hover:bg-accent-blue/10",
      icon: "text-accent-blue",
    },
    green: {
      glow: "hover:bg-emerald-400/10",
      icon: "text-emerald-400",
    },
    yellow: {
      glow: "hover:bg-amber-400/10",
      icon: "text-amber-400",
    },
    red: {
      glow: "hover:bg-rose-400/10",
      icon: "text-rose-400",
    },
  };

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
      const progress = (frame / totalFrames) ** 2; // Ease-out
      const currentCount = progress * end;
      setCount(currentCount);

      if (frame === totalFrames) {
        clearInterval(counter);
      }
    }, frameRate);

    return () => clearInterval(counter);
  }, [inView, end]);

  return (
    <span ref={ref}>
      {count.toFixed(decimals)}
    </span>
  );
}

export default function StatsSection() {
  return (
    <section className="section-padding bg-navy-dark">
      <div className="container-custom">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-5xl font-black text-off-white mb-4">
            Nossa Comunidade em <span className="text-gradient">Números</span>
          </h2>
          <p className="text-xl text-slate-light">
            Conectando milhares de atletas a eventos incríveis.
          </p>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {stats.map((stat, index) => (
            <div
              key={index}
              className={`relative text-center p-8 bg-navy-medium/60 backdrop-blur-sm rounded-2xl border border-navy-light/50 transition-all duration-300 ${colorClasses[stat.color as keyof typeof colorClasses].glow}`}
            >
              <div className="mb-4">
                <stat.icon className={`w-14 h-14 inline-block ${colorClasses[stat.color as keyof typeof colorClasses].icon}`} strokeWidth={1.5} />
              </div>
              <h3 className="text-6xl font-extrabold text-off-white">
                <CountUp end={stat.value} decimals={stat.decimals} />
                <span className="text-4xl text-orange">{stat.suffix}</span>
              </h3>
              <p className="text-slate-light mt-2 text-lg">{stat.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
