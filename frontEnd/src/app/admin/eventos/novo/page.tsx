"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Calendar,
  MapPin,
  FileText,
  Image,
  Settings,
  Save,
  Loader2,
} from "lucide-react";

export default function NovoEventoPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState("");
  const [etapa, setEtapa] = useState(1);

  // Dados do formulário
  const [formData, setFormData] = useState({
    // Informações básicas
    titulo: "",
    descricao: "",
    regulamento: "",
    // Data e horário
    dataEvento: "",
    horarioLargada: "",
    // Local
    localNome: "",
    endereco: "",
    cidade: "",
    estado: "",
    cep: "",
    // Configurações
    limiteInscricoes: "",
    idadeMinima: "16",
    idadeMaxima: "",
    permitePcd: true,
    permiteIdoso: true,
    // Kit
    possuiKit: true,
    descricaoKit: "",
    tamanhosDisponiveis: ["PP", "P", "M", "G", "GG"],
    // Retirada do kit
    localRetirada: "",
    dataRetiradaInicio: "",
    dataRetiradaFim: "",
    horarioRetirada: "",
    // Certificado
    emiteCertificado: true,
    // Contato
    contatoEvento: "",
    observacoes: "",
    // Status
    status: "RASCUNHO",
    destaque: false,
    // SEO
    metaTitle: "",
    metaDescription: "",
  });

  const estados = [
    "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA",
    "MT", "MS", "MG", "PA", "PB", "PR", "PE", "PI", "RJ", "RN",
    "RS", "RO", "RR", "SC", "SP", "SE", "TO"
  ];

  function handleChange(
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) {
    const { name, value, type } = e.target;
    const checked = (e.target as HTMLInputElement).checked;

    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErro("");

    try {
      const token = localStorage.getItem("token");

      // Preparar dados para envio
      const dadosEvento: any = {
        titulo: formData.titulo,
        descricao: formData.descricao,
        regulamento: formData.regulamento,
        dataEvento: new Date(formData.dataEvento).toISOString(),
        horarioLargada: formData.horarioLargada || undefined,
        localNome: formData.localNome,
        endereco: formData.endereco,
        cidade: formData.cidade,
        estado: formData.estado,
        cep: formData.cep || undefined,
        limiteInscricoes: formData.limiteInscricoes ? parseInt(formData.limiteInscricoes) : undefined,
        idadeMinima: parseInt(formData.idadeMinima),
        idadeMaxima: formData.idadeMaxima ? parseInt(formData.idadeMaxima) : undefined,
        permitePcd: formData.permitePcd,
        permiteIdoso: formData.permiteIdoso,
        possuiKit: formData.possuiKit,
        descricaoKit: formData.descricaoKit || undefined,
        tamanhosDisponiveis: formData.possuiKit ? formData.tamanhosDisponiveis : [],
        localRetirada: formData.localRetirada || undefined,
        dataRetiradaInicio: formData.dataRetiradaInicio ? new Date(formData.dataRetiradaInicio).toISOString() : undefined,
        dataRetiradaFim: formData.dataRetiradaFim ? new Date(formData.dataRetiradaFim).toISOString() : undefined,
        horarioRetirada: formData.horarioRetirada || undefined,
        emiteCertificado: formData.emiteCertificado,
        contatoEvento: formData.contatoEvento || undefined,
        observacoes: formData.observacoes || undefined,
        status: formData.status,
        destaque: formData.destaque,
        metaTitle: formData.metaTitle || undefined,
        metaDescription: formData.metaDescription || undefined,
      };

      const response = await fetch("http://localhost:4000/api/eventos", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(dadosEvento),
      });

      const data = await response.json();

      if (response.ok) {
        router.push("/admin/eventos");
      } else {
        setErro(data.error || "Erro ao criar evento");
      }
    } catch (error) {
      console.error("Erro ao criar evento:", error);
      setErro("Erro ao conectar com o servidor");
    } finally {
      setLoading(false);
    }
  }

  const etapas = [
    { numero: 1, titulo: "Informações Básicas", icon: FileText },
    { numero: 2, titulo: "Local e Data", icon: MapPin },
    { numero: 3, titulo: "Configurações", icon: Settings },
  ];

  return (
    <div className="max-w-4xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <Link
          href="/admin/eventos"
          className="inline-flex items-center gap-2 text-gray-400 hover:text-white mb-4 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar para eventos
        </Link>
        <h1 className="text-2xl font-bold text-white">Novo Evento</h1>
        <p className="text-gray-400 mt-1">Preencha as informações para criar um novo evento</p>
      </div>

      {/* Indicador de etapas */}
      <div className="flex items-center justify-between mb-8 bg-[#1a1a2e] rounded-2xl p-4">
        {etapas.map((e, index) => (
          <div
            key={e.numero}
            className="flex items-center"
          >
            <button
              onClick={() => setEtapa(e.numero)}
              className={`flex items-center gap-3 px-4 py-2 rounded-xl transition-colors ${
                etapa === e.numero
                  ? "bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white"
                  : etapa > e.numero
                  ? "bg-green-500/20 text-green-400"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              <e.icon className="w-5 h-5" />
              <span className="hidden sm:inline font-medium">{e.titulo}</span>
            </button>
            {index < etapas.length - 1 && (
              <div className={`w-8 sm:w-16 h-0.5 mx-2 ${etapa > e.numero ? "bg-green-500" : "bg-[#2d2d44]"}`} />
            )}
          </div>
        ))}
      </div>

      {/* Erro */}
      {erro && (
        <div className="mb-6 p-4 bg-red-500/20 border border-red-500/50 rounded-xl text-red-400">
          {erro}
        </div>
      )}

      {/* Formulário */}
      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Etapa 1: Informações Básicas */}
        {etapa === 1 && (
          <div className="bg-[#1a1a2e] rounded-2xl p-6 space-y-6">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <FileText className="w-5 h-5 text-[#ed7424]" />
              Informações Básicas
            </h2>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Título do Evento *
              </label>
              <input
                type="text"
                name="titulo"
                value={formData.titulo}
                onChange={handleChange}
                required
                placeholder="Ex: Corrida de Natal 2025"
                className="w-full px-4 py-3 bg-[#0f0f1a] border border-[#2d2d44] rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-[#ed7424]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Descrição *
              </label>
              <textarea
                name="descricao"
                value={formData.descricao}
                onChange={handleChange}
                required
                rows={4}
                placeholder="Descreva o evento..."
                className="w-full px-4 py-3 bg-[#0f0f1a] border border-[#2d2d44] rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-[#ed7424] resize-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Regulamento *
              </label>
              <textarea
                name="regulamento"
                value={formData.regulamento}
                onChange={handleChange}
                required
                rows={6}
                placeholder="Regulamento completo do evento..."
                className="w-full px-4 py-3 bg-[#0f0f1a] border border-[#2d2d44] rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-[#ed7424] resize-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Contato do Evento
              </label>
              <input
                type="text"
                name="contatoEvento"
                value={formData.contatoEvento}
                onChange={handleChange}
                placeholder="(11) 99999-9999"
                className="w-full px-4 py-3 bg-[#0f0f1a] border border-[#2d2d44] rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-[#ed7424]"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setEtapa(2)}
                className="px-6 py-3 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold rounded-xl hover:opacity-90 transition-opacity"
              >
                Próximo
              </button>
            </div>
          </div>
        )}

        {/* Etapa 2: Local e Data */}
        {etapa === 2 && (
          <div className="bg-[#1a1a2e] rounded-2xl p-6 space-y-6">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <MapPin className="w-5 h-5 text-[#ed7424]" />
              Local e Data
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Data do Evento *
                </label>
                <input
                  type="date"
                  name="dataEvento"
                  value={formData.dataEvento}
                  onChange={handleChange}
                  required
                  className="w-full px-4 py-3 bg-[#0f0f1a] border border-[#2d2d44] rounded-xl text-white focus:outline-none focus:border-[#ed7424]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Horário da Largada
                </label>
                <input
                  type="time"
                  name="horarioLargada"
                  value={formData.horarioLargada}
                  onChange={handleChange}
                  className="w-full px-4 py-3 bg-[#0f0f1a] border border-[#2d2d44] rounded-xl text-white focus:outline-none focus:border-[#ed7424]"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Nome do Local *
              </label>
              <input
                type="text"
                name="localNome"
                value={formData.localNome}
                onChange={handleChange}
                required
                placeholder="Ex: Parque Ibirapuera"
                className="w-full px-4 py-3 bg-[#0f0f1a] border border-[#2d2d44] rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-[#ed7424]"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Endereço *
              </label>
              <input
                type="text"
                name="endereco"
                value={formData.endereco}
                onChange={handleChange}
                required
                placeholder="Ex: Av. Pedro Alvares Cabral, s/n"
                className="w-full px-4 py-3 bg-[#0f0f1a] border border-[#2d2d44] rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-[#ed7424]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Cidade *
                </label>
                <input
                  type="text"
                  name="cidade"
                  value={formData.cidade}
                  onChange={handleChange}
                  required
                  placeholder="São Paulo"
                  className="w-full px-4 py-3 bg-[#0f0f1a] border border-[#2d2d44] rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-[#ed7424]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Estado *
                </label>
                <select
                  name="estado"
                  value={formData.estado}
                  onChange={handleChange}
                  required
                  className="w-full px-4 py-3 bg-[#0f0f1a] border border-[#2d2d44] rounded-xl text-white focus:outline-none focus:border-[#ed7424]"
                >
                  <option value="">Selecione</option>
                  {estados.map((uf) => (
                    <option key={uf} value={uf}>
                      {uf}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  CEP
                </label>
                <input
                  type="text"
                  name="cep"
                  value={formData.cep}
                  onChange={handleChange}
                  placeholder="00000-000"
                  className="w-full px-4 py-3 bg-[#0f0f1a] border border-[#2d2d44] rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-[#ed7424]"
                />
              </div>
            </div>

            <div className="flex justify-between">
              <button
                type="button"
                onClick={() => setEtapa(1)}
                className="px-6 py-3 bg-[#2d2d44] text-white font-semibold rounded-xl hover:bg-[#3d3d54] transition-colors"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={() => setEtapa(3)}
                className="px-6 py-3 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold rounded-xl hover:opacity-90 transition-opacity"
              >
                Próximo
              </button>
            </div>
          </div>
        )}

        {/* Etapa 3: Configurações */}
        {etapa === 3 && (
          <div className="bg-[#1a1a2e] rounded-2xl p-6 space-y-6">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
              <Settings className="w-5 h-5 text-[#ed7424]" />
              Configurações
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Limite de Inscrições
                </label>
                <input
                  type="number"
                  name="limiteInscricoes"
                  value={formData.limiteInscricoes}
                  onChange={handleChange}
                  min="0"
                  placeholder="Sem limite"
                  className="w-full px-4 py-3 bg-[#0f0f1a] border border-[#2d2d44] rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-[#ed7424]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Idade Mínima
                </label>
                <input
                  type="number"
                  name="idadeMinima"
                  value={formData.idadeMinima}
                  onChange={handleChange}
                  min="0"
                  className="w-full px-4 py-3 bg-[#0f0f1a] border border-[#2d2d44] rounded-xl text-white focus:outline-none focus:border-[#ed7424]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Idade Máxima
                </label>
                <input
                  type="number"
                  name="idadeMaxima"
                  value={formData.idadeMaxima}
                  onChange={handleChange}
                  min="0"
                  placeholder="Sem limite"
                  className="w-full px-4 py-3 bg-[#0f0f1a] border border-[#2d2d44] rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-[#ed7424]"
                />
              </div>
            </div>

            {/* Checkboxes */}
            <div className="space-y-3">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  name="permitePcd"
                  checked={formData.permitePcd}
                  onChange={handleChange}
                  className="w-5 h-5 rounded border-[#2d2d44] bg-[#0f0f1a] text-[#ed7424] focus:ring-[#ed7424]"
                />
                <span className="text-gray-300">Permite inscrição de PCD</span>
              </label>

              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  name="permiteIdoso"
                  checked={formData.permiteIdoso}
                  onChange={handleChange}
                  className="w-5 h-5 rounded border-[#2d2d44] bg-[#0f0f1a] text-[#ed7424] focus:ring-[#ed7424]"
                />
                <span className="text-gray-300">Permite inscrição de idosos (60+)</span>
              </label>

              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  name="possuiKit"
                  checked={formData.possuiKit}
                  onChange={handleChange}
                  className="w-5 h-5 rounded border-[#2d2d44] bg-[#0f0f1a] text-[#ed7424] focus:ring-[#ed7424]"
                />
                <span className="text-gray-300">Possui kit para os participantes</span>
              </label>

              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  name="emiteCertificado"
                  checked={formData.emiteCertificado}
                  onChange={handleChange}
                  className="w-5 h-5 rounded border-[#2d2d44] bg-[#0f0f1a] text-[#ed7424] focus:ring-[#ed7424]"
                />
                <span className="text-gray-300">Emite certificado de participação</span>
              </label>

              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  name="destaque"
                  checked={formData.destaque}
                  onChange={handleChange}
                  className="w-5 h-5 rounded border-[#2d2d44] bg-[#0f0f1a] text-[#ed7424] focus:ring-[#ed7424]"
                />
                <span className="text-gray-300">Destacar evento na página inicial</span>
              </label>
            </div>

            {/* Kit info */}
            {formData.possuiKit && (
              <div className="space-y-4 p-4 bg-[#0f0f1a] rounded-xl">
                <h3 className="text-sm font-medium text-gray-300">Informações do Kit</h3>

                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-2">
                    Descrição do Kit
                  </label>
                  <input
                    type="text"
                    name="descricaoKit"
                    value={formData.descricaoKit}
                    onChange={handleChange}
                    placeholder="Ex: Camiseta + Medalha + Sacola"
                    className="w-full px-4 py-3 bg-[#1a1a2e] border border-[#2d2d44] rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-2">
                    Local de Retirada
                  </label>
                  <input
                    type="text"
                    name="localRetirada"
                    value={formData.localRetirada}
                    onChange={handleChange}
                    placeholder="Ex: Ginásio Municipal"
                    className="w-full px-4 py-3 bg-[#1a1a2e] border border-[#2d2d44] rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-400 mb-2">
                      Data Início Retirada
                    </label>
                    <input
                      type="date"
                      name="dataRetiradaInicio"
                      value={formData.dataRetiradaInicio}
                      onChange={handleChange}
                      className="w-full px-4 py-3 bg-[#1a1a2e] border border-[#2d2d44] rounded-xl text-white focus:outline-none focus:border-[#ed7424]"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-400 mb-2">
                      Data Fim Retirada
                    </label>
                    <input
                      type="date"
                      name="dataRetiradaFim"
                      value={formData.dataRetiradaFim}
                      onChange={handleChange}
                      className="w-full px-4 py-3 bg-[#1a1a2e] border border-[#2d2d44] rounded-xl text-white focus:outline-none focus:border-[#ed7424]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-400 mb-2">
                    Horário de Retirada
                  </label>
                  <input
                    type="text"
                    name="horarioRetirada"
                    value={formData.horarioRetirada}
                    onChange={handleChange}
                    placeholder="Ex: 09:00 às 18:00"
                    className="w-full px-4 py-3 bg-[#1a1a2e] border border-[#2d2d44] rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-[#ed7424]"
                  />
                </div>
              </div>
            )}

            {/* Status */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Status do Evento
              </label>
              <select
                name="status"
                value={formData.status}
                onChange={handleChange}
                className="w-full px-4 py-3 bg-[#0f0f1a] border border-[#2d2d44] rounded-xl text-white focus:outline-none focus:border-[#ed7424]"
              >
                <option value="RASCUNHO">Rascunho</option>
                <option value="PUBLICADO">Publicado</option>
                <option value="INSCRICOES_ABERTAS">Inscrições Abertas</option>
              </select>
            </div>

            {/* Observações */}
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">
                Observações
              </label>
              <textarea
                name="observacoes"
                value={formData.observacoes}
                onChange={handleChange}
                rows={3}
                placeholder="Observações adicionais..."
                className="w-full px-4 py-3 bg-[#0f0f1a] border border-[#2d2d44] rounded-xl text-white placeholder-gray-500 focus:outline-none focus:border-[#ed7424] resize-none"
              />
            </div>

            <div className="flex justify-between">
              <button
                type="button"
                onClick={() => setEtapa(2)}
                className="px-6 py-3 bg-[#2d2d44] text-white font-semibold rounded-xl hover:bg-[#3d3d54] transition-colors"
              >
                Voltar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Criando...
                  </>
                ) : (
                  <>
                    <Save className="w-5 h-5" />
                    Criar Evento
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
