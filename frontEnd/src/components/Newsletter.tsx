"use client";

import { useState } from "react";
import { Mail, ArrowRight, CheckCircle } from "lucide-react";

export default function Newsletter() {
  const [email, setEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;

    setLoading(true);
    // Simulate API call
    setTimeout(() => {
      setLoading(false);
      setSubscribed(true);
    }, 1000);
  };

  return (
    <section id="contact" className="relative py-24 bg-white overflow-hidden border-t border-slate-100">
      
      {/* Background de Onda Claro */}
      <div 
        className="absolute inset-0 z-0 pointer-events-none opacity-[0.35] mix-blend-multiply"
        style={{
          backgroundImage: "url('/bg-white.png')",
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundRepeat: "no-repeat"
        }}
      />

      <div className="relative z-10 w-full max-w-[1400px] mx-auto px-4 md:px-6">
        <div className="text-center max-w-3xl mx-auto">
          
          <h2 className="text-4xl md:text-5xl font-black text-[#041235] tracking-tight mb-4">
            Não Perca a <span className="text-[#274BB5]">Largada</span>
          </h2>
          
          <div className="flex justify-center mb-6">
            <div className="h-1 w-12 bg-[#274BB5] rounded-full" />
          </div>
          
          <p className="text-lg md:text-xl text-slate-500 mb-10 font-medium">
            Inscreva-se e receba os melhores eventos e cupons para você!
          </p>

          {subscribed ? (
            <div className="flex items-center justify-center gap-3 p-6 bg-emerald-50 border border-emerald-200 rounded-2xl max-w-xl mx-auto shadow-sm">
              <CheckCircle className="w-8 h-8 text-emerald-500 shrink-0" />
              <span className="text-emerald-800 font-semibold text-lg">
                Inscrição confirmada! Fique de olho no seu e-mail.
              </span>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="relative max-w-xl mx-auto flex items-center bg-white border-2 border-[#041235]/10 rounded-2xl p-1.5 shadow-lg shadow-blue-900/5 focus-within:border-[#274BB5]/50 focus-within:ring-4 focus-within:ring-[#274BB5]/10 transition-all duration-300 group">
              <Mail className="absolute left-6 w-6 h-6 text-slate-400 pointer-events-none transition-colors group-focus-within:text-[#274BB5]" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Seu melhor e-mail"
                required
                className="w-full h-[60px] pl-16 pr-4 bg-transparent text-slate-800 text-lg placeholder:text-slate-400 outline-none"
              />
              <button
                type="submit"
                disabled={loading}
                className="shrink-0 h-[60px] px-8 bg-[#041235] rounded-xl text-white font-bold text-base flex items-center gap-2 shadow-md hover:bg-[#0a1f4d] hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:transform-none"
              >
                {loading ? (
                  <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <span>Inscrever</span>
                    <ArrowRight className="w-5 h-5 transition-transform duration-300 group-hover:translate-x-1" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
