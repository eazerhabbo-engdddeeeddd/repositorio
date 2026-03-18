"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { NotificacoesSino } from "@/components/NotificacoesSino";
import { NotificacoesToast } from "@/components/NotificacoesToast";

const BASE_MENU_ITEMS = [
  {
    href: "/atleta",
    icon: "M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6",
    label: "Dashboard",
    exact: true
  },
  {
    href: "/atleta/inscricoes",
    icon: "M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 110 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 110-4V7a2 2 0 00-2-2H5z",
    label: "Minhas Inscrições"
  },
  {
    href: "/atleta/eventos-salvos",
    icon: "M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z",
    label: "Eventos Salvos"
  },
];

const PDV_MENU_ITEM = {
  href: "/atleta/pdv",
  icon: "M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z",
  label: "Inscrições PDV",
};

const PERFIL_MENU_ITEM = {
  href: "/atleta/perfil",
  icon: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z",
  label: "Meu Perfil"
};

const SUPORTE_MENU_ITEM = {
  href: "/atleta/suporte",
  icon: "M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5 0a4 4 0 11-8 0 4 4 0 018 0z",
  label: "Suporte"
};

export default function AtletaLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false); // mobile
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false); // desktop

  const { user, loading, logout: handleLogout } = useAuth();

  const menuItems = [
    ...BASE_MENU_ITEMS,
    ...(user?.isColaboradorPdv ? [PDV_MENU_ITEM] : []),
    PERFIL_MENU_ITEM,
    SUPORTE_MENU_ITEM,
  ];

  useEffect(() => {
    if (loading) return;
    if (!user) { router.push("/login"); return; }
    if (user.tipo === "ADMIN") { router.push("/admin"); return; }
    if (user.tipo === "DEV") { router.push("/dev/overview"); return; }
  }, [user, loading, router]);

  const isActive = (item: typeof menuItems[0]) => {
    if ((item as any).exact) {
      return pathname === item.href;
    }
    return pathname.startsWith(item.href);
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="relative w-16 h-16 mx-auto mb-4">
            <div className="absolute inset-0 rounded-full border-4 border-slate-200"></div>
            <div className="absolute inset-0 rounded-full border-4 border-[#ed7424] border-t-transparent animate-spin"></div>
          </div>
          <p className="text-slate-600 font-medium tracking-tight">Carregando...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex">
      <NotificacoesToast />
      {/* Sidebar */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-50 bg-white border-r border-slate-200
          transform transition-transform duration-300 ease-out flex flex-col
          ${sidebarCollapsed ? "lg:w-20" : "lg:w-72"} w-72
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0
        `}
      >
        {/* Logo Handle */}
        <div className={`flex items-center h-20 border-b border-slate-100 relative ${sidebarCollapsed ? "justify-center px-2" : "justify-center px-6"}`}>
          <Link href="/" className="flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ed7424] rounded-lg w-full">
            {sidebarCollapsed ? (
              <div className="w-10 h-10 bg-slate-900 rounded-xl flex items-center justify-center shadow-sm">
                <span className="text-white font-extrabold text-sm tracking-tight text-[#ed7424]">CP</span>
              </div>
            ) : (
              <Image src="/CP_Horizontal.png" alt="Conta Passos" width={170} height={50} className="h-12 w-auto mx-auto" style={{ filter: 'brightness(0) saturate(100%) invert(18%) sepia(56%) saturate(2059%) hue-rotate(211deg) brightness(97%) contrast(92%)' }} />
            )}
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className={`lg:hidden absolute right-4 p-2 text-slate-400 hover:text-slate-900 hover:bg-slate-50 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ed7424] ${sidebarCollapsed ? "hidden" : ""}`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* User profile card */}
        <div className={`p-4 ${sidebarCollapsed ? "px-2" : "px-5"}`}>
          <div className={`flex items-center bg-white border border-slate-200 rounded-xl shadow-sm ${sidebarCollapsed ? "justify-center p-2" : "gap-3 p-3"}`}>
            {user.avatar ? (
              <Image src={user.avatar} alt="Foto de perfil" width={40} height={40} className="rounded-lg object-cover flex-shrink-0" />
            ) : (
              <div className="w-10 h-10 bg-[#ed7424] rounded-lg flex items-center justify-center text-white font-bold flex-shrink-0">
                {user.nome.charAt(0).toUpperCase()}
              </div>
            )}
            {!sidebarCollapsed && (
              <div className="flex-1 min-w-0 pr-2">
                <p className="text-sm font-bold text-slate-900 truncate leading-tight">
                  {user.nome}
                </p>
                <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide mt-0.5">Atleta</p>
              </div>
            )}
          </div>
        </div>

        {/* Navigation */}
        <nav className={`flex-1 overflow-y-auto py-2 space-y-0.5 ${sidebarCollapsed ? "px-2" : "px-4"}`}>
          {!sidebarCollapsed && (
            <p className="px-3 pt-2 pb-3 text-[10px] font-bold text-slate-400 uppercase tracking-widest">Menu</p>
          )}
          {menuItems.map((item) => {
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                title={sidebarCollapsed ? item.label : undefined}
                className={`
                    group flex items-center rounded-lg font-semibold text-sm transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ed7424]
                    ${sidebarCollapsed ? "justify-center p-3" : "gap-3 px-3 py-2.5"}
                    ${active
                    ? "bg-slate-900 text-white shadow-md shadow-slate-900/10"
                    : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                  }
                  `}
              >
                <svg
                  className={`w-5 h-5 flex-shrink-0 transition-colors ${active ? "text-[#ed7424]" : "text-slate-400 group-hover:text-slate-600"}`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} />
                </svg>
                {!sidebarCollapsed && (
                  <span className="truncate">{item.label}</span>
                )}
              </Link>
            );
          })}
        </nav>

        {/* Bottom section */}
        <div className={`p-4 border-t border-slate-100 ${sidebarCollapsed ? "px-2" : "px-4"}`}>
          <Link
            href="/"
            title={sidebarCollapsed ? "Ver eventos" : undefined}
            className={`flex items-center text-slate-500 hover:bg-slate-50 hover:text-slate-900 rounded-lg font-semibold text-sm transition-colors duration-200 mb-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ed7424] ${sidebarCollapsed ? "justify-center p-3" : "gap-3 px-3 py-2.5"}`}
          >
            <svg className="w-5 h-5 flex-shrink-0 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            {!sidebarCollapsed && <span>Explorar Eventos</span>}
          </Link>
          <button
            onClick={handleLogout}
            title={sidebarCollapsed ? "Sair da conta" : undefined}
            className={`w-full flex items-center text-slate-500 hover:bg-red-50 hover:text-red-600 rounded-lg font-semibold text-sm transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 ${sidebarCollapsed ? "justify-center p-3" : "gap-3 px-3 py-2.5"}`}
          >
            <svg className="w-5 h-5 flex-shrink-0 text-slate-400 group-hover:text-red-500 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            {!sidebarCollapsed && <span className="group-hover:text-red-600">Sair da conta</span>}
          </button>
        </div>
      </aside>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main content */}
      <div className={`flex-1 flex flex-col min-w-0 ${sidebarCollapsed ? "lg:pl-20" : "lg:pl-72"}`}>
        {/* Top bar */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
          <div className="flex items-center justify-between h-16 px-4 lg:px-8 relative">

            {/* Center: Mobile Logo */}
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 lg:hidden flex items-center justify-center pointer-events-none">
              <Image
                src="/CP_Horizontal.png"
                alt="Conta Passos"
                width={160}
                height={48}
                className="h-10 w-auto"
                style={{ filter: "brightness(0) saturate(100%) invert(18%) sepia(56%) saturate(2059%) hue-rotate(211deg) brightness(97%) contrast(92%)" }}
                priority
              />
            </div>

            <div className="flex items-center gap-4">
              {/* Hamburger menu button */}
              <button
                onClick={() => {
                  if (window.innerWidth < 1024) {
                    setSidebarOpen(!sidebarOpen);
                  } else {
                    setSidebarCollapsed(!sidebarCollapsed);
                  }
                }}
                className="flex items-center justify-center w-10 h-10 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ed7424]"
                title="Alternar menu"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
              <div className="hidden sm:block">
                <h1 className="text-lg font-bold text-slate-900 tracking-tight">
                  {menuItems.find(item => isActive(item))?.label || "ContaPassos"}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <NotificacoesSino />
              {/* User dropdown on desktop */}
              <div className="hidden lg:flex items-center gap-3">
                <div className="text-right">
                  <p className="text-[13px] font-bold text-slate-900 leading-tight">{user.nome.split(' ')[0]}</p>
                  <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">Atleta</p>
                </div>
                {user.avatar ? (
                  <Image src={user.avatar} alt="Foto de perfil" width={36} height={36} className="rounded-lg object-cover ring-2 ring-white shadow-sm" />
                ) : (
                  <div className="w-9 h-9 bg-slate-100 text-[#ed7424] rounded-lg flex items-center justify-center font-bold text-sm ring-1 ring-slate-200">
                    {user.nome.charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 w-full max-w-[1600px] mx-auto overflow-x-hidden">
          {children}
        </main>
      </div>
    </div>
  );
}
