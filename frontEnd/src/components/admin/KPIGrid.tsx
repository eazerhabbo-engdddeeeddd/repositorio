import { ReactNode } from "react";

export type KPIColor = "blue" | "emerald" | "red" | "amber" | "purple" | "indigo" | "orange";

const colorStyles: Record<KPIColor, { bg: string; icon: string; value: string }> = {
    blue:    { bg: "bg-blue-50",    icon: "text-blue-600",    value: "text-blue-700" },
    emerald: { bg: "bg-emerald-50", icon: "text-emerald-600", value: "text-emerald-700" },
    red:     { bg: "bg-red-50",     icon: "text-red-600",     value: "text-red-600" },
    amber:   { bg: "bg-amber-50",   icon: "text-amber-600",   value: "text-amber-600" },
    purple:  { bg: "bg-purple-50",  icon: "text-purple-600",  value: "text-purple-600" },
    indigo:  { bg: "bg-indigo-50",  icon: "text-indigo-600",  value: "text-indigo-600" },
    orange:  { bg: "bg-orange-50",  icon: "text-orange-600",  value: "text-orange-600" },
};

export interface KPIItem {
    label: string;
    value: string | number;
    subtext?: string;
    icon: ReactNode;
    color: KPIColor;
    colorValue?: boolean;
    highlight?: boolean;
}

export function KPIGrid({ kpis }: { kpis: KPIItem[] }) {
    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {kpis.map((kpi, idx) => {
                const styles = colorStyles[kpi.color];
                return (
                    <div
                        key={idx}
                        className={`rounded-2xl p-5 border shadow-sm relative overflow-hidden group transition-all duration-300 ${kpi.highlight
                                ? "bg-orange-50 border-orange-300 shadow-orange-200/60 shadow-md"
                                : "bg-white border-slate-200/60 hover:border-slate-300"
                            }`}
                    >
                        <div className="flex justify-between items-start mb-4">
                            <span className={`font-bold text-sm flex items-center gap-1.5 ${kpi.highlight ? "text-orange-700" : "text-slate-500 font-medium"}`}>
                                {kpi.label}
                                {kpi.highlight && (
                                    <span className="relative flex h-2 w-2">
                                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75" />
                                        <span className="relative inline-flex rounded-full h-2 w-2 bg-orange-500" />
                                    </span>
                                )}
                            </span>
                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${kpi.highlight ? "bg-orange-100" : styles.bg} ${kpi.highlight ? "animate-bounce" : ""}`}>
                                <div className={kpi.highlight ? "text-orange-600" : styles.icon}>{kpi.icon}</div>
                            </div>
                        </div>
                        <p className={`text-2xl font-bold tracking-tight ${kpi.highlight ? "text-orange-600" : (kpi.colorValue ? styles.value : "text-slate-900")}`}>
                            {kpi.value}
                        </p>
                        {kpi.subtext && (
                            <p className={`text-xs mt-1.5 font-medium ${kpi.highlight ? "text-orange-500" : "text-slate-400"}`}>
                                {kpi.subtext}
                            </p>
                        )}
                    </div>
                );
            })}
        </div>
    );
}
