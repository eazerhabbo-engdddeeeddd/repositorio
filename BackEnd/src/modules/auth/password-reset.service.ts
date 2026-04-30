import { prisma } from '../../config/database.js';
import { env } from '../../config/env.js';
import { hashToken, generateOpaqueToken } from '../../utils/crypto.js';
import { hashPassword } from '../../utils/hash.js';

export const passwordResetService = {
  /**
   * Solicitar redefinição de senha.
   * - Sempre retorna sem revelar se email existe (genérico).
   * - Invalida tokens anteriores não usados do mesmo usuário.
   * - Cria EmailJob PENDING para envio assíncrono.
   */
  async requestReset(email: string, ip?: string, userAgent?: string): Promise<void> {
    const usuario = await prisma.usuario.findUnique({
      where: { email },
      select: { id: true, nome: true, email: true, status: true },
    });

    // Resposta genérica — não revelar se email existe
    if (!usuario || usuario.status !== 'ATIVO') return;

    // Invalidar tokens anteriores não usados (evita múltiplos links válidos)
    await prisma.passwordResetToken.updateMany({
      where: { usuarioId: usuario.id, usedAt: null },
      data: { usedAt: new Date() },
    });

    // Gerar novo token opaco
    const token = generateOpaqueToken();
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + env.RESET_TOKEN_TTL_MIN * 60 * 1000);

    await prisma.passwordResetToken.create({
      data: {
        usuarioId: usuario.id,
        tokenHash,
        expiresAt,
        ip: ip ?? null,
        userAgent: userAgent ?? null,
      },
    });

    const link = `${env.FRONTEND_URL}/reset-password?token=${token}`;

    // Cancelar jobs de reset anteriores ainda não enviados (evita envio duplo)
    await prisma.emailJob.deleteMany({
      where: {
        type: 'RESET_PASSWORD',
        to: usuario.email,
        status: { in: ['PENDING', 'PROCESSING'] },
      },
    });

    // Criar EmailJob PENDING — worker envia de forma assíncrona
    await prisma.emailJob.create({
      data: {
        type: 'RESET_PASSWORD',
        to: usuario.email,
        payloadJson: { nome: usuario.nome, link },
      },
    });
    // IMPORTANTE: nunca logar o token em nenhuma circunstância
  },

  /**
   * Gera token de "definir senha" para usuário criado via PDV/Admin (sem senha).
   * Cria emailJob INSCRICAO_CONFIRMADA_NOVA_CONTA com link para /definir-senha.
   */
  async gerarTokenParaNovoUsuario(params: {
    usuarioId: string;
    email: string;
    nome: string;
    inscricaoId: string;
    nomeEvento: string;
    numeroPeito: number | null;
    dedupeKey: string;
  }): Promise<void> {
    // Invalidar tokens anteriores não usados
    await prisma.passwordResetToken.updateMany({
      where: { usuarioId: params.usuarioId, usedAt: null },
      data: { usedAt: new Date() },
    });

    const token = generateOpaqueToken();
    const tokenHash = hashToken(token);
    const expiresAt = new Date(Date.now() + env.RESET_TOKEN_TTL_MIN * 60 * 1000);

    await prisma.passwordResetToken.create({
      data: {
        usuarioId: params.usuarioId,
        tokenHash,
        expiresAt,
        ip: null,
        userAgent: null,
      },
    });

    const redirect = encodeURIComponent(`/atleta/inscricoes/${params.inscricaoId}`);
    const link = `${env.FRONTEND_URL}/definir-senha?token=${token}&redirect=${redirect}`;

    await prisma.emailJob.create({
      data: {
        type: 'INSCRICAO_CONFIRMADA_NOVA_CONTA',
        to: params.email,
        dedupeKey: params.dedupeKey,
        payloadJson: {
          nome: params.nome,
          nomeEvento: params.nomeEvento,
          numeroPeito: params.numeroPeito,
          link,
        },
      },
    });
  },

  /**
   * Redefinir senha com token válido.
   * - Valida existência, não uso e expiração.
   * - Atualiza senha com bcrypt.
   * - Marca token como usado.
   * - Revoga todas as sessões ativas do usuário.
   */
  async resetPassword(token: string, novaSenha: string): Promise<{ usuarioId: string; tipo: string }> {
    const tokenHash = hashToken(token);

    const resetToken = await prisma.passwordResetToken.findFirst({
      where: { tokenHash },
      include: { usuario: { select: { id: true, status: true, tipo: true } } },
    });

    if (!resetToken) throw new Error('TOKEN_INVALIDO');
    if (resetToken.usedAt !== null) throw new Error('TOKEN_INVALIDO');
    if (resetToken.expiresAt < new Date()) throw new Error('TOKEN_INVALIDO');
    if (resetToken.usuario.status !== 'ATIVO') throw new Error('TOKEN_INVALIDO');

    const senhaHash = await hashPassword(novaSenha);

    // Atualizar senha, marcar token como usado e revogar sessões em paralelo
    await Promise.all([
      prisma.usuario.update({
        where: { id: resetToken.usuarioId },
        data: { senha: senhaHash },
      }),
      prisma.passwordResetToken.update({
        where: { id: resetToken.id },
        data: { usedAt: new Date() },
      }),
      prisma.sessao.updateMany({
        where: { usuarioId: resetToken.usuarioId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    return { usuarioId: resetToken.usuarioId, tipo: resetToken.usuario.tipo };
  },
};
