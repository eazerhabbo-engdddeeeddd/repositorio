"use client";

import Link from "next/link";
import { useState } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { ChevronDown } from "lucide-react";

const faqs = [
  {
    categoria: "Inscrições",
    perguntas: [
      {
        q: "Como faço para me inscrever em um evento?",
        a: "Acesse a página do evento desejado, clique em 'Inscrever-se', preencha seus dados pessoais e escolha a categoria. Após a confirmação do pagamento, sua inscrição estará garantida.",
      },
      {
        q: "Posso me inscrever sem ter uma conta?",
        a: "Sim. Você pode se inscrever como convidado usando apenas seu email. Após a confirmação, você receberá um link de acesso para acompanhar sua inscrição.",
      },
      {
        q: "Posso me inscrever em mais de uma categoria?",
        a: "Cada evento define suas próprias regras. Em geral, é permitida apenas uma inscrição por CPF por evento. Verifique as regras específicas na página do evento.",
      },
      {
        q: "Como sei que minha inscrição foi confirmada?",
        a: "Após a confirmação do pagamento, você receberá um email com o comprovante de inscrição e seu número de peito. Também pode acompanhar pelo painel do atleta.",
      },
    ],
  },
  {
    categoria: "Pagamentos",
    perguntas: [
      {
        q: "Quais formas de pagamento são aceitas?",
        a: "Aceitamos PIX (aprovação imediata) e cartão de crédito (parcelamento conforme disponibilidade do evento).",
      },
      {
        q: "O pagamento via PIX é confirmado na hora?",
        a: "Sim. Pagamentos via PIX são processados e confirmados em instantes, assim que identificamos o pagamento no sistema.",
      },
      {
        q: "Meu pagamento ficou pendente. O que faço?",
        a: "Pagamentos via cartão podem levar alguns minutos para serem processados. Se após 15 minutos ainda estiver pendente, entre em contato com nosso suporte.",
      },
      {
        q: "Meus dados de cartão ficam salvos?",
        a: "Não. A ContaPassos não armazena dados de cartão de crédito. O processamento é realizado de forma segura pelo Mercado Pago.",
      },
    ],
  },
  {
    categoria: "Kit e Número de Peito",
    perguntas: [
      {
        q: "Onde retiro meu kit?",
        a: "O local, data e horário de retirada do kit são informados na página de cada evento. Você também recebe essas informações por email após a confirmação da inscrição.",
      },
      {
        q: "Preciso apresentar algum documento para retirar o kit?",
        a: "Sim. Leve um documento com foto e, se possível, o comprovante de inscrição. Em alguns eventos, o código de barras do comprovante é necessário.",
      },
      {
        q: "Outra pessoa pode retirar meu kit?",
        a: "Isso depende das regras de cada evento. Verifique na página do evento ou entre em contato com o organizador.",
      },
    ],
  },
  {
    categoria: "Cancelamento e Reembolso",
    perguntas: [
      {
        q: "Posso cancelar minha inscrição?",
        a: "As políticas de cancelamento variam por evento. Consulte as regras específicas na página do evento ou entre em contato com nosso suporte.",
      },
      {
        q: "Em quanto tempo recebo o reembolso?",
        a: "O prazo de reembolso depende da forma de pagamento e da política do evento. Pagamentos via PIX costumam ser reembolsados em até 5 dias úteis; cartão de crédito pode levar de 1 a 2 faturas.",
      },
      {
        q: "O evento foi cancelado. Serei reembolsado?",
        a: "Sim. Em caso de cancelamento do evento pelo organizador, o reembolso integral é realizado automaticamente.",
      },
    ],
  },
  {
    categoria: "Conta e Acesso",
    perguntas: [
      {
        q: "Esqueci minha senha. Como recupero?",
        a: "Na página de login, clique em 'Esqueci minha senha' e informe seu email. Enviaremos um link para redefinir sua senha.",
      },
      {
        q: "Como atualizo meus dados cadastrais?",
        a: "Acesse o painel do atleta, vá em 'Meu Perfil' e atualize as informações desejadas.",
      },
      {
        q: "Como entro na minha conta se não tenho senha?",
        a: "Se você se inscreveu como convidado, use o link mágico enviado ao seu email. Na tela de login, clique em 'Entrar com link por email'.",
      },
    ],
  },
];

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false);

  return (
    <div className="border-b border-slate-100 last:border-0">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between py-4 text-left gap-4 group"
      >
        <span className="text-sm font-semibold text-slate-800 group-hover:text-[#ed7424] transition-colors">
          {q}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>
      {open && (
        <p className="text-sm text-slate-600 leading-relaxed pb-4">{a}</p>
      )}
    </div>
  );
}

export default function FaqPage() {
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
            <h1 className="text-3xl font-bold text-slate-900">Perguntas Frequentes</h1>
            <p className="text-slate-500 mt-2">Encontre respostas rápidas para as dúvidas mais comuns.</p>
          </div>

          <div className="space-y-4">
            {faqs.map((cat) => (
              <div key={cat.categoria} className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50">
                  <h2 className="text-sm font-bold text-slate-800 uppercase tracking-wide">{cat.categoria}</h2>
                </div>
                <div className="px-6">
                  {cat.perguntas.map((item) => (
                    <FaqItem key={item.q} q={item.q} a={item.a} />
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 bg-[#ed7424]/5 border border-[#ed7424]/20 rounded-2xl p-6 text-center">
            <p className="text-slate-700 text-sm font-medium">Não encontrou o que procurava?</p>
            <p className="text-slate-500 text-sm mt-1">Nossa equipe está pronta para ajudar.</p>
            <a
              href="https://wa.me/556182007257?text=Ol%C3%A1%2C%20tenho%20d%C3%BAvidas%20em%20rela%C3%A7%C3%A3o%20aos%20eventos%2C%20poderia%20me%20ajudar%3F"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block mt-4 px-5 py-2 bg-[#ed7424] hover:bg-[#de5a1a] text-white text-sm font-semibold rounded-xl transition-colors"
            >
              Falar com o Suporte
            </a>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
