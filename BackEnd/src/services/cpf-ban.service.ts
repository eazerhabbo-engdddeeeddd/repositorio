import { prisma } from '../config/database.js';
import { hashCpf, normalizeCpf } from '../utils/cpf.js';

export async function isCpfBanned(cpf: string): Promise<boolean> {
  const cpfHash = hashCpf(cpf);
  const ban = await prisma.cpfBan.findFirst({
    where: { cpfHash, status: 'ATIVO' },
    select: { id: true },
  });
  return ban !== null;
}

export async function banCpf(params: {
  cpf: string;
  motivo?: string;
  adminId?: string;
  ip?: string;
  userAgent?: string;
}): Promise<{ id: string }> {
  const norm = normalizeCpf(params.cpf);
  const cpfHash = hashCpf(norm);
  const cpfLast4 = norm.slice(-4);

  // Buscar nome do usuário pelo CPF para exibir na listagem de banimentos
  const usuario = await prisma.usuario.findUnique({
    where: { cpf: norm },
    select: { nome: true },
  });
  const nomeBanido = usuario?.nome ?? null;

  const ban = await prisma.cpfBan.upsert({
    where: { cpfHash },
    create: {
      cpfHash,
      cpfLast4,
      nomeBanido,
      motivo: params.motivo,
      status: 'ATIVO',
      banidoPorId: params.adminId,
      ip: params.ip,
      userAgent: params.userAgent,
    },
    update: {
      status: 'ATIVO',
      nomeBanido,
      motivo: params.motivo,
      banidoPorId: params.adminId,
      banidoEm: new Date(),
      revogadoEm: null,
      ip: params.ip,
      userAgent: params.userAgent,
    },
    select: { id: true },
  });

  await prisma.logAuditoria.create({
    data: {
      usuarioId: params.adminId,
      tipo: 'OUTRO',
      entidade: 'CpfBan',
      descricao: `CPF ***${cpfLast4} banido`,
      dadosDepois: { cpfLast4, motivo: params.motivo ?? null },
      ipAddress: params.ip,
      userAgent: params.userAgent,
    },
  });

  return { id: ban.id };
}

export async function checkCpfsBatch(
  cpfs: string[]
): Promise<Record<string, string | null>> {
  const entries = cpfs.map(cpf => {
    const norm = normalizeCpf(cpf);
    return { cpf: norm, hash: hashCpf(norm) };
  });

  const bans = await prisma.cpfBan.findMany({
    where: { cpfHash: { in: entries.map(e => e.hash) }, status: 'ATIVO' },
    select: { id: true, cpfHash: true },
  });

  const hashToBanId = new Map(bans.map(b => [b.cpfHash, b.id]));

  const result: Record<string, string | null> = {};
  for (const { cpf, hash } of entries) {
    result[cpf] = hashToBanId.get(hash) ?? null;
  }
  return result;
}

export async function unbanCpf(params: {
  cpf: string;
  adminId?: string;
  ip?: string;
  userAgent?: string;
}): Promise<void> {
  const norm = normalizeCpf(params.cpf);
  const cpfHash = hashCpf(norm);
  const cpfLast4 = norm.slice(-4);

  await prisma.cpfBan.updateMany({
    where: { cpfHash, status: 'ATIVO' },
    data: { status: 'REVOGADO', revogadoEm: new Date() },
  });

  await prisma.logAuditoria.create({
    data: {
      usuarioId: params.adminId,
      tipo: 'OUTRO',
      entidade: 'CpfBan',
      descricao: `Ban do CPF ***${cpfLast4} revogado`,
      dadosDepois: { cpfLast4 },
      ipAddress: params.ip,
      userAgent: params.userAgent,
    },
  });
}

export async function listBans(statusFiltro?: 'ATIVO' | 'REVOGADO') {
  return prisma.cpfBan.findMany({
    where: statusFiltro ? { status: statusFiltro } : undefined,
    orderBy: { banidoEm: 'desc' },
    select: {
      id: true,
      cpfLast4: true,
      nomeBanido: true,
      motivo: true,
      status: true,
      banidoEm: true,
      revogadoEm: true,
      banidoPor: { select: { nome: true } },
    },
  });
}

export async function unbanCpfById(params: {
  banId: string;
  adminId?: string;
  ip?: string;
  userAgent?: string;
}): Promise<void> {
  const ban = await prisma.cpfBan.findUnique({
    where: { id: params.banId },
    select: { cpfLast4: true },
  });

  await prisma.cpfBan.update({
    where: { id: params.banId },
    data: { status: 'REVOGADO', revogadoEm: new Date() },
  });

  await prisma.logAuditoria.create({
    data: {
      usuarioId: params.adminId,
      tipo: 'OUTRO',
      entidade: 'CpfBan',
      descricao: `Ban do CPF ***${ban?.cpfLast4 ?? '??'} revogado`,
      dadosDepois: { banId: params.banId },
      ipAddress: params.ip,
      userAgent: params.userAgent,
    },
  });
}
