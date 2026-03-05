"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { ChevronDown, ExternalLink, LogOut, ShieldAlert } from "lucide-react";

// Centralizando a cor principal (Laranja ContaPassos)
const BRAND_COLOR = "#ed7424";

const menuItems = [
  {
    href: "/admin/eventos",
    icon: "M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z",
    label: "Eventos",
  },
  {
    href: "/admin/inscricoes",
    icon: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z",
    label: "Inscrições",
  },
  {
    href: "/admin/faturamento",
    icon: "M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 11h.01M12 11h.01M15 11h.01M12 7h.01M15 7h.01M5 3h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2z",
    label: "Faturamento",
  },
  {
    href: "/admin/colaboradores-pdv",
    icon: "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z",
    label: "PDV",
  },
  {
    href: "/admin/financeiro",
    icon: "M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
    label: "Relatórios",
  },
  {
    href: "/admin/cpf-bans",
    icon: "M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636",
    label: "Banimentos",
  },
  {
    href: "/admin/configuracoes",
    icon: "M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z",
    label: "Ajustes Globais",
  },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const { user, loading, logout: handleLogout } = useAuth();

  useEffect(() => {
    if (loading) return;
    if (!user) { router.push("/login"); return; }
    if (user.tipo !== "ADMIN") { router.push("/atleta"); return; }
  }, [user, loading, router]);

  const isActive = (item: typeof menuItems[0]) => {
    return pathname.startsWith(item.href);
  };

  const activeItem = menuItems.find((item) => isActive(item));

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="relative w-12 h-12 mx-auto mb-4">
            <div className="absolute inset-0 rounded-full border-[3px] border-slate-200" />
            <div className="absolute inset-0 rounded-full border-[3px] border-[#ed7424] border-t-transparent animate-spin" />
          </div>
          <p className="text-slate-500 text-sm font-medium">Carregando workspace...</p>
        </div>
      </div>
    );
  }

  const initials = user.nome.split(" ").map((n: string) => n[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div className="min-h-screen bg-slate-50 flex">

      {/* ─────────────── App Sidebar (Light & Clean) ─────────────── */}
      <aside
        className={`
          fixed inset-y-0 left-0 z-50 w-[260px] flex flex-col
          bg-white border-r border-slate-200/80 shadow-sm
          transform transition-transform duration-300 ease-out
          lg:translate-x-0 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
        `}
      >
        {/* Workspace Brand */}
        <div className="flex items-center justify-between h-[60px] px-6 border-b border-slate-100/80 flex-shrink-0">
          <Link href="/" className="flex items-center gap-2 group w-full justify-center lg:justify-start">
            {/* Logo com Azul Padrão Conta Passos */}
            <Image
              src="/CP_Horizontal.png"
              alt="Conta Passos"
              width={160}
              height={45}
              className="h-10 w-auto opacity-90 group-hover:opacity-100 transition-opacity"
              style={{ filter: 'brightness(0) saturate(100%) invert(18%) sepia(56%) saturate(2059%) hue-rotate(211deg) brightness(97%) contrast(92%)' }}
            />
          </Link>
          <button
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-50 rounded-lg transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Workspace Context Picker (Static but elegant) */}
        <div className="px-5 py-4 flex-shrink-0">
          <div className="flex items-center gap-3 w-full bg-slate-50 border border-slate-100 p-2.5 rounded-xl text-left shadow-sm">
            <div className="w-8 h-8 rounded-lg bg-orange-100 flex items-center justify-center flex-shrink-0">
              <ShieldAlert className="w-4 h-4 text-[#ed7424]" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-slate-900 leading-tight">Plataforma</p>
              <p className="text-xs font-medium text-slate-500 leading-tight">Admin System</p>
            </div>
          </div>
        </div>

        {/* Navigation Menu */}
        <nav className="flex-1 px-3 py-1 overflow-y-auto space-y-1 custom-scrollbar">
          <p className="px-3 pt-2 pb-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest">General</p>

          {menuItems.map((item) => {
            const active = isActive(item);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`
                  group flex items-center gap-3 px-3 py-2.5 rounded-xl font-semibold text-sm transition-all duration-200 outline-none
                  ${active
                    ? "bg-[#ed7424]/10 text-[#ed7424]"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }
                `}
              >
                <svg
                  className={`w-5 h-5 flex-shrink-0 transition-colors ${active ? "text-[#ed7424]" : "text-slate-400 group-hover:text-slate-600"}`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={active ? 2.5 : 2} d={item.icon} />
                </svg>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* User Footer Component */}
        <div className="p-4 border-t border-slate-100 flex-shrink-0">
          {/* Actions Grid */}
          <div className="grid grid-cols-2 gap-2 mb-4">
            <Link
              href="/"
              className="flex flex-col items-center justify-center gap-1.5 bg-slate-50 hover:bg-slate-100 text-slate-600 p-2.5 rounded-xl text-xs font-semibold transition-colors border border-slate-100"
            >
              <ExternalLink className="w-4 h-4 text-slate-400" />
              Acessar Site
            </Link>
            <button
              onClick={handleLogout}
              className="flex flex-col items-center justify-center gap-1.5 bg-red-50 hover:bg-red-100 text-red-600 p-2.5 rounded-xl text-xs font-semibold transition-colors border border-red-100"
            >
              <LogOut className="w-4 h-4 text-red-400" />
              Sair
            </button>
          </div>

          {/* Simple User Meta */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-slate-900 text-white flex items-center justify-center rounded-xl font-bold text-sm">
              {initials}
            </div>
            <div>
              <p className="text-sm font-bold text-slate-800 leading-tight">{user.nome}</p>
              <p className="text-xs font-medium text-slate-500 leading-tight">Master Admin</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40 lg:hidden transition-opacity"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ─────────────── Main Canvas ─────────────── */}
      <div className="lg:pl-[260px] flex-1 flex flex-col min-w-0">

        {/* App Header (Clean & Seamless) */}
        <header className="sticky top-0 z-30 bg-slate-50/80 backdrop-blur-md border-b border-transparent">
          <div className="flex items-center justify-between h-[60px] px-4 lg:px-8">

            {/* Left: Mobile trigger & Modern Breadcrumb */}
            <div className="flex items-center gap-4">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 -ml-2 text-slate-600 hover:bg-slate-200/50 rounded-xl transition-colors"
                aria-label="Menu"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>

              <nav className="sm:flex items-center text-sm font-semibold text-slate-500 hidden gap-1.5">
                <span className="text-slate-400">Plataforma</span>
                <span className="text-slate-300">/</span>
                <span className="text-slate-900">{activeItem?.label || "Página"}</span>
              </nav>
            </div>

            {/* Right: Actions / Settings */}
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 bg-white px-2 py-1.5 rounded-full shadow-sm shadow-slate-200/50 border border-slate-200/60 cursor-pointer hover:border-slate-300 transition-colors">
                <div className="w-7 h-7 bg-slate-100 rounded-full flex items-center justify-center">
                  <span className="text-slate-600 text-[10px] font-black">{initials}</span>
                </div>
                <span className="text-xs font-bold text-slate-700 pr-2">{user.nome.split(" ")[0]}</span>
              </div>
            </div>

          </div>
        </header>

        {/* Content Viewport */}
        <main className="flex-1 p-4 lg:p-8">
          {children}
        </main>

      </div>
    </div>
  );
}
