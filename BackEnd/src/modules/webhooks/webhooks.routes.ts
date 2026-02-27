import { FastifyInstance } from 'fastify';
import { prisma } from '../../config/database.js';
import { paymentService } from '../../services/payment.service.js';
import { reservationService } from '../../services/reservation.service.js';
import { numeroPeitoService } from '../../services/numero-peito.service.js';
import { criarTokenMagicLink } from '../auth/magic-link.service.js';

// ============================================
// WEBHOOK MERCADO PAGO (IDEMPOTENTE)
// ============================================

export async function webhooksRoutes(app: FastifyInstance) {

  /**
   * POST /api/webhooks/mercadopago
   * Receber notificacoes do Mercado Pago
   *
   * IMPORTANTE: Este endpoint e idempotente gracas ao campo
   * mercadopagoId UNIQUE no modelo Pagamento.
   */
  app.post('/mercadopago', async (request, reply) => {
    try {
      const body = request.body as any;

      console.log('[Webhook MP] Recebido:', JSON.stringify(body, null, 2));

      // Verificar tipo de notificacao
      if (body.type !== 'payment' || !body.data?.id) {
        // Pode ser outro tipo de notificacao (merchant_order, etc)
        console.log('[Webhook MP] Ignorando notificacao tipo:', body.type);
        return reply.status(200).send({ received: true });
      }

      const mercadopagoId = String(body.data.id);

      console.log(`[Webhook MP] Processando pagamento ${mercadopagoId}`);

      // 1. Consultar pagamento no Mercado Pago para obter status atual
      const mpPayment = await paymentService.consultarPagamento(mercadopagoId);

      console.log(`[Webhook MP] Status MP: ${mpPayment.status} - Ref: ${mpPayment.externalReference}`);

      // 2. Buscar pagamento no banco pelo mercadopagoId
      const inscricaoSelect = {
        id: true,
        categoriaId: true,
        eventoId: true,
        status: true,
        email: true,
        nomeAtleta: true,
        usuarioId: true,
        numero: true,
        evento: { select: { titulo: true } },
      } as const;

      let pagamento = await prisma.pagamento.findUnique({
        where: { mercadopagoId },
        include: { inscricao: { select: inscricaoSelect } },
      });

      // Se nao encontrar pelo mercadopagoId, tentar pelo external_reference (inscricaoId)
      if (!pagamento && mpPayment.externalReference) {
        pagamento = await prisma.pagamento.findFirst({
          where: {
            inscricaoId: mpPayment.externalReference,
            mercadopagoId: null,
            status: 'PENDENTE',
          },
          include: { inscricao: { select: inscricaoSelect } },
        });

        // Atualizar com o mercadopagoId
        if (pagamento) {
          await prisma.pagamento.update({
            where: { id: pagamento.id },
            data: { mercadopagoId }
          });
        }
      }

      if (!pagamento) {
        console.log(`[Webhook MP] Pagamento nao encontrado: ${mercadopagoId}`);
        // Retornar 200 para o MP nao reenviar
        return reply.status(200).send({ received: true, message: 'Pagamento nao encontrado' });
      }

      // 3. Verificar se ja foi processado (IDEMPOTENCIA)
      const statusInterno = paymentService.mapearStatus(mpPayment.status);

      if (pagamento.status === statusInterno) {
        console.log(`[Webhook MP] Pagamento ja processado com status ${statusInterno}`);
        return reply.status(200).send({ received: true, message: 'Ja processado' });
      }

      if (pagamento.status === 'APROVADO') {
        console.log(`[Webhook MP] Pagamento ja aprovado, ignorando`);
        return reply.status(200).send({ received: true, message: 'Ja aprovado' });
      }

      // 4. Atualizar pagamento
      await prisma.pagamento.update({
        where: { id: pagamento.id },
        data: {
          status: statusInterno,
          gatewayStatus: mpPayment.status,
          pagamentoEm: mpPayment.status === 'approved' ? new Date(mpPayment.dateApproved || Date.now()) : null,
          webhookRecebido: body,
          webhookProcessadoEm: new Date(),
        }
      });

      console.log(`[Webhook MP] Pagamento ${pagamento.id} atualizado para ${statusInterno}`);

      // 5. Se APROVADO, confirmar inscricao
      if (mpPayment.status === 'approved' && pagamento.inscricao.status !== 'CONFIRMADA') {
        console.log(`[Webhook MP] Confirmando inscricao ${pagamento.inscricao.id}`);

        // Atualizar inscricao
        await prisma.inscricao.update({
          where: { id: pagamento.inscricao.id },
          data: {
            status: 'CONFIRMADA',
            confirmadaEm: new Date(),
          }
        });

        // Atualizar contadores da categoria
        await reservationService.confirmarInscricao(pagamento.inscricao.categoriaId);

        // Gerar numero de peito (com lock para evitar duplicados)
        const proximoNumero = await numeroPeitoService.gerarNumero(
          pagamento.inscricao.id,
          pagamento.inscricao.eventoId
        );

        console.log(`[Webhook MP] Inscricao confirmada! Numero: #${proximoNumero}`);

        // Criar EmailJob de confirmação com magic link embutido (dedupeKey evita duplicatas)
        const dedupeKey = `INSCRICAO_CONFIRMADA:${pagamento.inscricao.id}`;
        const jobExiste = await prisma.emailJob.findUnique({ where: { dedupeKey } });
        if (!jobExiste) {
          // Gerar magic link de acesso para embutir no email de confirmação
          const linkAcesso = await criarTokenMagicLink(
            pagamento.inscricao.usuarioId,
            `/atleta/inscricoes/${pagamento.inscricao.id}`
          );

          await prisma.emailJob.create({
            data: {
              type: 'INSCRICAO_CONFIRMADA',
              to: pagamento.inscricao.email,
              dedupeKey,
              payloadJson: {
                nome: pagamento.inscricao.nomeAtleta,
                nomeEvento: pagamento.inscricao.evento.titulo,
                numeroPeito: proximoNumero,
                linkAcesso,
              },
            },
          });
        }
      }

      // 6. Se CANCELADO/RECUSADO e inscricao estava reservada, liberar vaga reservada
      if (['cancelled', 'rejected'].includes(mpPayment.status)) {
        if (['RESERVADA', 'PENDENTE_PAGAMENTO'].includes(pagamento.inscricao.status)) {
          console.log(`[Webhook MP] Pagamento ${mpPayment.status}, liberando vaga reservada`);

          await prisma.inscricao.update({
            where: { id: pagamento.inscricao.id },
            data: { status: 'CANCELADA', canceladaEm: new Date() },
          });

          await reservationService.liberarVagaReservada(pagamento.inscricao.categoriaId);
        }
      }

      // 7. Se REEMBOLSADO/ESTORNADO (chargeback ou confirmação do MP), fechar ciclo
      if (['refunded', 'charged_back'].includes(mpPayment.status)) {
        if (pagamento.inscricao.status === 'CONFIRMADA') {
          console.log(`[Webhook MP] Pagamento ${mpPayment.status}, liberando vaga confirmada`);

          await prisma.inscricao.update({
            where: { id: pagamento.inscricao.id },
            data: { status: 'REEMBOLSADA', canceladaEm: new Date() },
          });

          await reservationService.cancelarInscricaoConfirmada(pagamento.inscricao.categoriaId);
        }

        // Atualizar reembolsoEm se ainda não foi marcado (ex: chargeback sem reembolso manual)
        await prisma.pagamento.update({
          where: { id: pagamento.id },
          data: { reembolsoEm: pagamento.reembolsoEm ?? new Date() },
        });
      }

      return reply.status(200).send({
        received: true,
        pagamentoId: pagamento.id,
        status: statusInterno
      });

    } catch (error: any) {
      console.error('[Webhook MP] Erro:', error);
      // Retornar 200 mesmo com erro para evitar reenvios do MP
      // O erro sera logado e pode ser investigado depois
      return reply.status(200).send({
        received: true,
        error: error.message
      });
    }
  });

  /**
   * GET /api/webhooks/mercadopago
   * Endpoint de verificacao (MP pode fazer GET para testar)
   */
  app.get('/mercadopago', async (request, reply) => {
    return reply.send({ status: 'ok', message: 'Webhook Mercado Pago ativo' });
  });
}
