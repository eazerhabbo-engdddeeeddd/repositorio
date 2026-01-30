"use client";

import { useState } from "react";
import { Search, MapPin, Calendar, ChevronDown } from "lucide-react";

export default function SearchFilter() {
  const [filters, setFilters] = useState({
    busca: "",
    estado: "",
    dataInicio: "",
    dataFim: "",
  });
  const [inscricoesAbertas, setInscricoesAbertas] = useState(true);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const handleClear = () => {
    setFilters({ busca: "", estado: "", dataInicio: "", dataFim: "" });
    setInscricoesAbertas(true);
  };

  return (
    <section id="eventos" className="relative z-20 -mt-48 pb-4 overflow-visible">
      <div className="container-custom overflow-visible">
        {/* Search Card */}
        <div className="bg-white rounded-3xl shadow-[0_4px_6px_-1px_rgba(0,0,0,0.05),0_10px_40px_-10px_rgba(0,0,0,0.1)] border border-slate-100 p-12 md:p-14 lg:p-16 overflow-visible">
          {/* Header */}
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-8 mb-12">
            <div className="flex items-center gap-5">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-[#ed7424] to-[#de5a1a] flex items-center justify-center shadow-lg shadow-orange-500/20">
                <Search className="w-7 h-7 text-white" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-slate-900" style={{ fontFamily: "var(--font-plus-jakarta), 'Plus Jakarta Sans', sans-serif" }}>
                  Encontre sua corrida
                </h2>
                <p className="text-slate-500 text-sm">
                  Filtre por nome, local ou data
                </p>
              </div>
            </div>

            {/* Toggle - Inscrições Abertas */}
            <button
              onClick={() => setInscricoesAbertas(!inscricoesAbertas)}
              className="inline-flex items-center gap-3 text-sm font-semibold text-slate-600 hover:text-slate-800 transition-colors"
            >
              <span className={`
                relative w-10 h-6 rounded-full transition-colors duration-200
                ${inscricoesAbertas ? "bg-emerald-500" : "bg-slate-300"}
              `}>
                <span className={`
                  absolute top-1 w-4 h-4 rounded-full bg-white shadow-sm transition-all duration-200
                  ${inscricoesAbertas ? "left-5" : "left-1"}
                `} />
              </span>
              <span>
                Apenas inscrições abertas
              </span>
            </button>
          </div>

          {/* Filters Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-10 gap-8 mb-12">
            {/* Busca */}
            <div className="lg:col-span-4">
              <label className="block text-sm font-medium text-gray-700 mb-3 text-center">
                Buscar evento
              </label>
              <div className="relative h-12">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500" />
                <input
                  type="text"
                  name="busca"
                  value={filters.busca}
                  onChange={handleChange}
                  placeholder="Nome do evento ou cidade..."
                  className="w-full h-12 pl-11 pr-4 bg-white border border-gray-200 rounded-xl text-gray-900 placeholder:text-gray-400 text-center leading-normal hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#ed7424] focus:border-[#ed7424] transition-all duration-200"
                />
              </div>
            </div>

            {/* Estado */}
            <div className="lg:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-3 text-center">
                Estado
              </label>
              <div className="relative h-12">
                <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-500" />
                <select
                  name="estado"
                  value={filters.estado}
                  onChange={handleChange}
                  className="w-full h-12 pl-11 pr-11 bg-white border border-gray-200 rounded-xl text-gray-900 appearance-none cursor-pointer text-center leading-normal hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#ed7424] focus:border-[#ed7424] transition-all duration-200"
                >
                  <option value="">Todos os estados</option>
                  <option value="DF">DF</option>
                  <option value="GO">GO</option>
                  <option value="MG">MG</option>
                  <option value="SP">SP</option>
                  <option value="RJ">RJ</option>
                </select>
                <ChevronDown className="absolute right-4 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400 pointer-events-none" />
              </div>
            </div>

            {/* Data Início */}
            <div className="lg:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-3 text-center">
                Data início
              </label>
              <div className="relative h-12 flex items-center">
                <div className="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none">
                  <Calendar className="h-5 w-5 text-gray-500" />
                </div>
                <div className="absolute inset-y-0 right-0 flex items-center pr-4 pointer-events-none">
                  <Calendar className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  type="date"
                  name="dataInicio"
                  value={filters.dataInicio}
                  onChange={handleChange}
                  className="date-input w-full h-12 py-0 pl-11 pr-11 bg-white border border-gray-200 rounded-xl text-center text-gray-900 leading-none hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#ed7424] focus:border-[#ed7424] transition-all duration-200"
                />
              </div>
            </div>

            {/* Data Fim */}
            <div className="lg:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-3 text-center">
                Data fim
              </label>
              <div className="relative h-12 flex items-center">
                <div className="absolute inset-y-0 left-0 flex items-center pl-4 pointer-events-none">
                  <Calendar className="h-5 w-5 text-gray-500" />
                </div>
                <div className="absolute inset-y-0 right-0 flex items-center pr-4 pointer-events-none">
                  <Calendar className="h-5 w-5 text-gray-400" />
                </div>
                <input
                  type="date"
                  name="dataFim"
                  value={filters.dataFim}
                  onChange={handleChange}
                  className="date-input w-full h-12 py-0 pl-11 pr-11 bg-white border border-gray-200 rounded-xl text-center text-gray-900 leading-none hover:border-gray-300 focus:outline-none focus:ring-2 focus:ring-[#ed7424] focus:border-[#ed7424] transition-all duration-200"
                />
              </div>
            </div>
          </div>

          {/* Actions Row */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-8 pt-12 border-t border-slate-100">
            <div className="flex items-center gap-3 text-sm text-slate-500">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>Mostrando <strong className="text-slate-700">12 eventos</strong> disponíveis</span>
            </div>

            <div className="flex items-center gap-4">
              <button
                onClick={handleClear}
                className="h-12 px-6 text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl font-semibold text-sm transition-all duration-200"
              >
                Limpar filtros
              </button>
              <button
                className="h-12 px-10 bg-gradient-to-r from-[#ed7424] to-[#de5a1a] text-white font-semibold text-sm rounded-xl shadow-lg shadow-orange-500/25 hover:shadow-orange-500/40 transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap min-w-[160px]"
              >
                Buscar eventos
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
