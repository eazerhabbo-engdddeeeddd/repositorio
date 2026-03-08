import Image from "next/image";

export default function LoadingPerfil() {
    return (
        <div className="flex flex-col items-center justify-center min-h-[70vh] gap-8">
            <div className="relative w-40 h-16 sm:w-48 sm:h-20 flex items-center justify-center">
                <div className="absolute inset-0 flex items-center justify-center opacity-10 grayscale">
                    <Image
                        src="/logoading.png"
                        alt="Carregando"
                        fill
                        className="object-contain"
                        priority
                    />
                </div>
                <div className="absolute inset-0 mask-logo z-10 w-full h-full flex items-end justify-center overflow-hidden">
                    <div className="w-full absolute bottom-0 bg-gradient-to-t from-[#ed7424] via-[#f59e0b] to-[#ed7424] animate-wave-fill" />
                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/50 to-transparent animate-shimmer-fast" />
                </div>
            </div>
            <div className="flex flex-col items-center gap-3">
                <p className="text-slate-600 font-bold text-xs tracking-[0.25em] uppercase animate-pulse">
                    Aguarde
                </p>
                <div className="w-32 h-[3px] bg-slate-200/50 rounded-full overflow-hidden relative">
                    <div className="absolute h-full bg-gradient-to-r from-[#ed7424] to-[#f59e0b] rounded-full animate-progress-bar" />
                </div>
            </div>
        </div>
    );
}
