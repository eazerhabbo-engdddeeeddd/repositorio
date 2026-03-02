"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft, Loader2, FileText, X, Mail, Phone, MapPin, User, CalendarDays, Hash,
} from "lucide-react";
import { apiFetch } from "@/lib/api";

// ─── Tipos ───────────────────────────────────────────────────────────────────

interface Categoria {
  id: string;
  nome: string;
  distancia: string;
  genero: string;
}

interface Inscricao {
  id: string;
  numero: number;
  status: string;
  nomeAtleta: string;
  cpf: string;
  email: string;
  telefone: string;
  sexo: string;
  cidade: string;
  estado: string;
  tamanhoKit: string | null;
  criadoEm: string;
  categoria: Categoria;
}

interface Evento {
  id: string;
  titulo: string;
  dataEvento: string;
  cidade: string;
  estado: string;
  status: string;
}

interface ColaboradorInfo {
  id: string;
  usuario: { id: string; nome: string; cpf: string; email: string };
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function mascaraCpf(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 11);
  return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
}

function formatarData(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR", {
    timeZone: "UTC", day: "2-digit", month: "short", year: "numeric",
  });
}

const STATUS_INSCRICAO: Record<string, { label: string; cls: string }> = {
  CONFIRMADA: { label: "Confirmada", cls: "bg-emerald-100 text-emerald-700" },
  PENDENTE:   { label: "Pendente",   cls: "bg-yellow-100 text-yellow-700" },
  CANCELADA:  { label: "Cancelada",  cls: "bg-red-100 text-red-600" },
  EXPIRADA:   { label: "Expirada",   cls: "bg-slate-100 text-slate-500" },
};

const GENERO_LABEL: Record<string, string> = {
  M: "Masc.", F: "Fem.", MISTO: "Misto", TODOS: "Todos",
};

// ─── Modal detalhes do atleta ─────────────────────────────────────────────────

function ModalAtleta({ insc, onClose }: { insc: Inscricao; onClose: () => void }) {
  const statusInfo = STATUS_INSCRICAO[insc.status];
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 animate-in fade-in zoom-in-95 duration-200">
        {/* Header do modal */}
        <div className="flex items-start justify-between mb-5">
          <div>
            <h3 className="text-lg font-bold text-slate-900">{insc.nomeAtleta}</h3>
            <p className="text-xs text-slate-400 mt-0.5 font-mono">#{String(insc.numero).padStart(4, "0")}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Dados do atleta */}
        <div className="space-y-2 mb-5">
          <div className="flex items-center gap-3 px-3 py-2.5 bg-slate-50 rounded-xl text-sm">
            <User className="w-4 h-4 text-slate-400 shrink-0" />
            <span className="text-slate-600">{mascaraCpf(insc.cpf)}</span>
          </div>
          <div className="flex items-center gap-3 px-3 py-2.5 bg-slate-50 rounded-xl text-sm">
            <Mail className="w-4 h-4 text-slate-400 shrink-0" />
            <span className="text-slate-600 truncate">{insc.email}</span>
          </div>
          {insc.telefone && (
            <div className="flex items-center gap-3 px-3 py-2.5 bg-slate-50 rounded-xl text-sm">
              <Phone className="w-4 h-4 text-slate-400 shrink-0" />
              <span className="text-slate-600">{insc.telefone}</span>
            </div>
          )}
          <div className="flex items-center gap-3 px-3 py-2.5 bg-slate-50 rounded-xl text-sm">
            <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
            <span className="text-slate-600">{insc.cidade} - {insc.estado}</span>
          </div>
          <div className="flex items-center gap-3 px-3 py-2.5 bg-slate-50 rounded-xl text-sm">
            <CalendarDays className="w-4 h-4 text-slate-400 shrink-0" />
            <span className="text-slate-600">Inscrito em {formatarData(insc.criadoEm)}</span>
          </div>
        </div>

        {/* Dados da inscrição */}
        <div className="border-t border-slate-100 pt-4 space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-400">Categoria</span>
            <span className="font-medium text-slate-800">
              {insc.categoria.nome} · {insc.categoria.distancia}
            </span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-400">Gênero</span>
            <span className="font-medium text-slate-800">
              {insc.sexo === "M" ? "Masculino" : insc.sexo === "F" ? "Feminino" : insc.sexo}
            </span>
          </div>
          {insc.tamanhoKit && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-400">Kit</span>
              <span className="font-medium text-slate-800">{insc.tamanhoKit}</span>
            </div>
          )}
          <div className="flex items-center justify-between text-sm">
            <span className="text-slate-400">Status</span>
            {statusInfo ? (
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusInfo.cls}`}>
                {statusInfo.label}
              </span>
            ) : (
              <span className="text-slate-600 text-xs">{insc.status}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Componente Principal ─────────────────────────────────────────────────────

export default function ColaboradorEventoInscricoes() {
  const params = useParams();
  const id = params.id as string;
  const eventoId = params.eventoId as string;

  const [colaborador, setColaborador] = useState<ColaboradorInfo | null>(null);
  const [evento, setEvento] = useState<Evento | null>(null);
  const [inscricoes, setInscricoes] = useState<Inscricao[]>([]);
  const [loading, setLoading] = useState(true);
  const [inscricaoSelecionada, setInscricaoSelecionada] = useState<Inscricao | null>(null);

  useEffect(() => {
    async function fetchData() {
      try {
        const res = await apiFetch(`/colaboradores-pdv/${id}/eventos/${eventoId}/inscricoes`);
        if (res.ok) {
          const data = await res.json();
          setColaborador(data.colaborador);
          setEvento(data.evento);
          setInscricoes(data.inscricoes ?? []);
        }
      } catch {
        // silencia
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [id, eventoId]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-[#ed7424]" />
      </div>
    );
  }

  if (!colaborador || !evento) return null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link
          href={`/admin/colaboradores-pdv/${id}`}
          className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <div className="min-w-0">
          <h2 className="text-2xl font-bold text-slate-900 truncate">{evento.titulo}</h2>
          <p className="text-slate-500 text-sm">
            Inscrições por <span className="font-medium text-slate-700">{colaborador.usuario.nome}</span>
            {" · "}
            {formatarData(evento.dataEvento)} · {evento.cidade} - {evento.estado}
          </p>
        </div>
      </div>

      {/* Tabela */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-slate-900">Inscrições realizadas</h3>
          <span className="text-sm text-slate-400">{inscricoes.length} {inscricoes.length === 1 ? "inscrição" : "inscrições"}</span>
        </div>

        {inscricoes.length === 0 ? (
          <div className="text-center py-20 text-slate-400">
            <FileText className="w-12 h-12 mx-auto mb-3 text-slate-200" />
            <p className="text-sm">Nenhuma inscrição realizada por este colaborador neste evento.</p>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-slate-400 uppercase tracking-wider border-b border-slate-100">
                    <th className="text-left px-6 py-3 font-medium">#</th>
                    <th className="text-left px-6 py-3 font-medium">Atleta</th>
                    <th className="text-left px-6 py-3 font-medium">Categoria</th>
                    <th className="text-left px-6 py-3 font-medium">Kit</th>
                    <th className="text-left px-6 py-3 font-medium">Status</th>
                    <th className="text-left px-6 py-3 font-medium">Data</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {inscricoes.map((insc) => {
                    const statusInfo = STATUS_INSCRICAO[insc.status];
                    return (
                      <tr
                        key={insc.id}
                        onClick={() => setInscricaoSelecionada(insc)}
                        className="hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <td className="px-6 py-4 text-slate-400 font-mono text-xs">
                          #{String(insc.numero).padStart(4, "0")}
                        </td>
                        <td className="px-6 py-4 font-semibold text-slate-900">
                          {insc.nomeAtleta}
                        </td>
                        <td className="px-6 py-4">
                          <p className="font-medium text-slate-800">{insc.categoria.nome}</p>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {insc.categoria.distancia} · {GENERO_LABEL[insc.categoria.genero] ?? insc.categoria.genero}
                          </p>
                        </td>
                        <td className="px-6 py-4 text-slate-500">
                          {insc.tamanhoKit ?? <span className="text-slate-300">—</span>}
                        </td>
                        <td className="px-6 py-4">
                          {statusInfo ? (
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${statusInfo.cls}`}>
                              {statusInfo.label}
                            </span>
                          ) : (
                            <span className="text-slate-400 text-xs">{insc.status}</span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-slate-400 text-xs whitespace-nowrap">
                          {formatarData(insc.criadoEm)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <div className="md:hidden divide-y divide-slate-50">
              {inscricoes.map((insc) => {
                const statusInfo = STATUS_INSCRICAO[insc.status];
                return (
                  <button
                    key={insc.id}
                    onClick={() => setInscricaoSelecionada(insc)}
                    className="w-full text-left p-4 space-y-1.5 hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-semibold text-slate-900 truncate">{insc.nomeAtleta}</p>
                      {statusInfo && (
                        <span className={`shrink-0 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${statusInfo.cls}`}>
                          {statusInfo.label}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-400">
                      <span className="font-mono">#{String(insc.numero).padStart(4, "0")}</span>
                      <span>{insc.categoria.nome} · {insc.categoria.distancia}</span>
                      {insc.tamanhoKit && <span>Kit: {insc.tamanhoKit}</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Modal */}
      {inscricaoSelecionada && (
        <ModalAtleta
          insc={inscricaoSelecionada}
          onClose={() => setInscricaoSelecionada(null)}
        />
      )}
    </div>
  );
}
