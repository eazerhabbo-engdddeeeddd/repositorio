import Link from "next/link";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Política de Privacidade — Conta Passos",
  description: "Saiba como a Conta Passos coleta, usa e protege seus dados pessoais.",
};

export default function PrivacidadePage() {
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
            <h1 className="text-3xl font-bold text-slate-900">Política de Privacidade</h1>
            <p className="text-slate-500 mt-2 text-sm">Última atualização: março de 2025 · Em conformidade com a LGPD (Lei 13.709/2018)</p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-8 space-y-8 text-slate-700 leading-relaxed">

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">1. Quem Somos</h2>
              <p>
                A <strong>ContaPassos</strong> (<strong>Centro de Treinamento Esportivo Conta Passos Ltda</strong>, CNPJ <strong>16.586.740/0001-91</strong>) é a
                controladora dos dados pessoais coletados por meio desta plataforma, conforme definido pela
                Lei Geral de Proteção de Dados (LGPD).
              </p>
              <p>
                Em caso de dúvidas sobre o tratamento dos seus dados, entre em contato pelo email:
                <a href="mailto:contapassos@gmail.com" className="text-[#ed7424] hover:underline ml-1 font-medium">
                  contapassos@gmail.com
                </a>
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">2. Dados Coletados</h2>
              <p>Coletamos os seguintes dados pessoais:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li><strong>Identificação:</strong> nome completo, CPF, data de nascimento, sexo</li>
                <li><strong>Contato:</strong> email, telefone</li>
                <li><strong>Endereço:</strong> CEP, logradouro, número, bairro, cidade, estado</li>
                <li><strong>Evento:</strong> tamanho de kit, equipe, informações de PCD, tempo estimado</li>
                <li><strong>Técnicos:</strong> endereço IP, agente de navegação, logs de acesso</li>
              </ul>
              <p>Não coletamos dados de cartão de crédito — os pagamentos são processados diretamente pelo Mercado Pago.</p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">3. Finalidade do Tratamento</h2>
              <p>Seus dados são utilizados para:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Processar e confirmar inscrições em eventos</li>
                <li>Enviar comunicações sobre o evento (confirmação, número de peito, kit)</li>
                <li>Verificar elegibilidade de categorias (idade, sexo)</li>
                <li>Cumprir obrigações legais</li>
                <li>Prevenir fraudes e garantir a segurança da plataforma</li>
                <li>Enviar novidades e ofertas de eventos (apenas com seu consentimento)</li>
              </ul>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">4. Base Legal</h2>
              <p>O tratamento dos seus dados se baseia em:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li><strong>Execução de contrato</strong> — para processar sua inscrição (art. 7º, V, LGPD)</li>
                <li><strong>Consentimento</strong> — para comunicações de marketing (art. 7º, I, LGPD)</li>
                <li><strong>Legítimo interesse</strong> — para segurança e prevenção a fraudes (art. 7º, IX, LGPD)</li>
                <li><strong>Obrigação legal</strong> — quando exigido por lei (art. 7º, II, LGPD)</li>
              </ul>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">5. Compartilhamento de Dados</h2>
              <p>Seus dados podem ser compartilhados com:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li><strong>Organizadores do evento</strong> — para confecção de kit, número de peito e organização logística</li>
                <li><strong>Mercado Pago</strong> — processamento de pagamentos</li>
                <li><strong>Resend</strong> — envio de emails transacionais</li>
                <li><strong>Autoridades</strong> — quando exigido por lei ou ordem judicial</li>
              </ul>
              <p>Não vendemos seus dados pessoais a terceiros.</p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">6. Retenção dos Dados</h2>
              <p>
                Mantemos seus dados pelo tempo necessário para a finalidade do tratamento. Dados de inscrição são
                retidos por até 5 anos após o evento para fins de comprovação. Dados de sessão e logs de acesso
                são eliminados em até 90 dias.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">7. Seus Direitos (LGPD)</h2>
              <p>Você tem direito a:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Confirmar a existência de tratamento dos seus dados</li>
                <li>Acessar seus dados pessoais</li>
                <li>Corrigir dados incompletos, inexatos ou desatualizados</li>
                <li>Solicitar a anonimização, bloqueio ou eliminação de dados desnecessários</li>
                <li>Revogar o consentimento a qualquer momento</li>
                <li>Solicitar a portabilidade dos seus dados</li>
              </ul>
              <p>
                Para exercer seus direitos, envie um email para{" "}
                <a href="mailto:contapassos@gmail.com" className="text-[#ed7424] hover:underline font-medium">
                  contapassos@gmail.com
                </a>
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">8. Segurança</h2>
              <p>
                Adotamos medidas técnicas e organizacionais para proteger seus dados, incluindo:
                transmissão criptografada via HTTPS, armazenamento seguro de senhas com hash,
                autenticação via tokens de sessão HttpOnly e controle de acesso por perfis.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">9. Cookies</h2>
              <p>
                Utilizamos cookies essenciais para o funcionamento da plataforma (autenticação de sessão).
                Para mais detalhes, consulte nossa{" "}
                <a href="/cookies" className="text-[#ed7424] hover:underline font-medium">Política de Cookies</a>.
              </p>
            </section>

            <section className="space-y-3">
              <h2 className="text-lg font-bold text-slate-900">10. Alterações</h2>
              <p>
                Esta política pode ser atualizada. Notificaremos sobre mudanças relevantes por email ou
                aviso na plataforma. Recomendamos revisão periódica desta página.
              </p>
            </section>

            <div className="pt-4 border-t border-slate-100 text-sm text-slate-500">
              Dúvidas sobre privacidade:{" "}
              <a href="mailto:contapassos@gmail.com" className="text-[#ed7424] hover:underline font-medium">
                contapassos@gmail.com
              </a>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
