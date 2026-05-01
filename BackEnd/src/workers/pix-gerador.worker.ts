/**
 * pix-gerador.worker.ts
 *
 * Gera PIX (QR code) de forma assíncrona para pagamentos que falharam
 * na geração síncrona durante o checkout.
 *
 * Comportamento: a cada tick, busca Pagamentos PIX sem QR code e tenta
 * chamar o gateway. Retenta automaticamente enquanto o pagamento não expirar.
 */

import { prisma } from '../config/database.js';
import { paymentGateway } from '../services/gateway/index.js';
import { env } from '../config/env.js';

const BATCH_SIZE = 5;
const INTERVAL_MS = 10_000;

let _timer: ReturnType<typeof setInterval> | null = null;

async function processarPixPendentes(): Promise<void> {
  const agora = new Date();

  const pendentes = await prisma.pagamento.findMany({
    where: {
      metodoPagamento: 'PIX',
      pixQrCode: null,
      status: 'PENDENTE',
      expiresEm: { gt: agora },
    },
    include: {
      pedido: {
        select: {
          id: true,
          evento: { select: { titulo: true } },
          inscricoes: {
            select: { nomeAtleta: true, email: true, cpf: true },
            take: 1,
          },
        },
      },
      inscricao: {
        select: {
          id: true,
          nomeAtleta: true,
          email: true,
          cpf: true,
          evento: { select: { titulo: true } },
        },
      },
    },
    take: BATCH_SIZE,
    orderBy: { criadoEm: 'asc' },
  });

  for (const pag of pendentes) {
    let email: string;
    let cpf: string;
    let nomeCompleto: string;
    let descricao: string;
    let inscricaoId: string;

    if (pag.pedido && pag.pedido.inscricoes.length > 0) {
      const insc = pag.pedido.inscricoes[0];
      email = insc.email;
      cpf = insc.cpf;
      nomeCompleto = insc.nomeAtleta;
      descricao = `${pag.pedido.evento?.titulo ?? 'Evento'} — ingresso(s)`;
      inscricaoId = pag.pedidoId!;
    } else if (pag.inscricao) {
      email = pag.inscricao.email;
      cpf = pag.inscricao.cpf;
      nomeCompleto = pag.inscricao.nomeAtleta;
      descricao = pag.inscricao.evento?.titulo ?? 'Inscrição ContaPassos';
      inscricaoId = pag.inscricaoId!;
    } else {
      continue;
    }

    const minutosRestantes = Math.max(
      1,
      Math.round((pag.expiresEm!.getTime() - Date.now()) / 60_000),
    );

    try {
      const pixResult = await paymentGateway.criarPagamentoPix({
        inscricaoId,
        valorCentavos: pag.valor,
        email,
        cpf,
        nomeCompleto,
        descricao,
        vencimentoMinutos: minutosRestantes,
      });

      // updateMany com condição pixQrCode null para evitar sobrescrita em caso de corrida
      await prisma.pagamento.updateMany({
        where: { id: pag.id, pixQrCode: null },
        data: {
          ...(env.PAYMENT_GATEWAY === 'asaas'
            ? { gatewayId: pixResult.gatewayId }
            : { mercadopagoId: pixResult.gatewayId }),
          pixQrCode: pixResult.qrCode,
          pixQrCodeBase64: pixResult.qrCode,
          pixCopiaECola: pixResult.copiaECola,
          pixExpiresEm: pixResult.vencimento,
          expiresEm: pixResult.vencimento,
        },
      });

      console.log(`[PixGeradorWorker] PIX gerado: pagamentoId=${pag.id}`);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Erro desconhecido';
      console.error(`[PixGeradorWorker] Falha ao gerar PIX para pagamento ${pag.id}: ${message}`);
    }
  }
}

export function iniciarPixGeradorWorker(): void {
  if (_timer) return;
  _timer = setInterval(() => {
    processarPixPendentes().catch(console.error);
  }, INTERVAL_MS);
  console.log(`⚡ PixGeradorWorker: ativo (every ${INTERVAL_MS / 1000}s)`);
}

export function pararPixGeradorWorker(): void {
  if (_timer) {
    clearInterval(_timer);
    _timer = null;
  }
}
