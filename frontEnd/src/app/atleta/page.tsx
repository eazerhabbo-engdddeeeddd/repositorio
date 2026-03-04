import { Metadata } from "next";
import { Dashboard } from "@/components/atleta/Dashboard";

export const metadata: Metadata = {
  title: "Dashboard do Atleta | ContaPassos",
  description: "Gerencie suas inscrições e acompanhe seu histórico de corridas",
};

export default function AtletaDashboardPage() {
  return (
    <div className="min-h-screen p-6 md:p-10">
      <Dashboard />
    </div>
  );
}
