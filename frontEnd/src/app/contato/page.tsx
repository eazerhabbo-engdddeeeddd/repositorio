import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Mail, Instagram, Facebook, Youtube, MessageCircle } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Contato — Conta Passos",
  description: "Entre em contato com a equipe da Conta Passos.",
};

export default function ContatoPage() {
  return (
    <div className="bg-slate-50 min-h-screen text-slate-900 font-sans">
      <Header />
      <main className="pt-28 pb-16 px-4">
        <div className="max-w-2xl mx-auto">
          <Link href="/" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-[#ed7424] transition-colors mb-8">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
            Página inicial
          </Link>
          <div className="mb-10 text-center">
            <h1 className="text-3xl font-bold text-slate-900">Fale Conosco</h1>
            <p className="text-slate-500 mt-2">Tem alguma dúvida ou precisa de ajuda? Estamos aqui.</p>
          </div>

          <div className="space-y-4">
            {/* Email */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-orange-50 flex items-center justify-center shrink-0">
                <Mail className="w-5 h-5 text-[#ed7424]" />
              </div>
              <div>
                <p className="font-semibold text-slate-900">Email de Suporte</p>
                <p className="text-slate-500 text-sm mt-0.5">Para dúvidas sobre inscrições, pagamentos e eventos</p>
                <a
                  href="mailto:contapassos@gmail.com"
                  className="text-[#ed7424] font-semibold text-sm hover:underline mt-1 inline-block"
                >
                  contapassos@gmail.com
                </a>
              </div>
            </div>

            {/* WhatsApp */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl bg-green-50 flex items-center justify-center shrink-0">
                <MessageCircle className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <p className="font-semibold text-slate-900">WhatsApp</p>
                <p className="text-slate-500 text-sm mt-0.5">Atendimento de segunda a sexta, das 9h às 18h</p>
                <a
                  href="https://wa.me/556182007257"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-green-600 font-semibold text-sm hover:underline mt-1 inline-block"
                >
                  (61) 8200-7257
                </a>
              </div>
            </div>

            {/* Redes Sociais */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
              <p className="font-semibold text-slate-900 mb-4">Redes Sociais</p>
              <div className="flex gap-3">
                <a
                  href="https://www.instagram.com/contapassos"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:border-[#ed7424] hover:text-[#ed7424] transition-colors text-sm font-medium"
                >
                  <Instagram className="w-4 h-4" />
                  Instagram
                </a>
                <a
                  href="https://www.facebook.com/contapassos"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:border-[#ed7424] hover:text-[#ed7424] transition-colors text-sm font-medium"
                >
                  <Facebook className="w-4 h-4" />
                  Facebook
                </a>
              </div>
            </div>

            {/* FAQ CTA */}
            <div className="bg-[#ed7424]/5 border border-[#ed7424]/20 rounded-2xl p-6 text-center">
              <p className="text-slate-700 text-sm">
                Talvez sua dúvida já esteja respondida no nosso FAQ.
              </p>
              <a
                href="/faq"
                className="inline-block mt-3 px-5 py-2 bg-[#ed7424] hover:bg-[#de5a1a] text-white text-sm font-semibold rounded-xl transition-colors"
              >
                Ver Perguntas Frequentes
              </a>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
