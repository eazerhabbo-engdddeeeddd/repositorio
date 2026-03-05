export default function PageBackground() {
    return (
        <div className="fixed inset-0 pointer-events-none z-[-1] overflow-hidden">
            {/* Camada A: Gradiente Base Superior (Amarrando o Hero) */}
            <div className="absolute top-0 left-0 right-0 h-[600px] bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-200/40 via-slate-100/10 to-transparent"></div>

            {/* Camada B: Textura sutil em SVG Grid */}
            <div
                className="absolute inset-0 opacity-[0.03]"
                style={{
                    backgroundImage: `url("data:image/svg+xml,%3Csvg width='20' height='20' viewBox='0 0 20 20' xmlns='http://www.w3.org/2000/svg'%3E%3Ccircle cx='2' cy='2' r='1' fill='%230f172a'/%3E%3C/svg%3E")`,
                    backgroundSize: '24px 24px'
                }}
            ></div>

            {/* Camada C: Elementos temáticos (Watermarks Decorativos) */}
            {/* Rota abstrata Direita */}
            <svg className="absolute right-0 top-[20%] w-64 h-auto opacity-[0.02] text-slate-900 translate-x-1/3" viewBox="0 0 200 600" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M 200 0 C 100 100 50 200 80 300 C 120 400 100 500 0 600" stroke="currentColor" strokeWidth="4" strokeDasharray="10 15" strokeLinecap="round" />
            </svg>
            {/* Watermarks de Distância Esquerda */}
            <div className="absolute left-10 top-[40%] flex flex-col gap-64 opacity-[0.02] select-none">
                <span className="font-jakarta font-bold text-8xl tracking-tighter text-slate-900 rotate-90 origin-left">5K</span>
                <span className="font-jakarta font-bold text-8xl tracking-tighter text-slate-900 rotate-90 origin-left">10K</span>
                <span className="font-jakarta font-bold text-8xl tracking-tighter text-slate-900 rotate-90 origin-left">21K</span>
            </div>
        </div>
    );
}
