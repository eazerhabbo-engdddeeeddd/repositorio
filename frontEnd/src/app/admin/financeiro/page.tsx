"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { ChevronRight, BarChart3, FileText, Users, Package, MonitorSmartphone, ArrowLeft } from "lucide-react";

const RELATORIOS_BASE = [
  {
    key: "faturamento",
    href: "/admin/financeiro/faturamento",
    icon: BarChart3,
    titulo: "Faturamento",
    descricao: "Relatório total de vendas realizadas no sistema com filtros de data, evento e status.",
    badge: "Vendas",
    exportLabel: "Exportar PDF e CSV",
  },
  {
    key: "inscricoes",
    href: "/admin/financeiro/inscricoes",
    icon: Users,
    titulo: "Atletas",
    descricao: "Relatório de atletas totais, confirmados e reembolsados com filtros de data e evento.",
    badge: "Atletas",
    exportLabel: "Exportar PDF e CSV",
  },
  {
    key: "kits",
    href: "/admin/financeiro/kits",
    icon: Package,
    titulo: "Kits",
    descricao: "Controle de kits por evento: total definido, vendidos, pendentes e disponíveis. Inclui valor de itens pagos opcionais.",
    badge: "Kits",
    exportLabel: "Exportar PDF",
  },
  {
    key: "pdv",
    href: "/admin/financeiro/pdv",
    icon: MonitorSmartphone,
    titulo: "Atletas PDV",
    descricao: "Relatório de atletas registrados por colaboradores PDV, filtrado por colaborador e evento.",
    badge: "Atletas",
    exportLabel: "Exportar PDF",
  },
  {
    key: "prestacao-de-contas",
    href: "/admin/financeiro/prestacao-de-contas",
    icon: FileText,
    titulo: "Prestação de Contas",
    descricao: "Relatório completo de inscrições confirmadas, faturamento bruto/líquido, taxa de gateway e itens de kit por evento.",
    badge: "Evento",
    exportLabel: "Exportar PDF",
  },
];

function RelatoriosContent() {
  const searchParams = useSearchParams();
  const from = searchParams.get("from");
  const fromLabel = searchParams.get("fromLabel");

  // Se `from` for /admin/eventos/:id, apontar Prestação de Contas diretamente para aquele evento
  const eventoIdFromContext = from?.match(/^\/admin\/eventos\/([^/]+)$/)?.[1] ?? null;

  const relatorios = RELATORIOS_BASE.map((r) => {
    if (r.key === "prestacao-de-contas" && eventoIdFromContext) {
      return { ...r, href: `/admin/eventos/${eventoIdFromContext}/prestacao-de-contas` };
    }
    return r;
  });

  return (
    <div className="space-y-8 w-full">
      {/* Header */}
      <div>
        {from && (
          <Link
            href={from}
            className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 transition-colors mb-4"
          >
            <ArrowLeft className="w-4 h-4" />
            {fromLabel ?? "Voltar"}
          </Link>
        )}
        <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">Relatórios</h2>
        <p className="text-slate-500 mt-1.5">
          Selecione uma categoria para gerar extratos detalhados consolidados.
        </p>
      </div>

      {/* Grid de relatórios */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {relatorios.map((r) => {
          const Icon = r.icon;
          return (
            <Link
              key={r.key}
              href={r.href}
              className="group relative flex flex-col bg-white rounded-2xl p-6 border border-slate-200 shadow-sm hover:shadow-xl hover:shadow-[#ed7424]/5 hover:-translate-y-1 hover:border-[#ed7424]/30 transition-all duration-300 overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-gradient-to-br from-[#ed7424]/5 to-transparent opacity-0 group-hover:opacity-100 transition-opacity rounded-bl-[100px] pointer-events-none" />

              <div className="relative z-10 flex-1">
                <div className="flex items-start justify-between mb-5">
                  <div className="w-12 h-12 bg-slate-50 group-hover:bg-[#ed7424] rounded-xl flex items-center justify-center transition-colors duration-300 border border-slate-100 group-hover:border-transparent flex-shrink-0 shadow-sm">
                    <Icon className="w-6 h-6 text-slate-500 group-hover:text-white transition-colors duration-300" />
                  </div>
                  <div className="w-8 h-8 rounded-full bg-slate-50 group-hover:bg-[#ed7424]/10 flex items-center justify-center transition-colors shrink-0">
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-[#ed7424] transition-colors" />
                  </div>
                </div>

                <div className="mb-4">
                  <span className="inline-block mb-2 text-[10px] font-bold uppercase tracking-widest text-[#ed7424] opacity-80">
                    Módulo de Dados
                  </span>
                  <h3 className="text-lg font-bold text-slate-900 group-hover:text-[#ed7424] transition-colors">{r.titulo}</h3>
                </div>

                <p className="text-sm text-slate-500 mb-6 leading-relaxed bg-slate-50/50 p-3 rounded-lg border border-slate-100/50 min-h-[76px] flex items-center">
                  {r.descricao}
                </p>
              </div>

              <div className="relative z-10 flex items-center justify-between mt-auto pt-4 border-t border-slate-100 group-hover:border-[#ed7424]/10 transition-colors">
                <span className="text-[11px] font-semibold text-slate-500 flex items-center gap-1.5 uppercase tracking-wider">
                  <FileText className="w-4 h-4 text-slate-400 group-hover:text-[#ed7424] transition-colors" />
                  {r.exportLabel}
                </span>
                <span className="text-[11px] px-2.5 py-1 bg-slate-100 text-slate-600 group-hover:bg-[#ed7424]/10 group-hover:text-[#ed7424] rounded-md font-bold uppercase tracking-wider transition-colors border border-slate-200 group-hover:border-transparent">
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

export default function RelatoriosPage() {
  return (
    <Suspense>
      <RelatoriosContent />
    </Suspense>
  );
}
