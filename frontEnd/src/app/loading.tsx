import Image from "next/image";

export default function Loading() {
    return (
        <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-slate-50/80 backdrop-blur-md animate-in fade-in duration-300">
            {/* Glow de fundo */}
            <div className="absolute w-48 h-48 bg-[#ed7424]/10 blur-3xl rounded-full animate-pulse-glow" />

            <div className="relative w-40 h-16 sm:w-48 sm:h-20 flex items-center justify-center mb-8 transform transition-transform animate-float">
                {/* Camada 1: Logo base (acinzentada, com opacidade baixa) */}
                <div className="absolute inset-0 flex items-center justify-center opacity-10 grayscale">
                    <Image
                        src="/logoading.png"
                        alt="Carregando base"
                        fill
                        className="object-contain"
                        priority
                    />
                </div>

                {/* Camada 2: Preenchimento laranja animado e Brilho (CSS Mask) */}
                <div className="absolute inset-0 mask-logo z-10 w-full h-full flex items-end justify-center overflow-hidden">
                    {/* O bloco laranja que sobe de baixo pra cima */}
                    <div className="w-full absolute bottom-0 bg-gradient-to-t from-[#ed7424] via-[#f59e0b] to-[#ed7424] animate-wave-fill" />
                    {/* Brilho varrendo a logo */}
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/50 to-transparent animate-shimmer-fast" />
                </div>
            </div>

            {/* Texto de aguarde e barra de progresso */}
            <div className="flex flex-col items-center gap-3">
                <p className="text-slate-600 font-bold text-xs tracking-[0.25em] max-sm:tracking-widest uppercase animate-pulse">
                    Aguarde
                </p>
                {/* Linha de progresso fluida */}
                <div className="w-32 h-[3px] bg-slate-200/50 rounded-full overflow-hidden relative">
                    <div className="absolute h-full bg-gradient-to-r from-[#ed7424] to-[#f59e0b] rounded-full animate-progress-bar" />
                </div>
            </div>
        </div>
    );
}
