import { useState } from "react";
import { Info, AlertCircle, MapPin, Users, Trophy } from "lucide-react";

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
    kitImagemUrl,
    descricaoKit,
    tamanhosDisponiveis,
    kits,
    categorias,
    observacoes,
    contatoEvento,
}: EventContentProps) {
    const [activeTab, setActiveTab] = useState<"info" | "categorias" | "regulamento">("info");

    return (
        <div className="space-y-8">
            {/* Modern Segmented Control Tabs */}
            <div className="bg-slate-100/80 p-1.5 rounded-2xl inline-flex w-full md:w-auto overflow-x-auto no-scrollbar">
                {[
                    { id: "info", label: "Informações", icon: Info },
                    { id: "categorias", label: "Categorias", icon: Trophy },
                    { id: "regulamento", label: "Regulamento", icon: AlertCircle },
                ].map((tab) => {
                    const Icon = tab.icon;
                    const isActive = activeTab === tab.id;
                    return (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id as typeof activeTab)}
                            className={`flex-1 md:flex-none flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-bold transition-all duration-300 whitespace-nowrap ${isActive
                                    ? "bg-white text-slate-900 shadow-md shadow-slate-200"
                                    : "text-slate-500 hover:text-slate-700 hover:bg-slate-200/50"
                                }`}
                        >
                            <Icon className={`w-4 h-4 ${isActive ? 'text-[#ed7424]' : 'text-slate-400'}`} />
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
                        </section>

                        {/* Location Card */}
                        <section className="bg-white rounded-3xl p-6 md:p-8 shadow-sm border border-slate-100">
                            <h3 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-2">
                                Localização
                                <span className="w-full h-px bg-slate-100 flex-1 ml-4" />
                            </h3>

                            <div className="flex flex-col md:flex-row gap-6">
                                {/* Map Placeholder or Visual */}
                                <div className="w-full md:w-1/3 aspect-video md:aspect-square bg-slate-100 rounded-2xl flex items-center justify-center border border-slate-200 overflow-hidden relative group">
                                    <MapPin className="w-10 h-10 text-slate-300 group-hover:scale-110 transition-transform duration-500" />
                                    {/* If you had a map image, it would go here */}
                                    <div className="absolute inset-0 bg-slate-900/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                                </div>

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
                                            className="w-full object-cover max-h-64 transition-transform duration-700 group-hover:scale-105"
                                        />
                                    </div>
                                )}

                                {/* Descrição geral do kit */}
                                {descricaoKit && (
                                    <p className="text-slate-600 whitespace-pre-line mb-6">{descricaoKit}</p>
                                )}

                                {/* Itens do kit (Camisa, Boné, etc.) */}
                                {kits.length > 0 && (
                                    <div className="space-y-5">
                                        {kits.map(kit =>
                                            kit.itens.map(item => (
                                                <div key={item.id} className="border-t border-slate-100 pt-4 first:border-t-0 first:pt-0">
                                                    <p className="font-semibold text-slate-900 mb-2">{item.nome}</p>
                                                    {item.descricao && (
                                                        <p className="text-sm text-slate-500 mb-2">{item.descricao}</p>
                                                    )}
                                                    {item.temTamanhos && item.tamanhos.length > 0 && (
                                                        <div className="flex flex-wrap gap-2 mt-1">
                                                            {item.tamanhos
                                                                .slice()
                                                                .sort((a, b) => a.ordem - b.ordem)
                                                                .map(t => (
                                                                    <span key={t.id} className="w-10 h-10 flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 font-bold text-sm bg-slate-50">
                                                                        {t.nome}
                                                                    </span>
                                                                ))}
                                                        </div>
                                                    )}
                                                </div>
                                            ))
                                        )}
                                    </div>
                                )}

                                {/* Fallback: tamanhos globais (se não tiver itens individuais) */}
                                {kits.length === 0 && tamanhosDisponiveis.length > 0 && (
                                    <div>
                                        <p className="text-sm font-bold text-slate-900 uppercase tracking-widest mb-3">Tamanhos</p>
                                        <div className="flex flex-wrap gap-2">
                                            {tamanhosDisponiveis.map(t => (
                                                <span key={t} className="w-10 h-10 flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 font-bold text-sm bg-slate-50">
                                                    {t}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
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

                {/* === REGULAMENTO TAB === */}
                {activeTab === "regulamento" && (
                    <div className="animate-enter bg-white rounded-3xl p-6 md:p-10 shadow-sm border border-slate-100">
                        <h3 className="text-xl font-bold text-slate-900 mb-6 flex items-center gap-2">
                            Regulamento Oficial
                            <span className="w-full h-px bg-slate-100 flex-1 ml-4" />
                        </h3>
                        <div className="prose prose-slate max-w-none text-slate-600">
                            <p className="whitespace-pre-line">{regulamento}</p>
                        </div>
                    </div>
                )}

            </div>
        </div>
    );
}
