"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  Calendar,
  MapPin,
  Users,
  Eye,
  Edit,
  Trash2,
  MoreVertical,
  UserCheck,
  ChevronRight,
  RefreshCw,
} from "lucide-react";

interface Evento {
  id: string;
  titulo: string;
  slug: string;
  dataEvento: string;
  cidade: string;
  estado: string;
  status: string;
  destaque: boolean;
  criadoEm: string;
  _count: {
    inscricoes: number;
    categorias: number;
  };
}

const statusLabels: Record<string, { label: string; color: string }> = {
  RASCUNHO: { label: "Rascunho", color: "bg-slate-400" },
  // Inscrições Abertas
  PRE_VENDA: { label: "Pré-Venda", color: "bg-purple-500" },
  INSCRICOES_ABERTAS: { label: "Inscrições Abertas", color: "bg-emerald-500" },
  ULTIMAS_UNIDADES: { label: "Últimas Unidades", color: "bg-orange-500" },
  // Inscrições Fechadas
  EM_BREVE: { label: "Em Breve", color: "bg-blue-500" },
  INSCRICOES_ESGOTADAS: { label: "Esgotado", color: "bg-red-500" },
  INSCRICOES_CANCELADAS: { label: "Cancelado", color: "bg-slate-500" },
};

export default function EventosAdminPage() {
  const router = useRouter();
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [menuAberto, setMenuAberto] = useState<string | null>(null);
  const [submenuStatus, setSubmenuStatus] = useState<string | null>(null);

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

  async function handleDelete(id: string) {
    if (!confirm("Tem certeza que deseja deletar este evento?")) return;

    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`http://localhost:4000/api/eventos/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        setEventos(eventos.filter((e) => e.id !== id));
        setMenuAberto(null);
      } else {
        const data = await response.json();
        alert(data.error || "Erro ao deletar evento");
      }
    } catch (error) {
      console.error("Erro ao deletar evento:", error);
      alert("Erro ao deletar evento");
    }
  }

  async function handleChangeStatus(id: string, novoStatus: string) {
    try {
      const token = localStorage.getItem("token");
      const response = await fetch(`http://localhost:4000/api/eventos/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status: novoStatus }),
      });

      if (response.ok) {
        setEventos(eventos.map((e) =>
          e.id === id ? { ...e, status: novoStatus } : e
        ));
        setMenuAberto(null);
        setSubmenuStatus(null);
      } else {
        const data = await response.json();
        alert(data.error || "Erro ao atualizar status");
      }
    } catch (error) {
      console.error("Erro ao atualizar status:", error);
      alert("Erro ao atualizar status");
    }
  }

  const eventosFiltrados = eventos.filter((evento) =>
    evento.titulo.toLowerCase().includes(searchTerm.toLowerCase())
  );

  async function handleNovoEvento() {
    try {
      const token = localStorage.getItem("token");
      const response = await fetch("http://localhost:4000/api/eventos", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          titulo: "Novo Evento",
          descricao: "Descrição do evento",
          regulamento: "Regulamento do evento",
          dataEvento: new Date().toISOString(),
          localNome: "Local",
          endereco: "Endereço",
          cidade: "Cidade",
          estado: "DF",
          status: "RASCUNHO",
        }),
      });

      if (response.ok) {
        const data = await response.json();
        router.push(`/admin/eventos/${data.evento.id}/editar`);
      } else {
        const data = await response.json();
        alert(data.error || "Erro ao criar evento");
      }
    } catch (error) {
      console.error("Erro ao criar evento:", error);
      alert("Erro ao criar evento");
    }
  }

  function formatDate(dateString: string) {
    return new Date(dateString).toLocaleDateString("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Eventos</h1>
          <p className="text-slate-500 mt-1">Gerencie os eventos da plataforma</p>
        </div>
        <button
          onClick={handleNovoEvento}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold rounded-xl shadow-lg shadow-orange-500/25 hover:shadow-orange-500/40 transition-all"
        >
          <Plus className="w-5 h-5" />
          Novo Evento
        </button>
      </div>

      {/* Barra de pesquisa */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
        <input
          type="text"
          placeholder="Buscar evento..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-4 py-3 bg-white border border-slate-200 rounded-xl text-slate-900 placeholder-slate-400 focus:outline-none focus:border-[#ed7424] focus:ring-1 focus:ring-[#ed7424]"
        />
      </div>

      {/* Lista de eventos */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-8 h-8 border-4 border-slate-200 border-t-[#ed7424] rounded-full animate-spin"></div>
        </div>
      ) : eventosFiltrados.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-2xl border border-slate-100">
          <Calendar className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-lg font-medium text-slate-900 mb-1">Nenhum evento encontrado</h3>
          <p className="text-slate-500 mb-4">
            {searchTerm ? "Tente uma busca diferente" : "Comece criando seu primeiro evento"}
          </p>
          {!searchTerm && (
            <Link
              href="/admin/eventos/novo"
              className="inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold rounded-xl hover:opacity-90 transition-opacity"
            >
              <Plus className="w-5 h-5" />
              Criar Evento
            </Link>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-100">
          <div>
            <table className="w-full">
              <thead className="bg-slate-50 border-b border-slate-100">
                <tr>
                  <th className="text-left py-4 px-6 text-sm font-semibold text-slate-600">Evento</th>
                  <th className="text-left py-4 px-6 text-sm font-semibold text-slate-600">Data</th>
                  <th className="text-left py-4 px-6 text-sm font-semibold text-slate-600">Local</th>
                  <th className="text-left py-4 px-6 text-sm font-semibold text-slate-600">Status</th>
                  <th className="text-left py-4 px-6 text-sm font-semibold text-slate-600">Inscrições</th>
                  <th className="text-right py-4 px-6 text-sm font-semibold text-slate-600">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {eventosFiltrados.map((evento) => (
                  <tr
                    key={evento.id}
                    className="hover:bg-slate-50 transition-colors cursor-pointer"
                    onClick={() => router.push(`/admin/eventos/${evento.id}/editar`)}
                  >
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-3">
                        <div>
                          <p className="font-semibold text-slate-900">{evento.titulo}</p>
                          <p className="text-sm text-slate-500">{evento._count.categorias} categorias</p>
                        </div>
                        {evento.destaque && (
                          <span className="px-2 py-0.5 bg-yellow-100 text-yellow-700 text-xs font-medium rounded-full">
                            Destaque
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-2 text-slate-600">
                        <Calendar className="w-4 h-4 text-slate-400" />
                        {formatDate(evento.dataEvento)}
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-2 text-slate-600">
                        <MapPin className="w-4 h-4 text-slate-400" />
                        {evento.cidade}/{evento.estado}
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <span
                        className={`inline-flex px-2.5 py-1 text-xs font-semibold text-white rounded-full ${
                          statusLabels[evento.status]?.color || "bg-slate-500"
                        }`}
                      >
                        {statusLabels[evento.status]?.label || evento.status}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-2 text-slate-600">
                        <Users className="w-4 h-4 text-slate-400" />
                        {evento._count.inscricoes}
                      </div>
                    </td>
                    <td className="py-4 px-6" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1 relative">
                        <Link
                          href={`/admin/eventos/${evento.id}/inscritos`}
                          className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                          title="Ver Inscritos"
                        >
                          <UserCheck className="w-4 h-4" />
                        </Link>
                        <Link
                          href={`/eventos/${evento.slug}`}
                          target="_blank"
                          className="p-2 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title="Visualizar"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        <Link
                          href={`/admin/eventos/${evento.id}/editar`}
                          className="p-2 text-slate-400 hover:text-[#ed7424] hover:bg-orange-50 rounded-lg transition-colors"
                          title="Editar"
                        >
                          <Edit className="w-4 h-4" />
                        </Link>
                        <button
                          onClick={() => setMenuAberto(menuAberto === evento.id ? null : evento.id)}
                          className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>

                        {/* Menu dropdown */}
                        {menuAberto === evento.id && (
                          <div className="absolute right-0 top-full mt-1 w-48 bg-white border border-slate-200 rounded-xl shadow-lg z-50">
                            {/* Mudar Status */}
                            <div
                              className="relative"
                              onMouseEnter={() => setSubmenuStatus(evento.id)}
                              onMouseLeave={() => setSubmenuStatus(null)}
                            >
                              <button
                                className="w-full flex items-center justify-between gap-2 px-4 py-2.5 text-slate-700 hover:bg-slate-50 transition-colors rounded-t-xl"
                              >
                                <div className="flex items-center gap-2">
                                  <RefreshCw className="w-4 h-4" />
                                  Mudar Status
                                </div>
                                <ChevronRight className="w-4 h-4" />
                              </button>

                              {/* Submenu de Status */}
                              {submenuStatus === evento.id && (
                                <div className="absolute right-full top-0 mr-1 w-48 bg-white border border-slate-200 rounded-xl shadow-lg z-50">
                                  <div className="py-1">
                                    <div className="px-3 py-1.5 text-xs font-semibold text-slate-400 uppercase">Inscrições Abertas</div>
                                    {["PRE_VENDA", "INSCRICOES_ABERTAS", "ULTIMAS_UNIDADES"].map((status) => (
                                      <button
                                        key={status}
                                        onClick={() => handleChangeStatus(evento.id, status)}
                                        className={`w-full flex items-center gap-2 px-4 py-2 text-sm hover:bg-slate-50 transition-colors ${
                                          evento.status === status ? "bg-slate-100 font-semibold" : ""
                                        }`}
                                      >
                                        <span className={`w-2 h-2 rounded-full ${statusLabels[status]?.color}`}></span>
                                        {statusLabels[status]?.label}
                                      </button>
                                    ))}
                                    <div className="border-t border-slate-100 my-1"></div>
                                    <div className="px-3 py-1.5 text-xs font-semibold text-slate-400 uppercase">Inscrições Fechadas</div>
                                    {["EM_BREVE", "INSCRICOES_ESGOTADAS", "INSCRICOES_CANCELADAS"].map((status) => (
                                      <button
                                        key={status}
                                        onClick={() => handleChangeStatus(evento.id, status)}
                                        className={`w-full flex items-center gap-2 px-4 py-2 text-sm hover:bg-slate-50 transition-colors ${
                                          evento.status === status ? "bg-slate-100 font-semibold" : ""
                                        }`}
                                      >
                                        <span className={`w-2 h-2 rounded-full ${statusLabels[status]?.color}`}></span>
                                        {statusLabels[status]?.label}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>

                            {/* Deletar */}
                            <button
                              onClick={() => handleDelete(evento.id)}
                              className="w-full flex items-center gap-2 px-4 py-2.5 text-red-600 hover:bg-red-50 transition-colors rounded-b-xl border-t border-slate-100"
                            >
                              <Trash2 className="w-4 h-4" />
                              Deletar
                            </button>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
