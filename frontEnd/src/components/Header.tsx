"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Menu, X, ArrowRight } from "lucide-react";

const navLinks = [
  { href: "#events", label: "Eventos" },
  { href: "#how-it-works", label: "Como Funciona" },
  { href: "#organizers", label: "Organizadores" },
  {
    href: "https://wa.me/5561998465985?text=Ol%C3%A1%2C%20Gostaria%20de%20solicitar%20um%20or%C3%A7amento%20do%20meu%20evento%2C%20por%20favor.",
    label: "Orçamento",
    external: true,
  },
];

export default function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();
  const isHome = pathname === "/";

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll);
    handleScroll(); // Set initial state
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const headerClasses = `
    fixed top-0 left-0 right-0 z-50 transition-all duration-300
    ${scrolled || !isHome
      ? "backdrop-blur-md border-b border-white/5"
      : "bg-transparent"
    }
  `;

  return (
    <>
      <header className={headerClasses}>
        <div className="container-custom">
          <div className="flex items-center justify-between h-24">
            {/* Logo */}
            <Link href="/" className="flex-shrink-0">
              <Image
                src="/CP_Horizontal.png"
                alt="Conta Passos"
                width={160}
                height={45}
                className="h-16 w-auto"
                priority
              />
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden lg:flex items-center gap-2">
              {navLinks.map((link) =>
                link.external ? (
                  <a
                    key={link.href}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 text-sm font-medium text-white hover:brightness-125 transition-all rounded-lg"
                  >
                    {link.label}
                  </a>
                ) : (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="px-4 py-2 text-sm font-medium text-white hover:brightness-125 transition-all rounded-lg"
                  >
                    {link.label}
                  </Link>
                )
              )}
            </nav>

            {/* Desktop Actions */}
            <div className="hidden lg:flex items-center gap-4">
              <Link
                href="/login"
                className="px-5 py-2.5 text-sm font-semibold text-white hover:text-off-white transition-colors"
              >
                Entrar
              </Link>
              <Link
                href="/cadastro"
                className="group relative inline-flex items-center justify-center gap-2 px-6 py-2.5 overflow-hidden rounded-md bg-orange-500 text-white font-semibold text-sm shadow-lg shadow-orange/20 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-orange/30"
              >
                <span>Criar Conta</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
            </div>

            {/* Mobile Menu Button */}
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-slate-light hover:text-off-white transition-colors"
              aria-label="Abrir menu"
            >
              <Menu className="w-6 h-6" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Menu */}
      <div
        className={`fixed inset-0 z-50 lg:hidden transition-opacity duration-300 ${mobileMenuOpen ? "opacity-100" : "opacity-0 pointer-events-none"
          }`}
      >
        {/* Backdrop */}
        <div
          className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          onClick={() => setMobileMenuOpen(false)}
        />

        {/* Panel */}
        <div
          className={`absolute top-0 right-0 h-full w-full max-w-xs bg-navy-medium shadow-2xl transition-transform duration-300 ${mobileMenuOpen ? "translate-x-0" : "translate-x-full"
            }`}
        >
          <div className="flex flex-col h-full">
            <div className="flex items-center justify-between p-6 border-b border-navy-light">
              <Link href="/" onClick={() => setMobileMenuOpen(false)}>
                <Image
                  src="/CP_Horizontal.png"
                  alt="Conta Passos"
                  width={160}
                  height={40}
                  className="h-10 w-auto"
                />
              </Link>
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-light hover:text-off-white transition-colors"
                aria-label="Fechar menu"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <nav className="flex-1 p-6 space-y-2">
              {navLinks.map((link) =>
                link.external ? (
                  <a
                    key={link.href}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-4 py-3 text-base font-semibold text-slate-light hover:bg-navy-light hover:text-off-white rounded-lg transition-colors"
                  >
                    {link.label}
                  </a>
                ) : (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="block px-4 py-3 text-base font-semibold text-slate-light hover:bg-navy-light hover:text-off-white rounded-lg transition-colors"
                  >
                    {link.label}
                  </Link>
                )
              )}
            </nav>

            <div className="p-6 space-y-3 border-t border-navy-light">
              <Link
                href="/cadastro"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full flex items-center justify-center gap-2 px-6 py-4 bg-orange text-off-white font-semibold rounded-lg"
              >
                Criar Conta Gratuita
              </Link>
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full flex items-center justify-center px-6 py-4 bg-navy-light text-off-white font-semibold rounded-lg"
              >
                Entrar
              </Link>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
