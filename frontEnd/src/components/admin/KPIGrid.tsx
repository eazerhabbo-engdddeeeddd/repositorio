import { ReactNode } from "react";

export interface KPIItem {
    label: string;
    value: string | number;
    subtext?: string;
    icon: ReactNode;
    iconBgColor: string;
    iconTextColor: string;
    valueColor?: string;
}

export function KPIGrid({ kpis }: { kpis: KPIItem[] }) {
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {kpis.map((kpi, idx) => (
                <div key={idx} className="bg-white rounded-2xl p-5 border border-slate-200/60 shadow-sm relative overflow-hidden group hover:border-slate-300 transition-colors">
                    <div className="flex justify-between items-start mb-4">
                        <span className="text-slate-500 font-medium text-sm">{kpi.label}</span>
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${kpi.iconBgColor}`}>
                            <div className={`${kpi.iconTextColor}`}>{kpi.icon}</div>
                        </div>
                    </div>
                    <p className={`text-2xl font-bold tracking-tight ${kpi.valueColor || "text-slate-900"}`}>{kpi.value}</p>
                    {kpi.subtext && <p className="text-xs text-slate-400 mt-1.5 font-medium">{kpi.subtext}</p>}
                </div>
            ))}
        </div>
    );
}
