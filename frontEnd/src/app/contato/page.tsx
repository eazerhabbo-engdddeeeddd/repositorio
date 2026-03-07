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
      <main className="py-16 px-4">
        <div className="max-w-2xl mx-auto">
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
                  href="mailto:suporte@contapassos.com.br"
                  className="text-[#ed7424] font-semibold text-sm hover:underline mt-1 inline-block"
                >
                  suporte@contapassos.com.br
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
                  href="https://wa.me/55[NUMERO]"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-green-600 font-semibold text-sm hover:underline mt-1 inline-block"
                >
                  (61) [PREENCHER]
                </a>
              </div>
            </div>

            {/* Redes Sociais */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
              <p className="font-semibold text-slate-900 mb-4">Redes Sociais</p>
              <div className="flex gap-3">
                <a
                  href="#"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:border-[#ed7424] hover:text-[#ed7424] transition-colors text-sm font-medium"
                >
                  <Instagram className="w-4 h-4" />
                  Instagram
                </a>
                <a
                  href="#"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:border-[#ed7424] hover:text-[#ed7424] transition-colors text-sm font-medium"
                >
                  <Facebook className="w-4 h-4" />
                  Facebook
                </a>
                <a
                  href="#"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:border-[#ed7424] hover:text-[#ed7424] transition-colors text-sm font-medium"
                >
                  <Youtube className="w-4 h-4" />
                  YouTube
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
