import { LucideIcon, ChevronRight } from "lucide-react";
import Link from "next/link";
import React from "react";

interface QuickActionCardProps {
    href: string;
    title: string;
    description: string;
    icon: LucideIcon;
    primary?: boolean;
}

export function QuickActionCard({ href, title, description, icon: Icon, primary = false }: QuickActionCardProps) {
    const baseClasses = "group relative flex flex-col p-5 rounded-xl border transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ed7424] focus-visible:ring-offset-2";

    const themeClasses = primary
        ? "bg-slate-900 border-slate-800 hover:bg-slate-800 text-white shadow-md shadow-slate-900/10"
        : "bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50 text-slate-900 shadow-sm hover:shadow-md";

    const iconBgClasses = primary
        ? "bg-white/10 text-white"
        : "bg-slate-100 text-slate-600 group-hover:bg-[#ed7424]/10 group-hover:text-[#ed7424]";

    const descClasses = primary ? "text-slate-400" : "text-slate-500";
    const titleClasses = primary ? "text-white" : "text-slate-900";
    const iconArrowClasses = primary ? "text-slate-500 group-hover:text-white" : "text-slate-300 group-hover:text-[#ed7424]";

    return (
        <Link href={href} className={`${baseClasses} ${themeClasses}`}>
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center mb-4 transition-colors ${iconBgClasses}`}>
                <Icon className="w-5 h-5" />
            </div>
            <h3 className={`font-semibold text-base mb-1 pr-6 ${titleClasses}`}>{title}</h3>
            <p className={`text-sm ${descClasses}`}>{description}</p>

            <ChevronRight className={`absolute top-5 right-4 w-5 h-5 transition-transform group-hover:translate-x-1 ${iconArrowClasses}`} />
        </Link>
    );
}
