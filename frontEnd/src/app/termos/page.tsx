import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Termos de Uso — Conta Passos",
  description: "Leia os Termos de Uso da plataforma Conta Passos.",
};

export default function TermosPage() {
  return (
    <div className="bg-slate-50 min-h-screen text-slate-900 font-sans">
      <Header />
      <main className="pt-28 pb-16 px-4">
        <div className="max-w-3xl mx-auto">
          <Link href="/" className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-[#ed7424] transition-colors mb-8">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
            Página inicial
          </Link>
          {/* Cabeçalho */}
          <div className="mb-10">
            <h1 className="text-3xl font-bold text-slate-900">Termos de Uso</h1>
            <p className="text-slate-500 mt-2 text-sm">Última atualização: março de 2025</p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 space-y-8 text-slate-700 leading-relaxed">

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">1. Sobre a Plataforma</h2>
              <p>
                A ContaPassos é uma plataforma digital de inscrições para eventos esportivos, especialmente corridas de rua,
                operada por <strong>Centro de Treinamento Esportivo Conta Passos Ltda</strong>, inscrita no CNPJ <strong>16.586.740/0001-91</strong>, com sede em
                Brasília, Distrito Federal.
              </p>
              <p>
                Ao utilizar nossa plataforma, você concorda integralmente com estes Termos de Uso. Caso não concorde,
                não utilize nossos serviços.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">2. Cadastro e Conta</h2>
              <p>
                Para realizar uma inscrição, você deve criar uma conta fornecendo informações verdadeiras, completas e atualizadas.
                Você é responsável pela confidencialidade de suas credenciais de acesso e por todas as atividades realizadas com sua conta.
              </p>
              <p>
                É proibido criar contas com dados falsos, de terceiros sem autorização ou com fins fraudulentos.
                Reservamo-nos o direito de suspender ou encerrar contas que violem estas condições.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">3. Inscrições em Eventos</h2>
              <p>
                Ao se inscrever em um evento, você confirma que está ciente das regras, percurso e exigências físicas do evento.
                A inscrição é pessoal e intransferível, salvo previsão contrária nas regras do evento.
              </p>
              <p>
                A ContaPassos atua como intermediadora entre atletas e organizadores de eventos. Não somos responsáveis
                pela realização, cancelamento ou alteração dos eventos por parte dos organizadores.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">4. Pagamentos</h2>
              <p>
                Os pagamentos são processados pelo Mercado Pago, plataforma terceira sujeita a seus próprios termos e
                políticas. A ContaPassos não armazena dados de cartão de crédito ou informações bancárias.
              </p>
              <p>
                Em caso de problema com o pagamento, entre em contato com nosso suporte. Reembolsos estão sujeitos à
                política de cancelamento de cada evento.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">5. Cancelamento e Reembolso</h2>
              <p>
                As políticas de cancelamento e reembolso são definidas por cada organizador de evento.
                Verifique as condições específicas no momento da inscrição.
              </p>
              <p>
                Em casos de cancelamento do evento pelo organizador, o reembolso integral será processado no prazo
                definido pela política do evento.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">6. Uso de Imagem</h2>
              <p>
                Ao participar de eventos listados na plataforma, você pode consentir com o uso de sua imagem para fins
                de divulgação do evento, conforme especificado nas regras de cada corrida.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">7. Conduta Proibida</h2>
              <p>É proibido:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Usar a plataforma para fins ilegais ou fraudulentos</li>
                <li>Tentar acessar contas de outros usuários</li>
                <li>Realizar inscrições em nome de terceiros sem autorização</li>
                <li>Utilizar sistemas automatizados para acessar ou sobrecarregar a plataforma</li>
              </ul>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">8. Limitação de Responsabilidade</h2>
              <p>
                A ContaPassos não se responsabiliza por danos físicos, materiais ou morais decorrentes da participação
                em eventos, nem por falhas de infraestrutura de terceiros (provedores de pagamento, serviços de email, etc.).
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">9. Alterações nos Termos</h2>
              <p>
                Podemos atualizar estes Termos a qualquer momento. Alterações relevantes serão comunicadas por email
                ou por aviso na plataforma. O uso continuado após as alterações implica aceitação dos novos termos.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">10. Foro</h2>
              <p>
                Estes Termos são regidos pelas leis brasileiras. Fica eleito o foro da comarca de Brasília, Distrito Federal,
                para dirimir quaisquer controvérsias decorrentes deste instrumento.
              </p>
            </section>

            <div className="pt-4 border-t border-slate-100 text-sm text-slate-500">
              Em caso de dúvidas, entre em contato: <a href="/contato" className="text-[#ed7424] hover:underline font-medium">contapassos@gmail.com</a>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
