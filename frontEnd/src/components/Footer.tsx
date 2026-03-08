import Link from "next/link";
import { Instagram, Facebook, Youtube } from "lucide-react";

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
  { name: "Youtube", href: "#", icon: Youtube },
];

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-navy-medium border-t border-navy-light/50">
      <div className="container-custom py-16">

        {/* Grid: coluna esquerda (social + texto) + colunas de links à direita */}
        <div className="flex flex-wrap justify-center gap-16 mb-16">

          {/* Coluna esquerda: Social + Descrição centralizados */}
          <div className="flex flex-col items-center text-center gap-4 min-w-[200px]">
            <div className="flex items-center gap-3">
              {socialLinks.map((social) => (
                <a
                  key={social.name}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-10 h-10 flex items-center justify-center rounded-lg bg-navy-light/50 text-slate-light hover:bg-orange hover:text-off-white transition-colors"
                >
                  <social.icon className="w-5 h-5" />
                  <span className="sr-only">{social.name}</span>
                </a>
              ))}
            </div>
            <p className="text-slate-light max-w-[200px] leading-relaxed text-sm">
              A plataforma definitiva para atletas em Brasília. Encontre,
              inscreva-se e supere seus limites.
            </p>
          </div>

          {/* Plataforma */}
          <div>
            <h4 className="font-bold text-lg text-slate-900 mb-4">Plataforma</h4>
            <ul className="space-y-3">
              {footerLinks.plataforma.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-slate-light hover:text-orange transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Suporte */}
          <div>
            <h4 className="font-bold text-lg text-slate-900 mb-4">Suporte</h4>
            <ul className="space-y-3">
              {footerLinks.suporte.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-slate-light hover:text-orange transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Legal */}
          <div>
            <h4 className="font-bold text-lg text-slate-900 mb-4">Legal</h4>
            <ul className="space-y-3">
              {footerLinks.legal.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-slate-light hover:text-orange transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
              <li>
                <a
                  href="https://wa.me/5561982007257?text=Ol%C3%A1%2C%20tenho%20d%C3%BAvidas%20em%20rela%C3%A7%C3%A3o%20aos%20eventos%2C%20poderia%20me%20ajudar%3F"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#ed7424] hover:text-[#de5a1a] transition-colors"
                >
                  Fale com o Suporte
                </a>
              </li>
            </ul>
          </div>

        </div>

        <div className="pt-8 border-t border-navy-light/50 text-center">
          <p className="text-base text-slate-dark">
            &copy; {currentYear} ContaPassos. Todos os direitos reservados.
          </p>
        </div>
      </div>
    </footer>
  );
}
