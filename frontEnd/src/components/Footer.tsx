import Link from "next/link";
import { Instagram, Facebook } from "lucide-react";

const footerLinks = {
  plataforma: [
    { href: "#events", label: "Eventos" },
    { href: "#how-it-works", label: "Como Funciona" },
    { href: "#organizers", label: "Para Organizadores" },
  ],
  suporte: [
    { href: "/faq", label: "FAQ" },
    { href: "/contato", label: "Contato" },
    { href: "/termos", label: "Termos de Uso" },
  ],
  legal: [
    { href: "/privacidade", label: "Privacidade" },
    { href: "/cookies", label: "Cookies" },
  ],
};

const socialLinks = [
  { name: "Instagram", href: "https://www.instagram.com/contapassos", icon: Instagram },
  { name: "Facebook", href: "https://www.facebook.com/contapassos", icon: Facebook },
];

export default function Footer() {
  const currentYear = 2012; // Keep as requested, or maybe use new Date().getFullYear() later.

  return (
    <footer className="bg-white border-t border-slate-200">
      <div className="w-full max-w-[1400px] mx-auto px-4 md:px-6 py-16">

        {/* Grid: coluna esquerda (social + texto) + colunas de links à direita */}
        <div className="flex flex-wrap justify-center md:justify-between gap-16 mb-16">

          {/* Coluna esquerda: Social + Descrição */}
          <div className="flex flex-col items-center md:items-start text-center md:text-left gap-5 min-w-[250px]">
            <div className="flex items-center gap-3">
              {socialLinks.map((social) => (
                <a
                  key={social.name}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-10 h-10 flex items-center justify-center rounded-lg bg-slate-100 text-slate-500 hover:bg-[#274BB5] hover:text-white transition-colors"
                >
                  <social.icon className="w-5 h-5" />
                  <span className="sr-only">{social.name}</span>
                </a>
              ))}
            </div>
            <p className="text-slate-500 max-w-[220px] leading-relaxed text-sm font-medium">
              A plataforma definitiva para atletas em Brasília. Encontre,
              inscreva-se e supere seus limites.
            </p>
          </div>

          {/* Plataforma */}
          <div className="text-center md:text-left">
            <h4 className="font-bold text-lg text-[#041235] mb-5">Plataforma</h4>
            <ul className="space-y-4">
              {footerLinks.plataforma.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm font-medium text-slate-500 hover:text-[#274BB5] transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Suporte */}
          <div className="text-center md:text-left">
            <h4 className="font-bold text-lg text-[#041235] mb-5">Suporte</h4>
            <ul className="space-y-4">
              {footerLinks.suporte.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm font-medium text-slate-500 hover:text-[#274BB5] transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal */}
          <div className="text-center md:text-left">
            <h4 className="font-bold text-lg text-[#041235] mb-5">Legal</h4>
            <ul className="space-y-4">
              {footerLinks.legal.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-sm font-medium text-slate-500 hover:text-[#274BB5] transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
              <li>
                <a
                  href="https://wa.me/556182007257?text=Ol%C3%A1%2C%20tenho%20d%C3%BAvidas%20em%20rela%C3%A7%C3%A3o%20aos%20eventos%2C%20poderia%20me%20ajudar%3F"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-bold text-[#274BB5] hover:text-[#041235] transition-colors"
                >
                  Fale com o Suporte
                </a>
              </li>
            </ul>
          </div>

        </div>

        <div className="pt-8 pb-12 border-t border-slate-200 text-center">
          <p className="text-sm font-medium text-slate-400">
            &copy; {currentYear} ContaPassos. Todos os direitos reservados.
          </p>
        </div>
      </div>

      {/* Barra Final (Estilo Header) para fechar o site com simetria */}
      <div className="w-full py-3 bg-gradient-to-r from-[#0C307A] via-[#041235] to-[#0C307A] border-t border-[#274BB5]/30 shadow-[0_-10px_30px_rgba(4,18,53,0.1)]">
        <div className="h-8 md:h-12 w-full" />
      </div>
    </footer>
  );
}
