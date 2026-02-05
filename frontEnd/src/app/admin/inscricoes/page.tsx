"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Search,
  Users,
  CheckCircle,
  XCircle,
  CreditCard,
  Clock,
  AlertCircle,
  Calendar,
  Loader2,
  ChevronRight,
  ArrowUpRight,
} from "lucide-react";

interface EventoResumo {
  id: string;
  titulo: string;
  slug: string;
  dataEvento: string;
  cidade: string;
  estado: string;
  status: string;
  _count: {
    inscricoes: number;
  };
  inscricoes: {
    status: string;
  }[];
}

const statusConfig: Record<string, { label: string; color: string; bgColor: string }> = {
  CONFIRMADA: { label: "Confirmadas", color: "text-emerald-400", bgColor: "bg-emerald-500/20" },
  PENDENTE_PAGAMENTO: { label: "Pendentes", color: "text-yellow-400", bgColor: "bg-yellow-500/20" },
  CANCELADA: { label: "Canceladas", color: "text-red-400", bgColor: "bg-red-500/20" },
};

export default function InscricoesAdminPage() {
  const [eventos, setEventos] = useState<EventoResumo[]>([]);
  const [loading, setLoading] = useState(true);
  const [busca, setBusca] = useState("");

  useEffect(() => {
    fetchEventos();
  }, []);

  async function fetchEventos() {
    try {
      const token = localStorage.getItem("token");
      const response = await fetch("http://localhost:4000/api/eventos/admin/todos", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setEventos(data.eventos);
      }
    } catch (error) {
      console.error("Erro ao buscar eventos:", error);
    } finally {
      setLoading(false);
    }
  }

  function formatDate(dateString: string) {
    return new Date(dateString).toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  }

  function getStatusCount(inscricoes: { status: string }[], status: string): number {
    return inscricoes.filter((i) => i.status === status).length;
  }

  const eventosFiltrados = eventos
    .filter((evento) => evento.titulo.toLowerCase().includes(busca.toLowerCase()))
    .sort((a, b) => new Date(b.dataEvento).getTime() - new Date(a.dataEvento).getTime());

  // Totais gerais
  const totalInscricoes = eventos.reduce((acc, e) => acc + e._count.inscricoes, 0);
  const totalConfirmadas = eventos.reduce((acc, e) => acc + getStatusCount(e.inscricoes, "CONFIRMADA"), 0);
  const totalPendentes = eventos.reduce((acc, e) => acc + getStatusCount(e.inscricoes, "PENDENTE_PAGAMENTO"), 0);
  const totalCanceladas = eventos.reduce((acc, e) => acc + getStatusCount(e.inscricoes, "CANCELADA"), 0);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-8 h-8 animate-spin text-[#ed7424]" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Inscrições</h1>
        <p className="text-gray-400 mt-1">Visão geral de todas as inscrições por evento</p>
      </div>

      {/* Estatísticas Gerais */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-[#1a1a2e] rounded-2xl p-5 border border-[#2d2d44]">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-blue-500/20 rounded-xl flex items-center justify-center">
              <Users className="w-5 h-5 text-blue-400" />
            </div>
            <span className="text-gray-400 text-sm">Total Geral</span>
          </div>
          <p className="text-3xl font-bold text-white">{totalInscricoes}</p>
        </div>
        <div className="bg-[#1a1a2e] rounded-2xl p-5 border border-[#2d2d44]">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-emerald-500/20 rounded-xl flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-emerald-400" />
            </div>
            <span className="text-gray-400 text-sm">Confirmadas</span>
          </div>
          <p className="text-3xl font-bold text-emerald-400">{totalConfirmadas}</p>
        </div>
        <div className="bg-[#1a1a2e] rounded-2xl p-5 border border-[#2d2d44]">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-yellow-500/20 rounded-xl flex items-center justify-center">
              <CreditCard className="w-5 h-5 text-yellow-400" />
            </div>
            <span className="text-gray-400 text-sm">Pendentes</span>
          </div>
          <p className="text-3xl font-bold text-yellow-400">{totalPendentes}</p>
        </div>
        <div className="bg-[#1a1a2e] rounded-2xl p-5 border border-[#2d2d44]">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-10 h-10 bg-red-500/20 rounded-xl flex items-center justify-center">
              <XCircle className="w-5 h-5 text-red-400" />
            </div>
            <span className="text-gray-400 text-sm">Canceladas</span>
          </div>
          <p className="text-3xl font-bold text-red-400">{totalCanceladas}</p>
        </div>
      </div>

      {/* Busca */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
        <input
          type="text"
          placeholder="Buscar evento..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          className="w-full pl-10 pr-4 py-3 bg-[#1a1a2e] border border-[#2d2d44] rounded-xl text-white placeholder-gray-400 focus:outline-none focus:border-[#ed7424]"
        />
      </div>

      {/* Lista de Eventos com Inscrições */}
      {eventosFiltrados.length === 0 ? (
        <div className="text-center py-12 bg-[#1a1a2e] rounded-2xl">
          <Calendar className="w-12 h-12 text-gray-500 mx-auto mb-3" />
          <h3 className="text-lg font-medium text-white mb-1">Nenhum evento encontrado</h3>
          <p className="text-gray-400">
            {busca ? "Tente uma busca diferente" : "Crie um evento para começar a receber inscrições"}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {eventosFiltrados.map((evento) => {
            const confirmadas = getStatusCount(evento.inscricoes, "CONFIRMADA");
            const pendentes = getStatusCount(evento.inscricoes, "PENDENTE_PAGAMENTO");
            const canceladas = getStatusCount(evento.inscricoes, "CANCELADA");
            const total = evento._count.inscricoes;
            const isPast = new Date(evento.dataEvento) < new Date();

            return (
              <Link
                key={evento.id}
                href={`/admin/eventos/${evento.id}/inscritos`}
                className={`block bg-[#1a1a2e] rounded-2xl border border-[#2d2d44] overflow-hidden hover:border-[#ed7424]/50 transition-all group ${isPast ? "opacity-70" : ""}`}
              >
                <div className="p-6">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    {/* Info do Evento */}
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-lg font-bold text-white group-hover:text-[#ed7424] transition-colors">
                          {evento.titulo}
                        </h3>
                        {isPast && (
                          <span className="px-2 py-0.5 bg-gray-500/20 text-gray-400 text-xs rounded-full">
                            Realizado
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-4 text-sm text-gray-400">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-4 h-4" />
                          {formatDate(evento.dataEvento)}
                        </span>
                        <span>{evento.cidade}/{evento.estado}</span>
                      </div>
                    </div>

                    {/* Estatísticas */}
                    <div className="flex items-center gap-6">
                      <div className="text-center">
                        <p className="text-2xl font-bold text-white">{total}</p>
                        <p className="text-xs text-gray-400">Total</p>
                      </div>
                      <div className="text-center">
                        <p className="text-2xl font-bold text-emerald-400">{confirmadas}</p>
                        <p className="text-xs text-gray-400">Confirmadas</p>
                      </div>
                      <div className="text-center">
                        <p className="text-2xl font-bold text-yellow-400">{pendentes}</p>
                        <p className="text-xs text-gray-400">Pendentes</p>
                      </div>
                      {canceladas > 0 && (
                        <div className="text-center">
                          <p className="text-2xl font-bold text-red-400">{canceladas}</p>
                          <p className="text-xs text-gray-400">Canceladas</p>
                        </div>
                      )}
                      <div className="pl-4 border-l border-[#2d2d44]">
                        <div className="w-10 h-10 bg-[#2d2d44] rounded-xl flex items-center justify-center group-hover:bg-[#ed7424] transition-colors">
                          <ChevronRight className="w-5 h-5 text-gray-400 group-hover:text-white transition-colors" />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Barra de progresso */}
                  {total > 0 && (
                    <div className="mt-4 pt-4 border-t border-[#2d2d44]">
                      <div className="flex h-2 rounded-full overflow-hidden bg-[#0f0f1a]">
                        {confirmadas > 0 && (
                          <div
                            className="bg-emerald-500"
                            style={{ width: `${(confirmadas / total) * 100}%` }}
                          />
                        )}
                        {pendentes > 0 && (
                          <div
                            className="bg-yellow-500"
                            style={{ width: `${(pendentes / total) * 100}%` }}
                          />
                        )}
                        {canceladas > 0 && (
                          <div
                            className="bg-red-500"
                            style={{ width: `${(canceladas / total) * 100}%` }}
                          />
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
