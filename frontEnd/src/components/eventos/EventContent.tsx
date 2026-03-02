import { useState } from "react";
import { Info, AlertCircle, MapPin, Users, Trophy, ScrollText, X } from "lucide-react";

interface TamanhoItem {
    id: string;
    nome: string;
    ordem: number;
}

interface ItemKit {
    id: string;
    nome: string;
    descricao: string | null;
    temTamanhos: boolean;
    tamanhos: TamanhoItem[];
}

interface KitGrupo {
    id: string;
    nome: string;
    itens: ItemKit[];
}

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

interface EventContentProps {
    descricao: string;
    regulamento: string;
    localNome: string;
    endereco: string;
    cidade: string;
    estado: string;
    percursoVideoUrl?: string | null;
    kitImagemUrl: string | null;
    descricaoKit: string | null;
    tamanhosDisponiveis: string[];
    kits: KitGrupo[];
    categorias: Categoria[];
    observacoes: string | null;
    contatoEvento: string | null;
}

export function EventContent({
    descricao,
    regulamento,
    localNome,
    endereco,
    cidade,
    estado,
    percursoVideoUrl,
    kitImagemUrl,
    descricaoKit,
    tamanhosDisponiveis,
    kits,
    categorias,
    observacoes,
    contatoEvento,
}: EventContentProps) {
    const [activeTab, setActiveTab] = useState<"info" | "categorias">("info");
    const [showRegulamento, setShowRegulamento] = useState(false);

    return (
        <div className="space-y-8">
            {/* Modal de Regulamento */}
            {showRegulamento && (
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
                    onClick={() => setShowRegulamento(false)}
                >
                    <div
                        className="relative bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[80vh] flex flex-col"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between p-6 border-b border-slate-100">
                            <h3 className="text-xl font-bold text-slate-900 flex items-center gap-2">
                                <ScrollText className="w-5 h-5 text-[#ed7424]" />
                                Regulamento Oficial
                            </h3>
                            <button
                                onClick={() => setShowRegulamento(false)}
                                className="p-2 rounded-xl hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="overflow-y-auto p-6 md:p-8">
                            <div className="prose prose-slate max-w-none text-slate-600">
                                <p className="whitespace-pre-line">{regulamento}</p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Modern Segmented Control Tabs */}
            <div className="bg-slate-100/80 p-1.5 rounded-2xl flex w-full">
                {[
                    { id: "info", label: "Informações", icon: Info },
                    { id: "categorias", label: "Categorias", icon: Trophy },
                ].map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id as typeof activeTab)}
                            className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-2.5 sm:px-4 sm:py-3 md:px-6 rounded-xl text-xs sm:text-sm font-bold transition-all duration-300 whitespace-nowrap ${isActive
                                ? "bg-white text-slate-900 shadow-md shadow-slate-200"
                                : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"
                                }`}
                        >
                            <Icon className={`hidden sm:block w-4 h-4 ${isActive ? 'text-[#ed7424]' : 'text-slate-400'}`} />
                            {tab.label}
                        </button>
                    );
                })}
            </div>

            {/* Tab Panels with explicit fade-in animation could be added here */}
            <div className="min-h-[400px]">

                {/* === INFO TAB === */}
                {activeTab === "info" && (
                    <div className="space-y-8 animate-enter">
                        {/* Description Card */}
                        <section className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-100">
                            <h3 className="text-xl font-bold text-slate-900 mb-4 flex items-center gap-2">
                                Sobre o Evento
                                <span className="w-full h-px bg-slate-100 flex-1 ml-4" />
                            </h3>
                            <div className="prose prose-slate prose-lg max-w-none text-slate-600 leading-relaxed">
                                <p className="whitespace-pre-line">{descricao}</p>
                            </div>
                            {regulamento && (
                                <button
                                    onClick={() => setShowRegulamento(true)}
                                    className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white text-sm font-semibold rounded-xl shadow-sm hover:shadow-md hover:brightness-105 transition-all"
                                >
                                    <ScrollText className="w-4 h-4" />
                                    Ler Regulamento
                                </button>
                            )}
                        </section>

                        {/* Location Card */}
                        <section className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-100">
                            <h3 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-2">
                                Percurso e Localização
                                <span className="w-full h-px bg-slate-100 flex-1 ml-4" />
                            </h3>

                            <div className="flex flex-col md:flex-row gap-6">
                                {/* Vídeo do percurso ou placeholder */}
                                {percursoVideoUrl ? (
                                    <div className="w-full md:w-2/5 rounded-2xl overflow-hidden bg-slate-900 flex-shrink-0">
                                        <video
                                            src={percursoVideoUrl}
                                            controls
                                            className="w-full h-full object-cover"
                                            style={{ aspectRatio: '16/9' }}
                                        />
                                    </div>
                                ) : (
                                    <div className="w-full md:w-2/5 flex-shrink-0 aspect-video bg-slate-100 rounded-2xl flex items-center justify-center border border-slate-200 overflow-hidden relative group">
                                        <MapPin className="w-10 h-10 text-slate-300 group-hover:scale-110 transition-transform duration-500" />
                                        <div className="absolute inset-0 bg-slate-900/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                                    </div>
                                )}

                                <div className="flex-1 flex flex-col justify-center">
                                    <h4 className="text-xl font-bold text-slate-900 mb-2">{localNome}</h4>
                                    <p className="text-slate-600 text-lg mb-1">{endereco}</p>
                                    <p className="text-slate-500 font-medium">{cidade} - {estado}</p>

                                    <button className="mt-6 inline-flex self-start items-center gap-2 text-[#ed7424] font-semibold hover:underline decoration-2 underline-offset-4">
                                        Ver no mapa <span className="text-lg">↗</span>
                                    </button>
                                </div>
                            </div>
                        </section>

                        {/* Kit Section */}
                        {(kitImagemUrl || descricaoKit || kits.length > 0) && (
                            <section className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-100">
                                <h3 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-2">
                                    Kit do Atleta
                                    <span className="w-full h-px bg-slate-100 flex-1 ml-4" />
                                </h3>

                                {/* Imagem do kit */}
                                {kitImagemUrl && (
                                    <div className="rounded-2xl overflow-hidden bg-slate-50 border border-slate-100 mb-6 group">
                                        <img
                                            src={kitImagemUrl}
                                            alt="Kit do evento"
                                            className="w-full object-contain transition-transform duration-700 group-hover:scale-105"
                                        />
                                    </div>
                                )}

                                {/* Descrição geral do kit */}
                                {descricaoKit && (
                                    <p className="text-slate-600 whitespace-pre-line mb-6">{descricaoKit}</p>
                                )}

                            </section>
                        )}

                        {/* Observações */}
                        {observacoes && (
                            <div className="bg-amber-50 rounded-2xl p-6 border border-amber-100 flex gap-4">
                                <div className="shrink-0">
                                    <AlertCircle className="w-6 h-6 text-amber-500" />
                                </div>
                                <div>
                                    <h4 className="font-bold text-amber-800 mb-2">Observações Importantes</h4>
                                    <p className="text-amber-700/80 text-sm whitespace-pre-line">{observacoes}</p>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* === CATEGORIAS TAB === */}
                {activeTab === "categorias" && (
                    <div className="space-y-4 animate-enter">
                        {categorias.length === 0 ? (
                            <div className="text-center py-12 bg-slate-50 rounded-3xl border border-slate-100 border-dashed">
                                <Trophy className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                                <h3 className="text-lg font-semibold text-slate-900">Nenhuma categoria encontrada</h3>
                                <p className="text-slate-500">As categorias deste evento ainda não foram cadastradas.</p>
                            </div>
                        ) : (
                            categorias.map((cat) => {
                                const vagasRestantes = cat.vagasTotal ? cat.vagasTotal - cat.vagasOcupadas : null;
                                const esgotada = cat.vagasTotal ? cat.vagasOcupadas >= cat.vagasTotal : false;

                                return (
                                    <div
                                        key={cat.id}
                                        className={`group bg-white rounded-2xl p-6 border transition-all duration-300 hover:shadow-lg ${esgotada ? 'border-red-100 bg-red-50/10 opacity-75' : 'border-slate-100 hover:border-orange-100'
                                            }`}
                                    >
                                        <div className="flex flex-col md:flex-row md:items-center gap-4 justify-between">
                                            <div className="flex-1">
                                                <div className="flex items-center gap-3 mb-2">
                                                    <span className={`px-2.5 py-1 rounded-md text-xs font-bold uppercase tracking-wider ${esgotada ? 'bg-red-100 text-red-600' : 'bg-slate-100 text-slate-600'}`}>
                                                        {cat.distancia}
                                                    </span>
                                                    <h3 className="text-lg font-bold text-slate-900">{cat.nome}</h3>
                                                </div>

                                                <p className="text-slate-500 text-sm mb-4 line-clamp-2">{cat.descricao || "Sem descrição adicional"}</p>

                                                <div className="flex items-center gap-4 text-sm text-slate-500 font-medium">
                                                    <span className="flex items-center gap-1.5 bg-slate-50 px-2 py-1 rounded-lg">
                                                        <Users className="w-4 h-4 text-slate-400" />
                                                        {cat.genero}
                                                    </span>
                                                    {(cat.idadeMinima || cat.idadeMaxima) && (
                                                        <span className="flex items-center gap-1.5 bg-slate-50 px-2 py-1 rounded-lg">
                                                            <span className="w-1.5 h-1.5 rounded-full bg-slate-300" />
                                                            {cat.idadeMinima ? `${cat.idadeMinima} anos min` : ''}
                                                            {cat.idadeMinima && cat.idadeMaxima ? ' - ' : ''}
                                                            {cat.idadeMaxima ? `${cat.idadeMaxima} anos máx` : ''}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Stats Right Side */}
                                            {vagasRestantes !== null && (
                                                <div className="md:text-right pt-4 md:pt-0 border-t md:border-t-0 border-slate-100 mt-4 md:mt-0">
                                                    {esgotada ? (
                                                        <span className="inline-flex items-center px-4 py-2 bg-red-100 text-red-700 font-bold rounded-xl text-sm">
                                                            Esgotado
                                                        </span>
                                                    ) : (
                                                        <div className="bg-emerald-50 px-4 py-2 rounded-xl text-emerald-700 border border-emerald-100">
                                                            <p className="text-xl font-bold">{vagasRestantes}</p>
                                                            <p className="text-xs font-medium uppercase tracking-wider opacity-80">Vagas Rest.</p>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })
                        )}
                    </div>
                )}

            </div>
        </div>
    );
}
