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
  // Rascunho
  RASCUNHO: { label: "Rascunho", color: "bg-gray-500" },
  // Inscrições Abertas (verde)
  PRE_VENDA: { label: "Pré-Venda", color: "bg-emerald-500" },
  INSCRICOES_ABERTAS: { label: "Inscrições Abertas", color: "bg-green-500" },
  ULTIMAS_UNIDADES: { label: "Últimas Unidades", color: "bg-orange-500" },
  // Inscrições Fechadas (vermelho/amarelo)
  EM_BREVE: { label: "Em Breve", color: "bg-blue-500" },
  INSCRICOES_ESGOTADAS: { label: "Esgotado", color: "bg-red-500" },
  INSCRICOES_CANCELADAS: { label: "Cancelado", color: "bg-red-700" },
  // Legado
  PUBLICADO: { label: "Publicado", color: "bg-blue-500" },
  INSCRICOES_ENCERRADAS: { label: "Inscrições Encerradas", color: "bg-yellow-500" },
  REALIZADO: { label: "Realizado", color: "bg-purple-500" },
  CANCELADO: { label: "Cancelado", color: "bg-red-500" },
};

export default function EventosAdminPage() {
  const router = useRouter();
  const [eventos, setEventos] = useState<Evento[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [menuAberto, setMenuAberto] = useState<string | null>(null);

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

  const eventosFiltrados = eventos.filter((evento) =>
    evento.titulo.toLowerCase().includes(searchTerm.toLowerCase())
  );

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
          <h1 className="text-2xl font-bold text-white">Eventos</h1>
          <p className="text-gray-400 mt-1">Gerencie os eventos da plataforma</p>
        </div>
        <Link
          href="/admin/eventos/novo"
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold rounded-xl hover:opacity-90 transition-opacity"
        >
          <Plus className="w-5 h-5" />
          Novo Evento
        </Link>
      </div>

      {/* Barra de pesquisa */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
        <input
          type="text"
          placeholder="Buscar evento..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-4 py-3 bg-[#1a1a2e] border border-[#2d2d44] rounded-xl text-white placeholder-gray-400 focus:outline-none focus:border-[#ed7424]"
        />
      </div>

      {/* Lista de eventos */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-8 h-8 border-4 border-[#ed7424] border-t-transparent rounded-full animate-spin"></div>
        </div>
      ) : eventosFiltrados.length === 0 ? (
        <div className="text-center py-12 bg-[#1a1a2e] rounded-2xl">
          <Calendar className="w-12 h-12 text-gray-500 mx-auto mb-3" />
          <h3 className="text-lg font-medium text-white mb-1">Nenhum evento encontrado</h3>
          <p className="text-gray-400 mb-4">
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
        <div className="bg-[#1a1a2e] rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-[#0f0f1a] border-b border-[#2d2d44]">
                <tr>
                  <th className="text-left py-4 px-6 text-sm font-medium text-gray-400">Evento</th>
                  <th className="text-left py-4 px-6 text-sm font-medium text-gray-400">Data</th>
                  <th className="text-left py-4 px-6 text-sm font-medium text-gray-400">Local</th>
                  <th className="text-left py-4 px-6 text-sm font-medium text-gray-400">Status</th>
                  <th className="text-left py-4 px-6 text-sm font-medium text-gray-400">Inscrições</th>
                  <th className="text-right py-4 px-6 text-sm font-medium text-gray-400">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#2d2d44]">
                {eventosFiltrados.map((evento) => (
                  <tr key={evento.id} className="hover:bg-[#0f0f1a]/50 transition-colors">
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-3">
                        <div>
                          <p className="font-medium text-white">{evento.titulo}</p>
                          <p className="text-sm text-gray-400">{evento._count.categorias} categorias</p>
                        </div>
                        {evento.destaque && (
                          <span className="px-2 py-0.5 bg-yellow-500/20 text-yellow-400 text-xs rounded-full">
                            Destaque
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-2 text-gray-300">
                        <Calendar className="w-4 h-4 text-gray-500" />
                        {formatDate(evento.dataEvento)}
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-2 text-gray-300">
                        <MapPin className="w-4 h-4 text-gray-500" />
                        {evento.cidade}/{evento.estado}
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <span
                        className={`inline-flex px-2.5 py-1 text-xs font-medium text-white rounded-full ${
                          statusLabels[evento.status]?.color || "bg-gray-500"
                        }`}
                      >
                        {statusLabels[evento.status]?.label || evento.status}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex items-center gap-2 text-gray-300">
                        <Users className="w-4 h-4 text-gray-500" />
                        {evento._count.inscricoes}
                      </div>
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex items-center justify-end gap-2 relative">
                        <Link
                          href={`/admin/eventos/${evento.id}/inscritos`}
                          className="p-2 text-gray-400 hover:text-emerald-400 hover:bg-[#2d2d44] rounded-lg transition-colors"
                          title="Ver Inscritos"
                        >
                          <UserCheck className="w-4 h-4" />
                        </Link>
                        <Link
                          href={`/eventos/${evento.slug}`}
                          target="_blank"
                          className="p-2 text-gray-400 hover:text-white hover:bg-[#2d2d44] rounded-lg transition-colors"
                          title="Visualizar"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                        <Link
                          href={`/admin/eventos/${evento.id}/editar`}
                          className="p-2 text-gray-400 hover:text-white hover:bg-[#2d2d44] rounded-lg transition-colors"
                          title="Editar"
                        >
                          <Edit className="w-4 h-4" />
                        </Link>
                        <button
                          onClick={() => setMenuAberto(menuAberto === evento.id ? null : evento.id)}
                          className="p-2 text-gray-400 hover:text-white hover:bg-[#2d2d44] rounded-lg transition-colors"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>

                        {/* Menu dropdown */}
                        {menuAberto === evento.id && (
                          <div className="absolute right-0 top-full mt-1 w-40 bg-[#0f0f1a] border border-[#2d2d44] rounded-xl shadow-lg z-10 overflow-hidden">
                            <button
                              onClick={() => handleDelete(evento.id)}
                              className="w-full flex items-center gap-2 px-4 py-2.5 text-red-400 hover:bg-[#2d2d44] transition-colors"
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
