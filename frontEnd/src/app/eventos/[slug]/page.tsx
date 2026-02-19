"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Calendar,
  MapPin,
  Clock,
  Users,
  Trophy,
  Ticket,
  ChevronRight,
  Loader2,
  CheckCircle,
  AlertCircle,
  Info,
  Share2,
  Heart,
  ArrowLeft,
} from "lucide-react";

interface Categoria {
  id: string;
  nome: string;
  descricao: string | null;
  distancia: string;
  genero: string;
  vagasTotal: number | null;
  vagasOcupadas: number;
  idadeMinima: number | null;
  idadeMaxima: number | null;
}

interface Lote {
  id: string;
  nome: string;
  descricao: string | null;
  valor: number;
  valorPcd: number | null;
  dataInicio: string;
  dataFim: string;
  quantidadeTotal: number | null;
  quantidadeVendida: number;
  status: string;
}

interface Evento {
  id: string;
  titulo: string;
  slug: string;
  descricao: string;
  regulamento: string;
  dataEvento: string;
  horarioLargada: string | null;
  localNome: string;
  endereco: string;
  cidade: string;
  estado: string;
  cardImagemUrl: string | null;
  bannerImagemUrl: string | null;
  kitImagemUrl: string | null;
  status: string;
  destaque: boolean;
  limiteInscricoes: number | null;
  permitePcd: boolean;
  permiteIdoso: boolean;
  idadeMinima: number;
  possuiKit: boolean;
  descricaoKit: string | null;
  tamanhosDisponiveis: string[];
  localRetirada: string | null;
  dataRetiradaInicio: string | null;
  dataRetiradaFim: string | null;
  mapaPercurso: string | null;
  observacoes: string | null;
  contatoEvento: string | null;
  categorias: Categoria[];
  lotes: Lote[];
}

export default function EventoDetalhesPage() {
  const params = useParams();
  const router = useRouter();
  const [evento, setEvento] = useState<Evento | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"info" | "categorias" | "regulamento">("info");

  useEffect(() => {
    if (params.slug) {
      fetchEvento();
    }
  }, [params.slug]);

  async function fetchEvento() {
    try {
      const response = await fetch(`http://localhost:4000/api/eventos/${params.slug}`);

      if (response.ok) {
        const data = await response.json();
        setEvento(data.evento);
      } else if (response.status === 404) {
        router.push("/");
      }
    } catch (error) {
      console.error("Erro ao buscar evento:", error);
    } finally {
      setLoading(false);
    }
  }

  function formatDate(dateString: string) {
    const date = new Date(dateString);
    return {
      dia: date.getDate().toString().padStart(2, "0"),
      mes: date.toLocaleDateString("pt-BR", { month: "short" }).toUpperCase().replace(".", ""),
      mesLongo: date.toLocaleDateString("pt-BR", { month: "long" }),
      ano: date.getFullYear(),
      diaSemana: date.toLocaleDateString("pt-BR", { weekday: "long" }),
      completa: date.toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" }),
    };
  }

  function formatCurrency(value: number) {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value / 100);
  }

  function getLoteAtivo(): Lote | null {
    if (!evento) return null;
    const agora = new Date();
    return evento.lotes.find(
      (lote) =>
        lote.status === "ATIVO" &&
        new Date(lote.dataInicio) <= agora &&
        new Date(lote.dataFim) >= agora &&
        (!lote.quantidadeTotal || lote.quantidadeVendida < lote.quantidadeTotal)
    ) || null;
  }

  function getStatusEvento() {
    if (!evento) return null;

    const statusMap: Record<string, { label: string; color: string; canRegister: boolean }> = {
      // Inscrições Abertas
      PRE_VENDA: { label: "Pré-Venda", color: "bg-purple-500", canRegister: true },
      INSCRICOES_ABERTAS: { label: "Inscrições Abertas", color: "bg-emerald-500", canRegister: true },
      ULTIMAS_UNIDADES: { label: "Últimas Vagas", color: "bg-orange-500", canRegister: true },
      // Inscrições Fechadas
      EM_BREVE: { label: "Em Breve", color: "bg-blue-500", canRegister: false },
      INSCRICOES_ESGOTADAS: { label: "Esgotado", color: "bg-red-500", canRegister: false },
      INSCRICOES_CANCELADAS: { label: "Cancelado", color: "bg-slate-500", canRegister: false },
    };

    return statusMap[evento.status] || { label: evento.status, color: "bg-gray-500", canRegister: false };
  }

  function getTotalVagas() {
    if (!evento) return { total: 0, ocupadas: 0 };
    const total = evento.categorias.reduce((acc, cat) => acc + (cat.vagasTotal || 0), 0);
    const ocupadas = evento.categorias.reduce((acc, cat) => acc + cat.vagasOcupadas, 0);
    return { total, ocupadas };
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 animate-spin text-[#ed7424]" />
      </div>
    );
  }

  if (!evento) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50">
        <Ticket className="w-16 h-16 text-slate-300 mb-4" />
        <h1 className="text-2xl font-bold text-slate-900 mb-2">Evento não encontrado</h1>
        <p className="text-slate-500 mb-6">O evento que você procura não existe ou foi removido.</p>
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold rounded-xl"
        >
          <ArrowLeft className="w-5 h-5" />
          Voltar para Home
        </Link>
      </div>
    );
  }

  const dateInfo = formatDate(evento.dataEvento);
  const loteAtivo = getLoteAtivo();
  const statusEvento = getStatusEvento();
  const vagas = getTotalVagas();

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Hero Section */}
      <div className="relative bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 overflow-hidden">
        {/* Banner Image Background */}
        {evento.bannerImagemUrl && (
          <div
            className="absolute inset-0 bg-cover bg-center"
            style={{ backgroundImage: `url(${evento.bannerImagemUrl})` }}
          />
        )}
        {/* Overlay escuro sobre o banner */}
        <div className="absolute inset-0 bg-slate-900/70" />
        {/* Background Pattern (só aparece sem banner) */}
        {!evento.bannerImagemUrl && (
          <div className="absolute inset-0 opacity-10">
            <div className="absolute top-0 right-0 w-96 h-96 bg-[#ed7424] rounded-full blur-[150px]" />
            <div className="absolute bottom-0 left-0 w-96 h-96 bg-[#ed7424] rounded-full blur-[150px]" />
          </div>
        )}

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
            {/* Info */}
            <div className="flex-1">
              <Link
                href="/"
                className="inline-flex items-center gap-2 text-slate-400 hover:text-white mb-6 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Voltar para eventos
              </Link>

              {statusEvento && (
                <span className={`inline-flex items-center gap-2 px-3 py-1 ${statusEvento.color} text-white text-sm font-semibold rounded-full mb-4`}>
                  <span className="w-2 h-2 bg-white rounded-full animate-pulse" />
                  {statusEvento.label}
                </span>
              )}

              <h1 className="text-4xl lg:text-5xl font-extrabold text-white mb-4">
                {evento.titulo}
              </h1>

              <div className="flex flex-wrap items-center gap-6 text-slate-300 mb-6">
                <div className="flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-[#ed7424]" />
                  <span className="capitalize">{dateInfo.diaSemana}, {dateInfo.completa}</span>
                </div>
                {evento.horarioLargada && (
                  <div className="flex items-center gap-2">
                    <Clock className="w-5 h-5 text-[#ed7424]" />
                    <span>Largada às {evento.horarioLargada}</span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-[#ed7424]" />
                  <span>{evento.cidade}/{evento.estado}</span>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <button className="p-3 bg-white/10 hover:bg-white/20 rounded-xl transition-colors">
                  <Share2 className="w-5 h-5 text-white" />
                </button>
                <button className="p-3 bg-white/10 hover:bg-white/20 rounded-xl transition-colors">
                  <Heart className="w-5 h-5 text-white" />
                </button>
              </div>
            </div>

            {/* Card de Inscrição */}
            <div className="lg:w-96">
              <div className="bg-white rounded-3xl shadow-2xl overflow-hidden">
                {/* Data destaque */}
                <div className="bg-gradient-to-r from-[#ed7424] to-[#de5a1a] p-6 text-center">
                  <div className="text-6xl font-extrabold text-white">{dateInfo.dia}</div>
                  <div className="text-xl font-bold text-white/90 uppercase">{dateInfo.mesLongo}</div>
                  <div className="text-white/70">{dateInfo.ano}</div>
                </div>

                <div className="p-6 space-y-4">
                  {/* Preço */}
                  {loteAtivo ? (
                    <div className="text-center">
                      <p className="text-sm text-slate-500 mb-1">{loteAtivo.nome}</p>
                      <p className="text-4xl font-extrabold text-slate-900">
                        {formatCurrency(loteAtivo.valor)}
                      </p>
                      {loteAtivo.valorPcd && (
                        <p className="text-sm text-emerald-600 mt-1">
                          PCD: {formatCurrency(loteAtivo.valorPcd)}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="text-center">
                      <p className="text-slate-500">Nenhum lote disponível</p>
                    </div>
                  )}

                  {/* Vagas */}
                  {vagas.total > 0 && (
                    <div className="bg-slate-50 rounded-xl p-4">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm text-slate-500">Vagas</span>
                        <span className="text-sm font-semibold text-slate-900">
                          {vagas.ocupadas}/{vagas.total}
                        </span>
                      </div>
                      <div className="w-full bg-slate-200 rounded-full h-2">
                        <div
                          className="bg-gradient-to-r from-[#ed7424] to-[#de5a1a] h-2 rounded-full transition-all"
                          style={{ width: `${Math.min((vagas.ocupadas / vagas.total) * 100, 100)}%` }}
                        />
                      </div>
                      <p className="text-xs text-slate-400 mt-2">
                        {vagas.total - vagas.ocupadas} vagas restantes
                      </p>
                    </div>
                  )}

                  {/* Botão de Inscrição */}
                  {statusEvento?.canRegister && loteAtivo ? (
                    <Link
                      href={`/eventos/${evento.slug}/inscricao`}
                      className="w-full inline-flex items-center justify-center gap-2 px-6 py-4 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-bold text-lg rounded-xl shadow-lg shadow-orange-500/30 hover:shadow-orange-500/50 transition-all hover:-translate-y-0.5"
                    >
                      <Ticket className="w-6 h-6" />
                      Inscrever-se Agora
                    </Link>
                  ) : (
                    <button
                      disabled
                      className="w-full inline-flex items-center justify-center gap-2 px-6 py-4 bg-slate-200 text-slate-500 font-bold text-lg rounded-xl cursor-not-allowed"
                    >
                      {statusEvento?.label || "Inscrições Encerradas"}
                    </button>
                  )}

                  {/* Info extra */}
                  <div className="flex items-center justify-center gap-4 text-sm text-slate-500 pt-2">
                    {evento.possuiKit && (
                      <div className="flex items-center gap-1">
                        <CheckCircle className="w-4 h-4 text-emerald-500" />
                        <span>Kit incluso</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Tabs */}
        <div className="flex gap-2 mb-8 overflow-x-auto pb-2">
          {[
            { id: "info", label: "Informações", icon: Info },
            { id: "categorias", label: "Categorias", icon: Trophy },
            { id: "regulamento", label: "Regulamento", icon: AlertCircle },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as typeof activeTab)}
                className={`inline-flex items-center gap-2 px-6 py-3 rounded-xl font-semibold transition-all whitespace-nowrap ${
                  activeTab === tab.id
                    ? "bg-[#ed7424] text-white shadow-lg shadow-orange-500/30"
                    : "bg-white text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Icon className="w-5 h-5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-8">
            {activeTab === "info" && (
              <>
                {/* Descrição */}
                <div className="bg-white rounded-2xl p-6 border border-slate-100">
                  <h2 className="text-xl font-bold text-slate-900 mb-4">Sobre o Evento</h2>
                  <div className="prose prose-slate max-w-none">
                    <p className="text-slate-600 whitespace-pre-line">{evento.descricao}</p>
                  </div>
                </div>

                {/* Local */}
                <div className="bg-white rounded-2xl p-6 border border-slate-100">
                  <h2 className="text-xl font-bold text-slate-900 mb-4">Local do Evento</h2>
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-orange-50 rounded-xl flex items-center justify-center flex-shrink-0">
                      <MapPin className="w-6 h-6 text-[#ed7424]" />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900">{evento.localNome}</p>
                      <p className="text-slate-500">{evento.endereco}</p>
                      <p className="text-slate-500">{evento.cidade}/{evento.estado}</p>
                    </div>
                  </div>
                </div>

                {/* Kit */}
                {evento.possuiKit && (evento.descricaoKit || evento.kitImagemUrl) && (
                  <div className="bg-white rounded-2xl p-6 border border-slate-100">
                    <h2 className="text-xl font-bold text-slate-900 mb-4">Kit do Atleta</h2>
                    {evento.kitImagemUrl && (
                      <div className="mb-4 rounded-xl overflow-hidden">
                        <img
                          src={evento.kitImagemUrl}
                          alt="Kit do atleta"
                          className="w-full object-cover max-h-64"
                        />
                      </div>
                    )}
                    {evento.descricaoKit && (
                      <p className="text-slate-600 whitespace-pre-line">{evento.descricaoKit}</p>
                    )}
                    {evento.tamanhosDisponiveis.length > 0 && (
                      <div className="mt-4">
                        <p className="text-sm text-slate-500 mb-2">Tamanhos disponíveis:</p>
                        <div className="flex flex-wrap gap-2">
                          {evento.tamanhosDisponiveis.map((tamanho) => (
                            <span
                              key={tamanho}
                              className="px-3 py-1 bg-slate-100 text-slate-700 rounded-lg text-sm font-medium"
                            >
                              {tamanho}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {activeTab === "categorias" && (
              <div className="space-y-4">
                {evento.categorias.length === 0 ? (
                  <div className="bg-white rounded-2xl p-8 border border-slate-100 text-center">
                    <Trophy className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                    <p className="text-slate-500">Nenhuma categoria cadastrada</p>
                  </div>
                ) : (
                  evento.categorias.map((categoria) => {
                    const vagasRestantes = categoria.vagasTotal
                      ? categoria.vagasTotal - categoria.vagasOcupadas
                      : null;
                    const esgotada = categoria.vagasTotal
                      ? categoria.vagasOcupadas >= categoria.vagasTotal
                      : false;

                    return (
                      <div
                        key={categoria.id}
                        className={`bg-white rounded-2xl p-6 border ${esgotada ? "border-red-200 bg-red-50/50" : "border-slate-100"}`}
                      >
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-3 mb-2">
                              <h3 className="text-lg font-bold text-slate-900">{categoria.nome}</h3>
                              <span className="px-3 py-1 bg-[#ed7424]/10 text-[#ed7424] rounded-full text-sm font-semibold">
                                {categoria.distancia}
                              </span>
                              {esgotada && (
                                <span className="px-3 py-1 bg-red-100 text-red-600 rounded-full text-sm font-semibold">
                                  Esgotado
                                </span>
                              )}
                            </div>
                            {categoria.descricao && (
                              <p className="text-slate-500 mb-3">{categoria.descricao}</p>
                            )}
                            <div className="flex flex-wrap gap-4 text-sm text-slate-500">
                              <span className="flex items-center gap-1">
                                <Users className="w-4 h-4" />
                                {categoria.genero}
                              </span>
                              {categoria.idadeMinima && (
                                <span>Idade mín: {categoria.idadeMinima} anos</span>
                              )}
                              {categoria.idadeMaxima && (
                                <span>Idade máx: {categoria.idadeMaxima} anos</span>
                              )}
                            </div>
                          </div>
                          {vagasRestantes !== null && (
                            <div className="text-right">
                              <p className="text-2xl font-bold text-slate-900">{vagasRestantes}</p>
                              <p className="text-sm text-slate-500">vagas restantes</p>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {activeTab === "regulamento" && (
              <div className="bg-white rounded-2xl p-6 border border-slate-100">
                <h2 className="text-xl font-bold text-slate-900 mb-4">Regulamento</h2>
                <div className="prose prose-slate max-w-none">
                  <p className="text-slate-600 whitespace-pre-line">{evento.regulamento}</p>
                </div>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Lotes */}
            <div className="bg-white rounded-2xl p-6 border border-slate-100">
              <h3 className="text-lg font-bold text-slate-900 mb-4">Lotes</h3>
              <div className="space-y-3">
                {evento.lotes.length === 0 ? (
                  <p className="text-slate-500 text-sm">Nenhum lote cadastrado</p>
                ) : (
                  evento.lotes.map((lote) => {
                    const agora = new Date();
                    const inicio = new Date(lote.dataInicio);
                    const fim = new Date(lote.dataFim);
                    const ativo = lote.status === "ATIVO" && agora >= inicio && agora <= fim;
                    const esgotado = lote.quantidadeTotal
                      ? lote.quantidadeVendida >= lote.quantidadeTotal
                      : false;
                    const futuro = agora < inicio;

                    return (
                      <div
                        key={lote.id}
                        className={`p-4 rounded-xl border-2 ${
                          ativo && !esgotado
                            ? "border-[#ed7424] bg-orange-50"
                            : "border-slate-200 bg-slate-50"
                        }`}
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-semibold text-slate-900">{lote.nome}</span>
                          {ativo && !esgotado && (
                            <span className="px-2 py-0.5 bg-[#ed7424] text-white text-xs font-bold rounded-full">
                              ATIVO
                            </span>
                          )}
                          {esgotado && (
                            <span className="px-2 py-0.5 bg-red-500 text-white text-xs font-bold rounded-full">
                              ESGOTADO
                            </span>
                          )}
                          {futuro && (
                            <span className="px-2 py-0.5 bg-blue-500 text-white text-xs font-bold rounded-full">
                              EM BREVE
                            </span>
                          )}
                        </div>
                        <p className="text-2xl font-bold text-slate-900">{formatCurrency(lote.valor)}</p>
                        <p className="text-xs text-slate-500 mt-1">
                          {formatDate(lote.dataInicio).completa} até {formatDate(lote.dataFim).completa}
                        </p>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Observações */}
            {evento.observacoes && (
              <div className="bg-yellow-50 rounded-2xl p-6 border border-yellow-200">
                <h3 className="text-lg font-bold text-yellow-800 mb-2 flex items-center gap-2">
                  <AlertCircle className="w-5 h-5" />
                  Observações
                </h3>
                <p className="text-yellow-700 text-sm whitespace-pre-line">{evento.observacoes}</p>
              </div>
            )}

            {/* Contato */}
            {evento.contatoEvento && (
              <div className="bg-white rounded-2xl p-6 border border-slate-100">
                <h3 className="text-lg font-bold text-slate-900 mb-2">Contato</h3>
                <p className="text-slate-600">{evento.contatoEvento}</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
