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
   * Padrão: respond-fast + process-in-background.
   * O handler valida, faz lookup no DB + idempotência, responde 200 ao MP
   * e delega todo o processamento pesado a uma função assíncrona em background.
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

      console.log(`[Webhook MP] Recebido pagamento ${mercadopagoId}`);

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

      // 3. Verificar idempotência
      const statusInterno = paymentService.mapearStatus(mpPayment.status);

      if (pagamento.status === statusInterno || pagamento.status === 'APROVADO') {
        console.log(`[Webhook MP] Já processado (${pagamento.status}), ignorando`);
        return reply.status(200).send({ received: true, message: 'Ja processado' });
      }

      // ─── RESPONDE AO MERCADO PAGO IMEDIATAMENTE ──────────────────────────
      // Idempotência verificada — o MP recebe 200 sem esperar o processamento
      // pesado (update DB, contadores atomicos, numero de peito, EmailJob).
      reply.status(200).send({ received: true, pagamentoId: pagamento.id, status: statusInterno });

      // ─── PROCESSAMENTO PESADO EM BACKGROUND ──────────────────────────────
      // Sem await — executa após o reply já ter sido enviado.
      processarWebhookEmBackground({
        pagamento,
        pagamentoId: pagamento.id,
        mpStatus: mpPayment.status,
        statusInterno,
        mpDateApproved: mpPayment.dateApproved,
        webhookBody: body,
      }).catch(err => {
        console.error('[Webhook BG] Erro no processamento background:', err);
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
