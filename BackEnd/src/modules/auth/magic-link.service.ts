import { prisma } from '../../config/database.js';
import { env } from '../../config/env.js';
import { generateOpaqueToken, hashToken } from '../../utils/crypto.js';
import { emitirSessao } from './session.service.js';
import { enqueueEmailJob } from '../../queues/email.queue.js';

const TTL_MINUTOS = 15;

/**
 * Cria um MagicLinkToken no banco e retorna a URL completa do link.
 * NÃO cria EmailJob — use quando quiser embutir o link em outro email.
 */
export async function criarTokenMagicLink(
  usuarioId: string,
  redirect?: string,
  ip?: string,
  userAgent?: string
): Promise<string> {
  const token = generateOpaqueToken();
  const tokenHash = hashToken(token);
  const expiresAt = new Date(Date.now() + TTL_MINUTOS * 60 * 1000);

  await prisma.magicLinkToken.create({
    data: {
      usuarioId,
      tokenHash,
      redirect: redirect ?? null,
      expiresAt,
      ip: ip ?? null,
      userAgent: userAgent ?? null,
    },
  });

  const redirectParam = redirect ? `&redirect=${encodeURIComponent(redirect)}` : '';
  return `${env.FRONTEND_URL}/magic?token=${token}${redirectParam}`;
  // IMPORTANTE: nunca logar o token em nenhuma circunstância
}

/**
 * Gera um magic link e cria EmailJob MAGIC_LINK para envio pela fila.
 */
export async function gerarMagicLink(
  usuarioId: string,
  email: string,
  redirect?: string,
  ip?: string,
  userAgent?: string
): Promise<void> {
  const link = await criarTokenMagicLink(usuarioId, redirect, ip, userAgent);

  // Cancelar jobs de magic link anteriores ainda não enviados (evita envio duplo)
  await prisma.emailJob.deleteMany({
    where: {
      type: 'MAGIC_LINK',
      to: email,
      status: { in: ['PENDING', 'PROCESSING'] },
    },
  });

  await enqueueEmailJob({
    type: 'MAGIC_LINK',
    to: email,
    payloadJson: { link },
  });
}

/**
 * Consome um magic link: valida, autentica, revoga e marca como usado.
 * Retorna o usuário e a URL de redirect.
 */
export async function consumirMagicLink(
  token: string,
  reply: any,
  ip: string,
  userAgent: string
): Promise<{ redirect: string; usuario: { id: string; nome: string; email: string; tipo: string } }> {
  const tokenHash = hashToken(token);

  const magicLink = await prisma.magicLinkToken.findFirst({
    where: { tokenHash },
    include: {
      usuario: {
        select: { 
          id: true, nome: true, email: true, tipo: true, status: true,
          cpf: true, telefone: true, dataNascimento: true, sexo: true, cidade: true, estado: true
        },
      },
    },
  });

  if (!magicLink) throw new Error('TOKEN_INVALIDO');
  if (magicLink.usedAt !== null) throw new Error('TOKEN_INVALIDO');
  if (magicLink.expiresAt < new Date()) throw new Error('TOKEN_INVALIDO');
  if (magicLink.usuario.status !== 'ATIVO') throw new Error('TOKEN_INVALIDO');

  // Marcar como usado e verificar email atomicamente
  await prisma.$transaction([
    prisma.magicLinkToken.update({
      where: { id: magicLink.id },
      data: { usedAt: new Date() },
    }),
    prisma.usuario.update({
      where: { id: magicLink.usuarioId },
      data: { emailVerificado: true, ultimoAcesso: new Date() },
    }),
  ]);

  await emitirSessao(
    reply,
    { id: magicLink.usuario.id, tipo: magicLink.usuario.tipo },
    false,
    ip,
    userAgent
  );

  const { status: _, ...usuarioPublico } = magicLink.usuario;

  return {
    redirect: magicLink.redirect ?? '/atleta/inscricoes',
    usuario: usuarioPublico,
  };
}
