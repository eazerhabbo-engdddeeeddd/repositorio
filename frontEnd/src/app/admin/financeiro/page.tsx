"use client";

import Link from "next/link";
import { ChevronRight, BarChart3, FileText, Users } from "lucide-react";

const RELATORIOS = [
  {
    href: "/admin/financeiro/faturamento",
    icon: BarChart3,
    titulo: "Faturamento",
    descricao: "Relatório total de vendas realizadas no sistema com filtros de data, evento e status.",
    badge: "Vendas",
  },
  {
    href: "/admin/financeiro/inscricoes",
    icon: Users,
    titulo: "Inscrições",
    descricao: "Relatório de inscrições totais, confirmadas e reembolsadas com filtros de data e evento.",
    badge: "Inscrições",
  },
];

export default function RelatoriosPage() {
  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-slate-900">Relatórios</h2>
        <p className="text-slate-500 text-sm mt-1">Selecione um relatório para configurar os filtros e exportar em PDF</p>
      </div>

      {/* Grid de relatórios */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {RELATORIOS.map((r) => {
          const Icon = r.icon;
          return (
            <Link
              key={r.href}
              href={r.href}
              className="bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-md hover:border-[#ed7424]/30 transition-all duration-200 p-5 group block"
            >
              <div className="flex items-start justify-between mb-4">
                <div className="w-11 h-11 bg-gradient-to-br from-[#ed7424] to-[#de5a1a] rounded-xl flex items-center justify-center shadow-lg shadow-orange-500/20 flex-shrink-0">
                  <Icon className="w-5 h-5 text-white" />
                </div>
                <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-[#ed7424] transition-colors mt-1" />
              </div>

              <h3 className="font-bold text-slate-900 mb-1">{r.titulo}</h3>
              <p className="text-sm text-slate-500 mb-4 leading-relaxed">{r.descricao}</p>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <span className="text-xs text-slate-400 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5" />
                  Exporta PDF
                </span>
                <span className="text-xs px-2 py-0.5 bg-[#ed7424]/10 text-[#ed7424] rounded-full font-medium">
                  {r.badge}
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
