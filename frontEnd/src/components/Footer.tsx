import Image from "next/image";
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
  ]
};

const socialLinks = [
  { name: "Instagram", href: "#", icon: Instagram },
  { name: "Facebook", href: "#", icon: Facebook },
  { name: "Youtube", href: "#", icon: Youtube },
];

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-navy-medium border-t border-navy-light/50">
      <div className="container-custom py-16">
        <div className="grid md:grid-cols-12 gap-8">
          
          <div className="md:col-span-4 lg:col-span-5">
            <Link href="/" className="inline-block mb-6">
              <Image
                src="/CP_Horizontal.png"
                alt="Conta Passos"
                width={200}
                height={50}
                className="h-20 w-auto"
              />
            </Link>
            <p className="text-slate-light max-w-sm leading-relaxed">
              A plataforma definitiva para atletas em Brasília. Encontre,
              inscreva-se e supere seus limites.
            </p>
          </div>

          <div className="md:col-span-8 lg:col-span-7 grid grid-cols-2 lg:grid-cols-4 gap-8">
            <div>
              <h4 className="font-bold text-lg text-off-white mb-4">
                Plataforma
              </h4>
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
            <div>
              <h4 className="font-bold text-lg text-off-white mb-4">
                Suporte
              </h4>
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
            <div>
              <h4 className="font-bold text-lg text-off-white mb-4">
                Legal
              </h4>
              <ul className="space-y-3">
                {footerLinks.legal.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className="text-slate-light hover:text-orange transition-colors">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div className="col-span-2 lg:col-span-1 flex flex-col items-center">
                <h4 className="font-bold text-lg text-off-white mb-4">
                    Social
                </h4>
                <div className="flex items-center gap-4">
                    {socialLinks.map((social) => (
                    <a
                        key={social.name}
                        href={social.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="w-12 h-12 flex items-center justify-center rounded-lg bg-navy-light/50 text-slate-light hover:bg-orange hover:text-off-white transition-colors"
                    >
                        <social.icon className="w-6 h-6" />
                        <span className="sr-only">{social.name}</span>
                    </a>
                    ))}
                </div>
            </div>
          </div>
        </div>

        <div className="mt-16 pt-8 border-t border-navy-light/50 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-base text-slate-dark text-center sm:text-left">
            &copy; {currentYear} ContaPassos. Todos os direitos reservados.
          </p>
          <p className="text-base text-slate-dark">
            Feito com 🧡 em Brasília-DF
          </p>
        </div>
      </div>
    </footer>
  );
}
