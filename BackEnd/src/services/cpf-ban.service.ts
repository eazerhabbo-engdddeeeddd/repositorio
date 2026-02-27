import { prisma } from '../config/database.js';
import { hashCpf, normalizeCpf } from '../utils/cpf.js';
import * as reservationService from './reservation.service.js';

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
}): Promise<void> {
  const norm = normalizeCpf(params.cpf);
  const cpfHash = hashCpf(norm);
  const cpfLast4 = norm.slice(-4);

  await prisma.cpfBan.upsert({
    where: { cpfHash },
    create: {
      cpfHash,
      cpfLast4,
      motivo: params.motivo,
      status: 'ATIVO',
      banidoPorId: params.adminId,
      ip: params.ip,
      userAgent: params.userAgent,
    },
    update: {
      status: 'ATIVO',
      motivo: params.motivo,
      banidoPorId: params.adminId,
      banidoEm: new Date(),
      revogadoEm: null,
      ip: params.ip,
      userAgent: params.userAgent,
    },
  });

  const inscricoesCanceladas = await cancelarInscricoesBanimento(norm);

  await prisma.logAuditoria.create({
    data: {
      usuarioId: params.adminId,
      tipo: 'OUTRO',
      entidade: 'CpfBan',
      descricao: `CPF ***${cpfLast4} banido`,
      dadosDepois: { cpfLast4, motivo: params.motivo ?? null, inscricoesCanceladas },
      ipAddress: params.ip,
      userAgent: params.userAgent,
    },
  });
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

async function cancelarInscricoesBanimento(cpfRaw: string): Promise<number> {
  const inscricoes = await prisma.inscricao.findMany({
    where: {
      cpf: cpfRaw,
      status: { in: ['RESERVADA', 'PENDENTE_PAGAMENTO', 'AGUARDANDO_CONFIRMACAO', 'CONFIRMADA'] },
    },
    select: { id: true, status: true, categoriaId: true },
  });

  for (const inscricao of inscricoes) {
    await prisma.inscricao.update({
      where: { id: inscricao.id },
      data: { status: 'CANCELADA', canceladaEm: new Date() },
    });

    if (inscricao.status === 'CONFIRMADA') {
      await reservationService.cancelarInscricaoConfirmada(inscricao.categoriaId);
    } else {
      await reservationService.liberarVagaReservada(inscricao.categoriaId);
    }
  }

  return inscricoes.length;
}
