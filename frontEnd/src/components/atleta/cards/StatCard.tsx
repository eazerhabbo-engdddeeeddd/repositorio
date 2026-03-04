import { LucideIcon } from "lucide-react";
import React from "react";

interface StatCardProps {
    label: string;
    value: string | number;
    icon: LucideIcon;
    description?: string;
    isLoading?: boolean;
}

export function StatCard({ label, value, icon: Icon, description, isLoading }: StatCardProps) {
    return (
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm transition-shadow hover:shadow-md">
            <div className="flex items-start justify-between">
                <div>
                    <p className="text-sm font-medium text-slate-500 mb-1">{label}</p>
                    {isLoading ? (
                        <div className="h-8 w-16 bg-slate-100 rounded animate-pulse" />
                    ) : (
                        <h3 className="text-3xl font-bold text-slate-900 tracking-tight">{value}</h3>
                    )}
                </div>
                <div className="w-10 h-10 rounded-full bg-orange-50 flex items-center justify-center flex-shrink-0">
                    <Icon className="w-5 h-5 text-[#ed7424]" />
                </div>
            </div>
            {description && !isLoading && (
                <p className="text-sm text-slate-500 mt-3">{description}</p>
            )}
            {isLoading && description && (
                <div className="h-4 w-32 bg-slate-100 rounded animate-pulse mt-3" />
            )}
        </div>
    );
}
