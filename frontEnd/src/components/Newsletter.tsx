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
    <section id="contact" className="section-padding bg-navy-medium">
      <div className="container-custom">
        <div className="relative text-center max-w-3xl mx-auto">
            <h2 className="text-5xl font-black text-off-white mb-4">
              Não Perca a Largada
            </h2>
            <p className="text-xl text-slate-light mb-8">
              Inscreva-se e receba os melhores eventos, cupons e dicas de treino.
            </p>

            {subscribed ? (
              <div className="flex items-center justify-center gap-3 p-6 bg-emerald-500/10 border border-emerald-500/20 rounded-lg">
                <CheckCircle className="w-8 h-8 text-emerald-400" />
                <span className="text-off-white font-semibold">
                  Inscrição confirmada! Fique de olho no seu e-mail.
                </span>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="relative max-w-xl mx-auto">
                <Mail className="absolute left-6 top-1/2 -translate-y-1/2 w-6 h-6 text-slate-dark pointer-events-none" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Seu melhor e-mail"
                  required
                  className="w-full h-20 pl-16 pr-48 bg-navy-dark/50 border-2 border-navy-light rounded-2xl text-off-white text-lg placeholder:text-slate-dark focus:outline-none focus:border-orange focus:bg-navy-dark transition-all"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="absolute top-2 right-2 bottom-2 w-44 group flex items-center justify-center gap-2 bg-orange rounded-xl text-off-white font-semibold text-lg shadow-lg shadow-orange/20 transition-all duration-300 hover:shadow-xl hover:shadow-orange/30 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <div className="w-6 h-6 border-2 border-off-white border-t-transparent rounded-full animate-spin" />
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
