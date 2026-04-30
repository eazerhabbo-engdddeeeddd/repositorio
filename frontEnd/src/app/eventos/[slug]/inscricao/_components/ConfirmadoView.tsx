"use client";

import { memo, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle, Trophy } from "lucide-react";

interface InscricaoConfirmada {
  id: string;
  nomeAtleta: string;
  categoria: { nome: string; distancia: string };
}

interface ConfirmadoViewProps {
  inscricoes: InscricaoConfirmada[];
}

function ConfirmadoViewInternal({ inscricoes }: ConfirmadoViewProps) {
  const router = useRouter();
  const [segundos, setSegundos] = useState(15);

  useEffect(() => {
    const interval = setInterval(() => {
      setSegundos(s => {
        if (s <= 1) {
          clearInterval(interval);
          router.push("/atleta/inscricoes");
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [router]);

  return (
    <div className="space-y-6 text-center animate-in fade-in zoom-in-95 duration-500">
      <div className="w-24 h-24 bg-emerald-50 rounded-[2rem] flex items-center justify-center mx-auto shadow-sm border border-emerald-100">
        <CheckCircle className="w-12 h-12 text-emerald-500" />
      </div>
      <div>
        <h2 className="text-3xl font-black text-slate-900 tracking-tight">Inscrição confirmada!</h2>
        <p className="text-slate-500 font-medium mt-2">
          Os e-mails de confirmação e tickets foram enviados para os participantes.
        </p>
      </div>

      <div className="space-y-3 text-left max-w-lg mx-auto pt-4">
        {inscricoes.map(insc => (
          <div
            key={insc.id}
            className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center gap-4 shadow-sm hover:border-[#274BB5] transition-colors"
          >
            <div className="w-12 h-12 rounded-full bg-blue-50 flex items-center justify-center shrink-0">
              <Trophy className="w-6 h-6 text-[#274BB5]" />
            </div>
            <div>
              <p className="font-black text-slate-900 text-lg leading-tight">{insc.nomeAtleta}</p>
              <p className="text-xs font-bold text-slate-500 mt-1 uppercase tracking-wider">
                {insc.categoria.nome} • {insc.categoria.distancia}
              </p>
            </div>
          </div>
        ))}
      </div>

      <div className="pt-6 space-y-3">
        <button
          onClick={() => router.push("/atleta/inscricoes")}
          className="inline-flex items-center gap-3 bg-slate-900 hover:bg-slate-800 text-white font-black rounded-2xl px-8 py-4 transition-colors shadow-[0_8px_20px_rgb(15,23,42,0.2)] active:scale-[0.98]"
        >
          Ver minhas inscrições
        </button>
        <p className="text-sm text-slate-400 font-medium">
          Redirecionando automaticamente em {segundos}s…
        </p>
      </div>
    </div>
  );
}

export const ConfirmadoView = memo(ConfirmadoViewInternal);
