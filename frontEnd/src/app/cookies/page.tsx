import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Política de Cookies — Conta Passos",
  description: "Entenda como a Conta Passos utiliza cookies.",
};

export default function CookiesPage() {
  return (
    <div className="bg-slate-50 min-h-screen text-slate-900 font-sans">
      <Header />
      <main className="pt-28 pb-16 px-4">
        <div className="max-w-3xl mx-auto">
          <Link href="/" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-[#ed7424] transition-colors mb-8">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
            Página inicial
          </Link>
          <div className="mb-10">
            <h1 className="text-3xl font-bold text-slate-900">Política de Cookies</h1>
            <p className="text-slate-500 mt-2 text-sm">Última atualização: março de 2025</p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 space-y-8 text-slate-700 leading-relaxed">

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">O que são Cookies?</h2>
              <p>
                Cookies são pequenos arquivos de texto armazenados no seu dispositivo quando você acessa um site.
                Eles permitem que o site lembre suas preferências e mantenha sua sessão ativa entre visitas.
              </p>
            </section>

            <section className="space-y-4">
              <h2 className="text-lg font-bold text-slate-900">Cookies que Utilizamos</h2>

              <div className="overflow-x-auto">
                <table className="w-full text-sm border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-left">
                      <th className="px-4 py-3 font-semibold text-slate-800 border border-slate-200 rounded-tl-lg">Cookie</th>
                      <th className="px-4 py-3 font-semibold text-slate-800 border border-slate-200">Finalidade</th>
                      <th className="px-4 py-3 font-semibold text-slate-800 border border-slate-200">Duração</th>
                      <th className="px-4 py-3 font-semibold text-slate-800 border border-slate-200 rounded-tr-lg">Tipo</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="px-4 py-3 border border-slate-200 font-mono text-xs">cp_access</td>
                      <td className="px-4 py-3 border border-slate-200">Token de autenticação de sessão</td>
                      <td className="px-4 py-3 border border-slate-200">15 minutos</td>
                      <td className="px-4 py-3 border border-slate-200">
                        <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-xs font-semibold">Essencial</span>
                      </td>
                    </tr>
                    <tr className="bg-slate-50/50">
                      <td className="px-4 py-3 border border-slate-200 font-mono text-xs">cp_refresh</td>
                      <td className="px-4 py-3 border border-slate-200">Token de renovação de sessão</td>
                      <td className="px-4 py-3 border border-slate-200">1 a 30 dias</td>
                      <td className="px-4 py-3 border border-slate-200">
                        <span className="px-2 py-0.5 bg-blue-50 text-blue-700 rounded text-xs font-semibold">Essencial</span>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <p className="text-sm text-slate-500">
                A duração do <code className="bg-slate-100 px-1 rounded text-xs">cp_refresh</code> varia conforme sua escolha ao fazer login:
                1 dia se não marcar "Manter conectado", 30 dias se marcar.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">Cookies Essenciais</h2>
              <p>
                Todos os cookies que utilizamos são <strong>estritamente essenciais</strong> para o funcionamento da plataforma.
                São cookies HttpOnly (não acessíveis via JavaScript) que gerenciam sua autenticação de forma segura.
              </p>
              <p>
                Sem esses cookies, não é possível manter sua sessão ativa e você precisaria fazer login a cada página.
                Por isso, não é possível desativá-los sem deixar de usar a plataforma.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">Como Gerenciar Cookies</h2>
              <p>
                Você pode gerenciar ou excluir cookies pelas configurações do seu navegador:
              </p>
              <ul className="list-disc pl-5 space-y-1 text-sm">
                <li><strong>Chrome:</strong> Configurações → Privacidade e segurança → Cookies</li>
                <li><strong>Firefox:</strong> Configurações → Privacidade e segurança</li>
                <li><strong>Safari:</strong> Preferências → Privacidade</li>
                <li><strong>Edge:</strong> Configurações → Cookies e permissões do site</li>
              </ul>
              <p>
                Atenção: excluir os cookies de sessão irá desconectar sua conta da plataforma.
              </p>
            </section>

            <div className="pt-4 border-t border-slate-100 text-sm text-slate-500">
              Dúvidas: <a href="/contato" className="text-[#ed7424] hover:underline font-medium">contapassos@gmail.com</a>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
