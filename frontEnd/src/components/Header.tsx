"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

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
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const headerClasses = `
    fixed top-0 left-0 right-0 z-50 transition-all duration-500
    ${scrolled || !isHome
      ? "bg-white/95 backdrop-blur-xl shadow-[0_1px_3px_rgba(0,0,0,0.05),0_20px_25px_-5px_rgba(0,0,0,0.05)]"
      : "bg-transparent"
    }
  `;

  // Logo branca por padrão, fica azul escuro quando scrolled (mesmo azul da logo original)
  const logoStyle = scrolled || !isHome
    ? { filter: "brightness(0) saturate(100%) invert(15%) sepia(50%) saturate(1000%) hue-rotate(201deg) brightness(95%) contrast(95%)" }
    : {};
  const textColor = scrolled || !isHome ? "text-slate-700" : "text-white/90";
  const textHover = scrolled || !isHome ? "hover:text-[#ed7424]" : "hover:text-white";

  return (
    <>
      <header className={headerClasses}>
        <div className="container-custom">
          <div className="relative flex items-center h-20">
            {/* Logo - centralizada no mobile, com espaço harmônico no desktop */}
            <div className="flex-1 flex justify-center lg:justify-start lg:flex-none">
              <Link href="/" className="relative z-10 flex items-center lg:ml-20">
                <Image
                  src="/CP_Horizontal.png"
                  alt="Conta Passos"
                  width={160}
                  height={44}
                  className="h-12 w-auto transition-all duration-300"
                  style={logoStyle}
                  priority
                />
              </Link>
            </div>

            {/* Desktop Navigation */}
            <nav className={`hidden lg:flex flex-1 items-center justify-center gap-10 transition-all duration-300 ${scrolled || !isHome ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-2 pointer-events-none"}`}>
              <Link
                href="/"
                className={`px-4 py-2 text-[15px] font-medium ${textColor} ${textHover} transition-colors duration-200 rounded-lg`}
              >
                Eventos
              </Link>
              <Link
                href="/como-funciona"
                className={`px-4 py-2 text-[15px] font-medium ${textColor} ${textHover} transition-colors duration-200 rounded-lg`}
              >
                Como Funciona
              </Link>
              <Link
                href="/sobre"
                className={`px-4 py-2 text-[15px] font-medium ${textColor} ${textHover} transition-colors duration-200 rounded-lg`}
              >
                Sobre
              </Link>
              <Link
                href="/contato"
                className={`px-4 py-2 text-[15px] font-medium ${textColor} ${textHover} transition-colors duration-200 rounded-lg`}
              >
                Contato
              </Link>
            </nav>

            {/* Desktop Actions */}
            <div className="hidden lg:flex items-center gap-4 lg:mr-20">
              <Link
                href="/login"
                className="h-10 px-6 flex items-center justify-center text-[15px] font-semibold transition-all duration-200 rounded-lg"
                style={{ color: scrolled || !isHome ? '#334155' : '#ed7424' }}
              >
                Entrar
              </Link>
              <Link
                href="/cadastro"
                className={`
                  h-10 px-8 flex items-center justify-center text-[15px] font-semibold rounded-lg transition-all duration-300 min-w-[140px] whitespace-nowrap
                  ${scrolled || !isHome
                    ? "bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white shadow-[0_8px_30px_-6px_rgba(237,116,36,0.5)] hover:shadow-[0_12px_35px_-6px_rgba(237,116,36,0.6)] hover:-translate-y-0.5"
                    : "bg-white text-slate-900 hover:bg-white/90 shadow-lg"
                  }
                `}
              >
                Criar Conta
              </Link>
            </div>

            {/* Mobile Menu Button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className={`lg:hidden absolute right-4 z-10 p-2 rounded-xl transition-colors ${
                scrolled || !isHome ? "text-slate-700 hover:bg-slate-100" : "text-white hover:bg-white/10"
              }`}
              aria-label="Menu"
            >
              <svg
                className="w-6 h-6"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                {mobileMenuOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Menu */}
      <div
        className={`
          fixed inset-0 z-40 lg:hidden transition-all duration-300
          ${mobileMenuOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"}
        `}
      >
        {/* Backdrop */}
        <div
          className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
          onClick={() => setMobileMenuOpen(false)}
        />

        {/* Menu Panel */}
        <div
          className={`
            absolute top-0 right-0 w-full max-w-sm h-full bg-white shadow-2xl
            transform transition-transform duration-300 ease-out
            ${mobileMenuOpen ? "translate-x-0" : "translate-x-full"}
          `}
        >
          <div className="flex flex-col h-full">
            {/* Mobile Header */}
            <div className="flex items-center justify-between p-6 border-b border-slate-100">
              <Image
                src="/CP_Horizontal.png"
                alt="Conta Passos"
                width={208}
                height={64}
                className="h-14 w-auto"
                style={{ filter: "brightness(0) saturate(100%) invert(15%) sepia(50%) saturate(1000%) hue-rotate(201deg) brightness(95%) contrast(95%)" }}
              />
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors"
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Mobile Links */}
            <nav className="flex-1 p-6 space-y-1 overflow-y-auto">
              {[
                { href: "/", label: "Eventos" },
                { href: "/como-funciona", label: "Como Funciona" },
                { href: "/sobre", label: "Sobre" },
                { href: "/contato", label: "Contato" },
              ].map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="flex items-center px-4 py-3.5 text-slate-700 font-medium rounded-xl hover:bg-slate-50 hover:text-[#ed7424] transition-colors"
                >
                  {link.label}
                </Link>
              ))}
            </nav>

            {/* Mobile Actions */}
            <div className="p-6 space-y-3 border-t border-slate-100 bg-slate-50">
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-center w-full px-6 py-3.5 text-slate-700 font-semibold border-2 border-slate-200 rounded-xl hover:border-[#ed7424] hover:text-[#ed7424] transition-all"
              >
                Entrar
              </Link>
              <Link
                href="/cadastro"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-center w-full px-6 py-3.5 text-white font-semibold bg-gradient-to-r from-[#ed7424] to-[#de5a1a] rounded-xl shadow-lg shadow-orange-500/30 hover:shadow-xl hover:shadow-orange-500/40 transition-all"
              >
                Criar Conta Gratuita
              </Link>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
