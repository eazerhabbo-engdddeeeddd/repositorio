import { Resend } from 'resend';
import { env } from '../config/env.js';

const resend = new Resend(env.RESEND_API_KEY);

/**
 * Envia email de recuperação de senha via Resend.
 * Retorna o providerId para rastreabilidade.
 */
export async function sendResetPasswordEmail(
  to: string,
  nome: string,
  link: string
): Promise<string | null> {
  const { data, error } = await resend.emails.send({
    from: env.EMAIL_FROM,
    to,
    subject: 'Recuperação de senha — ContaPassos',
    html: `
<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f4f4f5;font-family:Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;padding:32px 0;">
    <tr><td align="center">
      <table width="520" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
        <!-- Header -->
        <tr>
          <td style="background:#ed7424;padding:32px 40px;text-align:center;">
            <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:700;">ContaPassos</h1>
          </td>
        </tr>
        <!-- Body -->
        <tr>
          <td style="padding:40px 40px 32px;">
            <p style="margin:0 0 16px;font-size:16px;color:#111827;">Olá, <strong>${nome}</strong>!</p>
            <p style="margin:0 0 24px;font-size:15px;color:#374151;line-height:1.6;">
              Recebemos uma solicitação para redefinir a senha da sua conta.
              Clique no botão abaixo para criar uma nova senha.
            </p>
            <table cellpadding="0" cellspacing="0" style="margin:0 auto 24px;">
              <tr>
                <td style="background:#ed7424;border-radius:8px;">
                  <a href="${link}" style="display:inline-block;padding:14px 32px;color:#ffffff;font-size:15px;font-weight:600;text-decoration:none;">
                    Redefinir minha senha
                  </a>
                </td>
              </tr>
            </table>
            <p style="margin:0 0 8px;font-size:13px;color:#6b7280;">
              O link expira em <strong>30 minutos</strong>.
            </p>
            <p style="margin:0;font-size:13px;color:#6b7280;">
              Se você não solicitou a redefinição de senha, ignore este email. Sua senha permanece a mesma.
            </p>
          </td>
        </tr>
        <!-- Footer -->
        <tr>
          <td style="background:#f9fafb;padding:20px 40px;border-top:1px solid #e5e7eb;">
            <p style="margin:0;font-size:12px;color:#9ca3af;text-align:center;">
              ContaPassos — Produções e Eventos · Este é um email automático, não responda.
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
  });

  if (error) {
    throw new Error(`Resend error: ${error.message}`);
  }

  return data?.id ?? null;
}

/**
 * Envia magic link de acesso via Resend.
 */
export async function sendMagicLinkEmail(
  to: string,
  link: string
): Promise<string | null> {
  const { data, error } = await resend.emails.send({
    from: env.EMAIL_FROM,
    to,
    subject: 'Seu link de acesso — ContaPassos',
    html: `
<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f4f4f5;font-family:Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;padding:32px 0;">
    <tr><td align="center">
      <table width="520" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
        <tr>
          <td style="background:#ed7424;padding:32px 40px;text-align:center;">
            <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:700;">ContaPassos</h1>
          </td>
        </tr>
        <tr>
          <td style="padding:40px 40px 32px;">
            <p style="margin:0 0 16px;font-size:16px;color:#111827;">Acesse sua conta</p>
            <p style="margin:0 0 24px;font-size:15px;color:#374151;line-height:1.6;">
              Clique no botão abaixo para acessar sua inscrição no ContaPassos.
              O link é válido por <strong>15 minutos</strong> e só pode ser usado uma vez.
            </p>
            <table cellpadding="0" cellspacing="0" style="margin:0 auto 24px;">
              <tr>
                <td style="background:#ed7424;border-radius:8px;">
                  <a href="${link}" style="display:inline-block;padding:14px 32px;color:#ffffff;font-size:15px;font-weight:600;text-decoration:none;">
                    Acessar minha inscrição
                  </a>
                </td>
              </tr>
            </table>
            <p style="margin:0;font-size:13px;color:#6b7280;">
              Se você não solicitou este acesso, ignore este email.
            </p>
          </td>
        </tr>
        <tr>
          <td style="background:#f9fafb;padding:20px 40px;border-top:1px solid #e5e7eb;">
            <p style="margin:0;font-size:12px;color:#9ca3af;text-align:center;">
              ContaPassos — Produções e Eventos · Este é um email automático, não responda.
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
  });

  if (error) {
    throw new Error(`Resend error: ${error.message}`);
  }

  return data?.id ?? null;
}

/**
 * Envia email de confirmação de inscrição via Resend.
 */
export async function sendInscricaoConfirmadaEmail(
  to: string,
  nome: string,
  nomeEvento: string,
  numeroPeito: number | null,
  linkAcesso: string
): Promise<string | null> {
  const { data, error } = await resend.emails.send({
    from: env.EMAIL_FROM,
    to,
    subject: `Inscrição confirmada — ${nomeEvento}`,
    html: `
<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f4f4f5;font-family:Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;padding:32px 0;">
    <tr><td align="center">
      <table width="520" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
        <tr>
          <td style="background:#ed7424;padding:32px 40px;text-align:center;">
            <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:700;">ContaPassos</h1>
          </td>
        </tr>
        <tr>
          <td style="padding:40px 40px 32px;">
            <p style="margin:0 0 8px;font-size:16px;color:#111827;">Olá, <strong>${nome}</strong>! 🎉</p>
            <p style="margin:0 0 24px;font-size:15px;color:#374151;line-height:1.6;">
              Sua inscrição no evento <strong>${nomeEvento}</strong> foi confirmada com sucesso!
            </p>
            ${numeroPeito ? `
            <div style="background:#f0fdf4;border:1px solid #86efac;border-radius:8px;padding:16px 24px;margin:0 0 24px;text-align:center;">
              <p style="margin:0 0 4px;font-size:13px;color:#16a34a;">Número do Peito</p>
              <p style="margin:0;font-size:36px;font-weight:700;color:#15803d;">#${numeroPeito}</p>
            </div>` : ''}
            <table cellpadding="0" cellspacing="0" style="margin:0 auto 24px;">
              <tr>
                <td style="background:#ed7424;border-radius:8px;">
                  <a href="${linkAcesso}" style="display:inline-block;padding:14px 32px;color:#ffffff;font-size:15px;font-weight:600;text-decoration:none;">
                    Ver minha inscrição
                  </a>
                </td>
              </tr>
            </table>
            <p style="margin:0;font-size:13px;color:#6b7280;">
              O link de acesso expira em 15 minutos. Você pode solicitar um novo a qualquer momento.
            </p>
          </td>
        </tr>
        <tr>
          <td style="background:#f9fafb;padding:20px 40px;border-top:1px solid #e5e7eb;">
            <p style="margin:0;font-size:12px;color:#9ca3af;text-align:center;">
              ContaPassos — Produções e Eventos · Este é um email automático, não responda.
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
  });

  if (error) {
    throw new Error(`Resend error: ${error.message}`);
  }

  return data?.id ?? null;
}

/**
 * Envia email com QR code e código copia e cola do PIX.
 */
export async function sendPixGeradoEmail(
  to: string,
  nome: string,
  nomeEvento: string,
  valor: number,
  pixCopiaECola: string,
  pixQrCodeBase64: string,
  pixExpiresEm: string | Date | null
): Promise<string | null> {
  const valorFormatado = (valor / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const prazoFormatado = pixExpiresEm
    ? new Date(pixExpiresEm).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
    : null;

  const { data, error } = await resend.emails.send({
    from: env.EMAIL_FROM,
    to,
    subject: `PIX gerado — ${nomeEvento}`,
    html: `
<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f4f4f5;font-family:Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;padding:32px 0;">
    <tr><td align="center">
      <table width="520" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
        <tr>
          <td style="background:#ed7424;padding:32px 40px;text-align:center;">
            <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:700;">ContaPassos</h1>
          </td>
        </tr>
        <tr>
          <td style="padding:40px 40px 32px;">
            <p style="margin:0 0 8px;font-size:16px;color:#111827;">Olá, <strong>${nome}</strong>!</p>
            <p style="margin:0 0 24px;font-size:15px;color:#374151;line-height:1.6;">
              Seu PIX para o evento <strong>${nomeEvento}</strong> foi gerado com sucesso.
              Realize o pagamento para confirmar sua inscrição.
            </p>
            <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:8px;padding:16px 24px;margin:0 0 24px;text-align:center;">
              <p style="margin:0 0 4px;font-size:13px;color:#9a3412;">Valor a pagar</p>
              <p style="margin:0;font-size:32px;font-weight:700;color:#c2410c;">${valorFormatado}</p>
              ${prazoFormatado ? `<p style="margin:8px 0 0;font-size:12px;color:#9a3412;">Válido até ${prazoFormatado}</p>` : ''}
            </div>
            ${pixQrCodeBase64 ? `
            <div style="text-align:center;margin:0 0 24px;">
              <p style="margin:0 0 12px;font-size:14px;color:#374151;font-weight:600;">Escaneie o QR Code</p>
              <img src="data:image/png;base64,${pixQrCodeBase64}" alt="QR Code PIX" width="200" height="200" style="border:1px solid #e5e7eb;border-radius:8px;padding:8px;" />
            </div>` : ''}
            <p style="margin:0 0 8px;font-size:14px;color:#374151;font-weight:600;">Ou use o código Pix Copia e Cola:</p>
            <div style="background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;padding:16px;margin:0 0 24px;word-break:break-all;">
              <p style="margin:0;font-size:12px;color:#374151;font-family:monospace;line-height:1.6;">${pixCopiaECola}</p>
            </div>
            <p style="margin:0;font-size:13px;color:#6b7280;">
              Após o pagamento, você receberá um email de confirmação da inscrição.
            </p>
          </td>
        </tr>
        <tr>
          <td style="background:#f9fafb;padding:20px 40px;border-top:1px solid #e5e7eb;">
            <p style="margin:0;font-size:12px;color:#9ca3af;text-align:center;">
              ContaPassos — Produções e Eventos · Este é um email automático, não responda.
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
  });

  if (error) {
    throw new Error(`Resend error: ${error.message}`);
  }

  return data?.id ?? null;
}

/**
 * Envia email para novo usuário criado via PDV/Admin com link para definir senha e acessar ingresso.
 */
export async function sendInscricaoConfirmadaNovaConta(
  to: string,
  nome: string,
  nomeEvento: string,
  numeroPeito: number | null,
  link: string
): Promise<string | null> {
  const { data, error } = await resend.emails.send({
    from: env.EMAIL_FROM,
    to,
    subject: `Você foi inscrito — ${nomeEvento}`,
    html: `
<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f4f4f5;font-family:Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;padding:32px 0;">
    <tr><td align="center">
      <table width="520" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
        <tr>
          <td style="background:#ed7424;padding:32px 40px;text-align:center;">
            <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:700;">ContaPassos</h1>
          </td>
        </tr>
        <tr>
          <td style="padding:40px 40px 32px;">
            <p style="margin:0 0 8px;font-size:16px;color:#111827;">Olá, <strong>${nome}</strong>! 🎉</p>
            <p style="margin:0 0 24px;font-size:15px;color:#374151;line-height:1.6;">
              Sua inscrição no evento <strong>${nomeEvento}</strong> foi confirmada com sucesso!
            </p>
            ${numeroPeito ? `
            <div style="background:#f0fdf4;border:1px solid #86efac;border-radius:8px;padding:16px 24px;margin:0 0 24px;text-align:center;">
              <p style="margin:0 0 4px;font-size:13px;color:#16a34a;">Número do Peito</p>
              <p style="margin:0;font-size:36px;font-weight:700;color:#15803d;">#${numeroPeito}</p>
            </div>` : ''}
            <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:8px;padding:16px 24px;margin:0 0 24px;">
              <p style="margin:0 0 8px;font-size:14px;color:#9a3412;font-weight:600;">Uma conta foi criada para você</p>
              <p style="margin:0;font-size:13px;color:#9a3412;line-height:1.6;">
                Clique no botão abaixo para criar sua senha e acessar seu ingresso no ContaPassos.
              </p>
            </div>
            <table cellpadding="0" cellspacing="0" style="margin:0 auto 24px;">
              <tr>
                <td style="background:#ed7424;border-radius:8px;">
                  <a href="${link}" style="display:inline-block;padding:14px 32px;color:#ffffff;font-size:15px;font-weight:600;text-decoration:none;">
                    Criar minha senha e ver ingresso
                  </a>
                </td>
              </tr>
            </table>
            <p style="margin:0 0 8px;font-size:13px;color:#6b7280;">
              O link expira em <strong>30 minutos</strong>.
            </p>
            <p style="margin:0;font-size:13px;color:#6b7280;">
              Se você não reconhece esta inscrição, entre em contato conosco.
            </p>
          </td>
        </tr>
        <tr>
          <td style="background:#f9fafb;padding:20px 40px;border-top:1px solid #e5e7eb;">
            <p style="margin:0;font-size:12px;color:#9ca3af;text-align:center;">
              ContaPassos — Produções e Eventos · Este é um email automático, não responda.
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
  });

  if (error) {
    throw new Error(`Resend error: ${error.message}`);
  }

  return data?.id ?? null;
}

/**
 * Envia email de confirmação de reembolso via Resend.
 */
export async function sendReembolsoEmail(
  to: string,
  nome: string,
  nomeEvento: string,
  valorReembolsado: number
): Promise<string | null> {
  const valorFormatado = (valorReembolsado / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

  const { data, error } = await resend.emails.send({
    from: env.EMAIL_FROM,
    to,
    subject: `Reembolso processado — ${nomeEvento}`,
    html: `
<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f4f4f5;font-family:Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f4f4f5;padding:32px 0;">
    <tr><td align="center">
      <table width="520" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,0.08);">
        <tr>
          <td style="background:#ed7424;padding:32px 40px;text-align:center;">
            <h1 style="margin:0;color:#ffffff;font-size:22px;font-weight:700;">ContaPassos</h1>
          </td>
        </tr>
        <tr>
          <td style="padding:40px 40px 32px;">
            <p style="margin:0 0 8px;font-size:16px;color:#111827;">Olá, <strong>${nome}</strong>!</p>
            <p style="margin:0 0 24px;font-size:15px;color:#374151;line-height:1.6;">
              Seu reembolso referente ao evento <strong>${nomeEvento}</strong> foi processado com sucesso.
            </p>
            <div style="background:#f0fdf4;border:1px solid #86efac;border-radius:8px;padding:16px 24px;margin:0 0 24px;text-align:center;">
              <p style="margin:0 0 4px;font-size:13px;color:#16a34a;">Valor reembolsado</p>
              <p style="margin:0;font-size:32px;font-weight:700;color:#15803d;">${valorFormatado}</p>
            </div>
            <p style="margin:0 0 16px;font-size:14px;color:#374151;line-height:1.6;">
              O valor será estornado em <strong>até 5 a 10 dias úteis</strong>, dependendo da sua instituição financeira.
            </p>
            <p style="margin:0;font-size:13px;color:#6b7280;">
              Em caso de dúvidas, entre em contato com nossa equipe.
            </p>
          </td>
        </tr>
        <tr>
          <td style="background:#f9fafb;padding:20px 40px;border-top:1px solid #e5e7eb;">
            <p style="margin:0;font-size:12px;color:#9ca3af;text-align:center;">
              ContaPassos — Produções e Eventos · Este é um email automático, não responda.
            </p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
  });

  if (error) {
    throw new Error(`Resend error: ${error.message}`);
  }

  return data?.id ?? null;
}
