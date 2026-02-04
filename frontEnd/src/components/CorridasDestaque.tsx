export default function CorridasDestaque() {
  return (
    <section className="bg-gray-50 py-16 sm:py-24">
      <div className="mx-auto max-w-2xl px-6 lg:max-w-7xl lg:px-8">
        {/* Header Melhorado */}
        <div className="text-center mb-12 sm:mb-16">
          <span className="inline-block text-sm font-bold text-orange uppercase tracking-wider mb-4">
            Próximos Eventos
          </span>
          <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black text-gray-900 mb-6">
            Corridas em Destaque
          </h2>
          <span className="inline-block text-sm font-bold text-gray-600 uppercase tracking-wider mt-16 mb-4">
            Confira os eventos mais aguardados e prepare-se para seu próximo desafio.
          </span>
        </div>

        {/* Bento Grid */}
        <div className="grid gap-4 sm:gap-6 lg:grid-cols-3 lg:grid-rows-2">

          {/* Card 1 - Grande (2 linhas) - Corrida Principal */}
          <div className="relative lg:row-span-2 border border-orange-500 rounded-lg">
            <div className="absolute inset-px rounded-lg bg-navy-light lg:rounded-l-[2rem]"></div>
            <div className="relative flex h-full flex-col overflow-hidden rounded-lg lg:rounded-l-[calc(2rem+1px)]">
              {/* Imagem */}
              <div className="relative h-80 lg:h-full overflow-hidden">
                <img
                  src="https://images.unsplash.com/photo-1571008887538-b36bb32f4571?w=800&auto=format&fit=crop"
                  alt="Corrida Principal"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-navy-dark via-navy-dark/60 to-transparent" />

                {/* Badge */}
                <div className="absolute top-6 left-6">
                  <span className="inline-flex items-center gap-2 bg-green-500/90 backdrop-blur-sm px-4 py-2 rounded-full text-sm font-bold text-white">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
                    </span>
                    Inscrições Abertas
                  </span>
                </div>

                {/* Conteúdo */}
                <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8">
                  <div className="flex items-baseline gap-3 mb-4">
                    <span className="text-5xl sm:text-6xl font-black text-orange leading-none">15</span>
                    <span className="text-base sm:text-lg font-bold text-orange uppercase">AGO</span>
                  </div>
                  <h3 className="text-xl sm:text-2xl font-black text-white mb-3">
                    Meia Maratona de Brasília
                  </h3>
                  <p className="text-slate-300 text-sm sm:text-base mb-4">
                    Percurso oficial pela Esplanada dos Ministérios
                  </p>
                  <div className="flex items-center gap-2 text-sm text-slate-400">
                    <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    <span>Plano Piloto • 21km</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="pointer-events-none absolute inset-px rounded-lg shadow ring-1 ring-white/10 lg:rounded-l-[2rem]"></div>
          </div>

          {/* Card 2 - Médio */}
          <div className="relative max-lg:row-start-1 border border-orange-500 rounded-lg">
            <div className="absolute inset-px rounded-lg bg-navy-light max-lg:rounded-t-[2rem]"></div>
            <div className="relative flex h-full flex-col overflow-hidden rounded-lg max-lg:rounded-t-[calc(2rem+1px)]">
              <div className="relative h-64 sm:h-72 overflow-hidden">
                <img
                  src="https://images.unsplash.com/photo-1452626038306-9aae5e071dd3?w=800&auto=format&fit=crop"
                  alt="Corrida 2"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />

                <div className="absolute bottom-0 left-0 right-0 p-6">
                  <div className="flex items-baseline gap-2 mb-3">
                    <span className="text-4xl font-black text-orange leading-none">22</span>
                    <span className="text-sm font-bold text-orange uppercase">SET</span>
                  </div>
                  <h3 className="text-lg sm:text-xl font-black text-white mb-2">
                    Corrida do Cerrado
                  </h3>
                  <p className="text-slate-400 text-sm">Parque da Cidade • 10km</p>
                </div>

                <div className="absolute top-4 right-4">
                  <span className="bg-blue-500/90 backdrop-blur-sm px-3 py-1.5 rounded-full text-xs font-bold text-white">
                    Em Breve
                  </span>
                </div>
              </div>
            </div>
            <div className="pointer-events-none absolute inset-px rounded-lg shadow ring-1 ring-white/10 max-lg:rounded-t-[2rem]"></div>
          </div>

          {/* Card 3 - Médio */}
          <div className="relative max-lg:row-start-3 lg:col-start-2 lg:row-start-2 border border-orange-500 rounded-lg">
            <div className="absolute inset-px rounded-lg bg-navy-light"></div>
            <div className="relative flex h-full flex-col overflow-hidden rounded-lg">
              <div className="relative h-64 sm:h-72 overflow-hidden">
                <img
                  src="https://images.unsplash.com/photo-1594882645126-14020914d58d?q=80&w=1185&auto=format&fit=crop"
                  alt="Corrida 3"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent" />

                <div className="absolute bottom-0 left-0 right-0 p-6">
                  <div className="flex items-baseline gap-2 mb-3">
                    <span className="text-4xl font-black text-orange leading-none">05</span>
                    <span className="text-sm font-bold text-orange uppercase">OUT</span>
                  </div>
                  <h3 className="text-lg sm:text-xl font-black text-white mb-2">
                    Night Run Brasília
                  </h3>
                  <p className="text-slate-400 text-sm">Eixo Monumental • 5km</p>
                </div>

                <div className="absolute top-4 right-4">
                  <span className="bg-purple-500/90 backdrop-blur-sm px-3 py-1.5 rounded-full text-xs font-bold text-white">
                    Noturna
                  </span>
                </div>
              </div>
            </div>
            <div className="pointer-events-none absolute inset-px rounded-lg shadow ring-1 ring-white/10"></div>
          </div>

          {/* Card 4 - Grande (2 linhas) */}
          <div className="relative lg:row-span-2 border border-orange-500 rounded-lg">
            <div className="absolute inset-px rounded-lg bg-navy-light lg:rounded-r-[2rem]"></div>
            <div className="relative flex h-full flex-col overflow-hidden rounded-lg lg:rounded-r-[calc(2rem+1px)]">
              <div className="relative h-80 lg:h-full overflow-hidden">
                <img
                  src="https://images.unsplash.com/photo-1513593771513-7b58b6c4af38?w=800&auto=format&fit=crop"
                  alt="Corrida 4"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/60 to-transparent" />

                <div className="absolute top-6 left-6">
                  <span className="bg-red-500/90 backdrop-blur-sm px-4 py-2 rounded-full text-sm font-bold text-white">
                    🔥 Popular
                  </span>
                </div>

                <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8">
                  <div className="flex items-baseline gap-3 mb-4">
                    <span className="text-5xl sm:text-6xl font-black text-orange leading-none">12</span>
                    <span className="text-base sm:text-lg font-bold text-orange uppercase">NOV</span>
                  </div>
                  <h3 className="text-xl sm:text-2xl font-black text-white mb-3">
                    Maratona Internacional
                  </h3>
                  <p className="text-slate-300 text-sm sm:text-base mb-4">
                    O maior evento de corrida do Centro-Oeste
                  </p>
                  <div className="flex items-center gap-2 text-sm text-slate-400">
                    <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    <span>Circuito Completo • 42km</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="pointer-events-none absolute inset-px rounded-lg shadow ring-1 ring-white/10 lg:rounded-r-[2rem]"></div>
          </div>

        </div>

        {/* CTA */}
        <div className="mt-12 sm:mt-16 text-center">
          <button style={{ backgroundColor: 'var(--color-orange)' }} className="inline-flex items-center gap-2 px-8 py-4 text-white font-bold rounded-xl transition-all hover:scale-105 shadow-lg shadow-orange/20">
            Ver Todos os Eventos
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
            </svg>
          </button>
        </div>
      </div>
    </section>
  );
}