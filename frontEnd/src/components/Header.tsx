"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Menu, X, ArrowRight } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { NotificacoesSino } from "@/components/NotificacoesSino";
import { NotificacoesToast } from "@/components/NotificacoesToast";

const navLinks = [
  { href: "#events", label: "Eventos" },
  { href: "#how-it-works", label: "Como Funciona" },
  {
    href: "https://wa.me/556182007257?text=Ol%C3%A1%2C%20Gostaria%20de%20solicitar%20um%20or%C3%A7amento%20do%20meu%20evento%2C%20por%20favor.",
    label: "Orçamento",
    external: true,
    hidden: true,
  },
];

export default function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const lastScrollY = useRef(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const { user, loading, logout } = useAuth();

  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const currentScrollY = window.scrollY;
          
          setScrolled(currentScrollY > 20);

          // Lógica premium: Esconde ao rolar para baixo, mostra ao rolar para cima
          if (currentScrollY > lastScrollY.current && currentScrollY > 150) {
            setHidden(true); // Rolando para baixo
          } else {
            setHidden(false); // Rolando para cima
          }
          
          lastScrollY.current = currentScrollY;
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Fecha dropdown ao clicar fora
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <>
      {user?.tipo === "ATLETA" && <NotificacoesToast />}
      <header
        className={`fixed top-0 left-0 right-0 z-50 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          hidden ? "-translate-y-full" : "translate-y-0"
        } ${
          scrolled 
            ? "bg-gradient-to-r from-[#0C307A]/95 via-[#041235]/95 to-[#0C307A]/95 backdrop-blur-md shadow-lg py-2" 
            : "bg-gradient-to-r from-[#0C307A] via-[#041235] to-[#0C307A] py-4"
        }`}
      >
        <div className="w-full px-6 md:px-12 lg:px-20">
          <div className="flex items-center justify-between h-14 md:h-16">

            {/* Logo */}
            {/* AQUI VOCÊ PODE AUMENTAR A LOGO MANUALMENTE: 
                Altere o valor de "w-[240px]" (ex: w-[220px], w-[260px]) para o desktop
                E "w-[150px]" para o mobile. Quanto maior, maior a logo vai ficar. */}
            <Link href="/" className="flex-shrink-0 flex items-center justify-center">
              <img
                src="/CP_Logo_Texto.png"
                alt="Conta Passos"
                className="w-[150px] md:w-[200px] lg:w-[240px] h-auto object-contain transition-opacity hover:opacity-80"
              />
            </Link>

            {/* Desktop Navigation (Center) */}
            <nav className="hidden lg:flex items-center gap-10 absolute left-1/2 -translate-x-1/2">
              {navLinks.filter((link) => !link.hidden).map((link) =>
                link.external ? (
                  <a
                    key={link.href}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[15px] font-medium text-slate-200 hover:text-white transition-colors tracking-wide"
                  >
                    {link.label}
                  </a>
                ) : (
                  <Link
                    key={link.href}
                    href={link.href}
                    className="text-[15px] font-medium text-slate-200 hover:text-white transition-colors tracking-wide"
                  >
                    {link.label}
                  </Link>
                )
              )}
            </nav>

            {/* Desktop Actions */}
            <div className="hidden lg:flex items-center gap-6">
              {!loading && (
                user ? (
                  <div className="flex items-center gap-4">
                  {user.tipo === "ATLETA" && (
                    <div className="text-white">
                       <NotificacoesSino />
                    </div>
                  )}
                  <div className="relative" ref={userMenuRef}>
                    <button
                      onClick={() => setUserMenuOpen((v) => !v)}
                      className="flex items-center gap-2.5 pl-2 pr-4 py-1.5 rounded-full border border-white/10 bg-white/5 hover:bg-white/10 transition-all shadow-sm"
                    >
                      {user.avatar ? (
                        <Image src={user.avatar} alt="Foto de perfil" width={32} height={32} className="rounded-full object-cover border border-white/20" />
                      ) : (
                        <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#163FB8] to-[#3B66E0] flex items-center justify-center border border-white/20">
                          <span className="text-white font-bold text-xs">
                            {user.nome.charAt(0).toUpperCase()}
                          </span>
                        </div>
                      )}
                      <span className="text-sm font-medium text-white max-w-[120px] truncate">
                        {user.nome.split(" ")[0]}
                      </span>
                      <svg className={`w-3.5 h-3.5 text-slate-300 transition-transform duration-200 ${userMenuOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>

                    {userMenuOpen && (
                      <div className="absolute right-0 mt-3 w-56 bg-white rounded-2xl shadow-xl border border-slate-100 py-2 z-50 transform opacity-100 scale-100 transition-all origin-top-right">
                        <div className="px-5 py-3 border-b border-slate-100">
                          <p className="text-sm font-bold text-slate-900 truncate">{user.nome}</p>
                          <p className="text-xs text-slate-500 truncate mt-0.5">{user.email}</p>
                        </div>
                        <div className="p-1.5">
                          <Link
                            href={user.tipo === "ADMIN" ? "/admin" : user.tipo === "DEV" ? "/dev/overview" : "/atleta"}
                            onClick={() => setUserMenuOpen(false)}
                            className="flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium text-slate-700 hover:text-[#163FB8] hover:bg-[#163FB8]/5 rounded-xl transition-colors"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                            </svg>
                            Minha Conta
                          </Link>
                        </div>
                        <div className="p-1.5 border-t border-slate-100">
                          <button
                            onClick={() => { setUserMenuOpen(false); logout(); }}
                            className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 rounded-xl transition-colors"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                            </svg>
                            Sair
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                  </div>
                ) : (
                  <>
                    <Link
                      href="/login"
                      className="text-[15px] font-medium text-slate-200 hover:text-white transition-colors"
                    >
                      Entrar
                    </Link>
                    <Link
                      href="/cadastro"
                      className="group inline-flex items-center gap-2 px-6 py-2.5 rounded-full border border-[#274BB5] bg-transparent text-white font-semibold text-sm hover:bg-white/5 hover:border-[#3A6DF0] shadow-sm transition-all duration-300"
                    >
                      <span>Criar Conta</span>
                      <ArrowRight className="w-4 h-4 transition-transform duration-300 group-hover:translate-x-1" />
                    </Link>
                  </>
                )
              )}
            </div>

            {/* Mobile Menu Button */}
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 text-white hover:bg-white/10 rounded-lg transition-colors"
              aria-label="Abrir menu"
            >
              <Menu className="w-6 h-6" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Menu */}
      <div
        className={`fixed inset-0 z-[60] lg:hidden transition-all duration-500 ease-in-out ${
          mobileMenuOpen ? "opacity-100 visible" : "opacity-0 invisible"
        }`}
      >
        {/* Backdrop */}
        <div
          className={`absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-500 ${
            mobileMenuOpen ? "opacity-100" : "opacity-0"
          }`}
          onClick={() => setMobileMenuOpen(false)}
        />

        {/* Panel */}
        <div
          className={`absolute top-0 right-0 h-full w-full max-w-[300px] bg-white shadow-2xl transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            mobileMenuOpen ? "translate-x-0" : "translate-x-full"
          }`}
        >
          <div className="flex flex-col h-full">
            <div className="flex items-center justify-between p-6 border-b border-slate-100 bg-[#040E21]">
              <Image
                src="/CP_Logo_Texto.png"
                alt="Conta Passos"
                width={140}
                height={32}
                className="h-8 w-auto object-contain"
              />
              <button
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
                aria-label="Fechar menu"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <nav className="flex-1 p-4 overflow-y-auto">
              <div className="space-y-1">
                {navLinks.filter((link) => !link.hidden).map((link) => (
                  <div key={link.href}>
                    {link.external ? (
                      <a
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => setMobileMenuOpen(false)}
                        className="block px-4 py-3.5 text-[15px] font-semibold text-slate-700 hover:bg-slate-50 hover:text-[#163FB8] rounded-xl transition-colors"
                      >
                        {link.label}
                      </a>
                    ) : (
                      <Link
                        href={link.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className="block px-4 py-3.5 text-[15px] font-semibold text-slate-700 hover:bg-slate-50 hover:text-[#163FB8] rounded-xl transition-colors"
                      >
                        {link.label}
                      </Link>
                    )}
                  </div>
                ))}
              </div>
            </nav>

            <div className="p-6 bg-slate-50 border-t border-slate-100">
              {!loading && (
                user ? (
                  <div className="space-y-4">
                    <div className="flex items-center gap-3 px-2">
                      {user.avatar ? (
                        <Image src={user.avatar} alt="Foto de perfil" width={44} height={44} className="rounded-full object-cover border border-slate-200" />
                      ) : (
                        <div className="w-11 h-11 rounded-full bg-gradient-to-tr from-[#163FB8] to-[#3B66E0] flex items-center justify-center flex-shrink-0 shadow-sm">
                          <span className="text-white font-bold">{user.nome.charAt(0).toUpperCase()}</span>
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-[15px] font-bold text-slate-900 truncate">{user.nome}</p>
                        <p className="text-xs text-slate-500 truncate">{user.email}</p>
                      </div>
                    </div>
                    <div className="grid gap-2">
                      <Link
                        href={user.tipo === "ADMIN" ? "/admin" : user.tipo === "DEV" ? "/dev/overview" : "/atleta"}
                        onClick={() => setMobileMenuOpen(false)}
                        className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-[#163FB8] text-white font-semibold rounded-xl hover:bg-[#123190] transition-colors"
                      >
                        Minha Conta
                      </Link>
                      <button
                        onClick={() => { setMobileMenuOpen(false); logout(); }}
                        className="w-full flex items-center justify-center px-6 py-3 bg-white text-red-600 font-semibold rounded-xl border border-slate-200 hover:bg-red-50 transition-colors"
                      >
                        Sair
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid gap-3">
                    <Link
                      href="/cadastro"
                      onClick={() => setMobileMenuOpen(false)}
                      className="w-full flex items-center justify-center gap-2 px-6 py-3.5 bg-[#163FB8] text-white font-semibold rounded-xl hover:bg-[#123190] shadow-sm transition-colors"
                    >
                      Criar Conta Gratuita
                    </Link>
                    <Link
                      href="/login"
                      onClick={() => setMobileMenuOpen(false)}
                      className="w-full flex items-center justify-center px-6 py-3.5 bg-white text-slate-700 font-semibold rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors"
                    >
                      Entrar
                    </Link>
                  </div>
                )
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
