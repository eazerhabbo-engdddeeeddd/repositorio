"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";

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
  ];

  useEffect(() => {
    if (loading) return;
    if (!user) { router.push("/login"); return; }
    if (user.tipo === "ADMIN") { router.push("/admin"); return; }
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
          <p className="text-slate-600 font-medium">Carregando...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100">
      {/* Sidebar */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-50 bg-white border-r border-slate-200
          transform transition-all duration-300 ease-out
          ${sidebarCollapsed ? "lg:w-20" : "lg:w-72"} w-72
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"} lg:translate-x-0
        `}
      >
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className={`relative flex items-center h-20 border-b border-slate-100 ${sidebarCollapsed ? "justify-center px-2" : "justify-center px-6"}`}>
            <Link href="/" className="flex items-center gap-2">
              {sidebarCollapsed ? (
                <div className="w-10 h-10 bg-gradient-to-br from-[#ed7424] to-[#de5a1a] rounded-xl flex items-center justify-center shadow-lg shadow-orange-500/20">
                  <span className="text-white font-bold text-sm">CP</span>
                </div>
              ) : (
                <Image src="/CP_Horizontal.png" alt="Conta Passos" width={140} height={40} className="h-13 w-auto" style={{ filter: 'brightness(0) saturate(100%) invert(18%) sepia(56%) saturate(2059%) hue-rotate(211deg) brightness(97%) contrast(92%)' }} />
              )}
            </Link>
            <button
              onClick={() => setSidebarOpen(false)}
              className={`lg:hidden absolute right-4 p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors ${sidebarCollapsed ? "hidden" : ""}`}
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* User profile card */}
          <div className={`py-6 ${sidebarCollapsed ? "px-2" : "px-4"}`}>
            <div className={`flex items-center bg-gradient-to-r from-slate-50 to-slate-100 rounded-2xl ${sidebarCollapsed ? "justify-center p-3" : "gap-4 p-4"}`}>
              {user.avatar ? (
                <img src={user.avatar} alt="Foto de perfil" className="w-12 h-12 rounded-xl object-cover flex-shrink-0" />
              ) : (
                <div className="w-12 h-12 bg-gradient-to-br from-[#ed7424] to-[#de5a1a] rounded-xl flex items-center justify-center shadow-lg shadow-orange-500/20 flex-shrink-0">
                  <span className="text-white font-bold text-lg">{user.nome.charAt(0).toUpperCase()}</span>
                </div>
              )}
              {!sidebarCollapsed && (
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate" style={{ fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', sans-serif" }}>
                    {user.nome}
                  </p>
                  <p className="text-xs text-slate-500">Atleta</p>
                </div>
              )}
            </div>
          </div>

          {/* Navigation */}
          <nav className={`flex-1 space-y-1 ${sidebarCollapsed ? "px-2" : "px-4"}`}>
            {!sidebarCollapsed && (
              <p className="px-4 py-2 text-[11px] font-bold text-slate-400 uppercase tracking-wider">Menu</p>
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
                    group flex items-center rounded-xl font-medium text-sm transition-all duration-200
                    ${sidebarCollapsed ? "justify-center p-3" : "gap-3 px-4 py-3"}
                    ${active
                      ? "bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white shadow-lg shadow-orange-500/25"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    }
                  `}
                >
                  <svg
                    className={`w-5 h-5 transition-colors flex-shrink-0 ${active ? "text-white" : "text-slate-400 group-hover:text-slate-600"}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} />
                  </svg>
                  {!sidebarCollapsed && (
                    <>
                      <span>{item.label}</span>
                      {active && (
                        <svg className="w-4 h-4 ml-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
                        </svg>
                      )}
                    </>
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Bottom section */}
          <div className={`border-t border-slate-100 ${sidebarCollapsed ? "p-2" : "p-4"}`}>
            <Link
              href="/"
              title={sidebarCollapsed ? "Ver eventos" : undefined}
              className={`flex items-center text-slate-600 hover:bg-slate-100 hover:text-slate-900 rounded-xl font-medium text-sm transition-all duration-200 mb-2 ${sidebarCollapsed ? "justify-center p-3" : "gap-3 px-4 py-3"}`}
            >
              <svg className="w-5 h-5 text-slate-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              {!sidebarCollapsed && <span>Ver eventos</span>}
            </Link>
            <button
              onClick={handleLogout}
              title={sidebarCollapsed ? "Sair da conta" : undefined}
              className={`w-full flex items-center text-red-600 hover:bg-red-50 rounded-xl font-medium text-sm transition-all duration-200 ${sidebarCollapsed ? "justify-center p-3" : "gap-3 px-4 py-3"}`}
            >
              <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              {!sidebarCollapsed && <span>Sair da conta</span>}
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main content */}
      <div className={`min-h-screen flex flex-col transition-all duration-300 ${sidebarCollapsed ? "lg:pl-20" : "lg:pl-72"}`}>
        {/* Top bar */}
        <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-slate-200">
          <div className="flex items-center justify-between h-16 px-4 lg:px-8 max-w-full">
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
                className="flex items-center justify-center w-10 h-10 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors border border-slate-200"
                title="Minimizar/Expandir menu"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
              <div className="hidden sm:block">
                <h1 className="text-lg font-bold text-slate-900" style={{ fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', sans-serif" }}>
                  {menuItems.find(item => isActive(item))?.label || "Dashboard"}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* User dropdown on desktop */}
              <div className="hidden lg:flex items-center gap-3 pl-3 border-l border-slate-200">
                <div className="text-right">
                  <p className="text-sm font-semibold text-slate-900">{user.nome}</p>
                  <p className="text-xs text-slate-500">Atleta</p>
                </div>
                {user.avatar ? (
                  <img src={user.avatar} alt="Foto de perfil" className="w-10 h-10 rounded-xl object-cover" />
                ) : (
                  <div className="w-10 h-10 bg-gradient-to-br from-[#ed7424] to-[#de5a1a] rounded-xl flex items-center justify-center shadow-lg shadow-orange-500/20">
                    <span className="text-white font-bold">{user.nome.charAt(0).toUpperCase()}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 p-4 lg:p-8 overflow-x-hidden">
          <div className="max-w-full">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
