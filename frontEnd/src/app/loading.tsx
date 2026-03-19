import Image from "next/image";

export default function Loading() {
    return (
        <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-slate-50">
            {/* Logo */}
            <div className="relative w-40 h-16 sm:w-48 sm:h-20 mb-8">
                <Image
                    src="/CP_Horizontal.png"
                    alt="Conta Passos"
                    fill
                    className="object-contain"
                    priority
                    style={{ filter: 'brightness(0) saturate(100%) invert(47%) sepia(98%) saturate(451%) hue-rotate(353deg) brightness(97%) contrast(94%)' }}
                />
            </div>

            {/* Spinner simples e compatível com Chrome antigo */}
            <svg
                className="w-8 h-8 text-[#ed7424] mb-4"
                style={{ animation: 'spin 1s linear infinite' }}
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
            >
                <circle
                    className="opacity-25"
                    cx="12" cy="12" r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                />
                <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                />
            </svg>

            {/* Texto */}
            <p className="text-slate-500 font-bold text-xs tracking-[0.25em] uppercase">
                Aguarde
            </p>

            <style>{`
                @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
            `}</style>
        </div>
    );
}
