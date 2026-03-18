import Image from "next/image";

export default function Loading() {
    return (
        <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-slate-50">
            <div className="relative w-40 h-16 sm:w-48 sm:h-20 flex items-center justify-center mb-8">
                {/* Camada 1: Logo base (acinzentada, com opacidade baixa) */}
                <div className="absolute inset-0 flex items-center justify-center opacity-10 grayscale">
                    <Image
                        src="/logoading.png"
                        alt="Carregando"
                        fill
                        className="object-contain"
                        priority
                    />
                </div>

                {/* Camada 2: Preenchimento laranja animado (CSS Mask) */}
                <div className="absolute inset-0 mask-logo z-10 w-full h-full flex items-end justify-center overflow-hidden">
                    <div className="w-full absolute bottom-0 bg-gradient-to-t from-[#ed7424] via-[#f59e0b] to-[#ed7424] loading-wave" />
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/50 to-transparent loading-shimmer" />
                </div>
            </div>

            {/* Texto e barra de progresso */}
            <div className="flex flex-col items-center gap-3">
                <p className="text-slate-600 font-bold text-xs tracking-[0.25em] max-sm:tracking-widest uppercase animate-pulse">
                    Aguarde
                </p>
                <div className="w-32 h-[3px] bg-slate-200/50 rounded-full overflow-hidden relative">
                    <div className="absolute h-full bg-gradient-to-r from-[#ed7424] to-[#f59e0b] rounded-full loading-progress" />
                </div>
            </div>
        </div>
    );
}
