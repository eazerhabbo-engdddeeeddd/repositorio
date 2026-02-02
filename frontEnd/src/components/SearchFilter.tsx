"use client";

import { useState } from "react";
import { Search, MapPin, ArrowRight } from "lucide-react";

export default function SearchFilter() {
  const [searchTerm, setSearchTerm] = useState("");

  return (
    // CAMADA EXTERNA: Espaçamento vertical para afastar da imagem (py-12)
    <section className="relative z-10 w-full h-[400px] px-4 py-12 flex justify-center bg-amber-400">
      
      {/* CONTAINER DO COMPONENTE:
          - max-w-4xl: Define a largura máxima (não deixa esticar na tela toda)
          - mx-auto: Centraliza o componente na página
      */}
      <div className="mx-auto w-full max-w-5xl">
        
        <div className="overflow-hidden rounded-full border border-white/10 bg-[#0f172a] shadow-2xl ring-1 ring-white/5 mt-24">
          <form
            onSubmit={(e) => e.preventDefault()}
            className="flex flex-col items-center md:flex-row md:h-20" 
            // h-20 define uma altura fixa robusta para Desktop
          >
            
            {/* 1. INPUT DE BUSCA */}
            <div className="relative flex h-16 w-full items-center md:h-full md:flex-1">
              <Search className="absolute left-6 h-5 w-5 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar evento..."
                className="h-full w-full bg-transparent pl-14 pr-4 text-white placeholder-slate-500 focus:outline-none"
              />
            </div>

            {/* DIVISÓRIA VERTICAL (Apenas Desktop) */}
            <div className="hidden h-10 w-px bg-white/10 md:block" />

            {/* 2. SELECT DE LOCALIZAÇÃO */}
            <div className="relative flex h-16 w-full items-center border-t border-white/10 md:h-full md:w-64 md:border-t-0">
              <MapPin className="absolute left-6 h-5 w-5 text-slate-400" />
              <select className="h-full w-full cursor-pointer appearance-none bg-transparent pl-14 pr-8 text-white focus:outline-none [&>option]:text-black">
                <option value="">Toda Brasília</option>
                <option value="plano-piloto">Plano Piloto</option>
                <option value="aguas-claras">Águas Claras</option>
              </select>
            </div>

            {/* 3. BOTÃO DE BUSCA 
                - p-2: Dá um respiro para o botão não colar na borda
                - shrink-0: CRÍTICO. Impede o botão de ser esmagado
            */}
            <div className="w-full p-2 md:w-auto md:shrink-0">
              <button
                type="submit"
                className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-orange-600 px-8 font-bold text-white transition-transform hover:scale-105 hover:bg-orange-500 active:scale-95 md:h-16 md:w-auto"
              >
                <span>Buscar</span>
                <ArrowRight className="h-5 w-5" />
              </button>
            </div>

          </form>
        </div>
      </div>
    </section>
  );
}