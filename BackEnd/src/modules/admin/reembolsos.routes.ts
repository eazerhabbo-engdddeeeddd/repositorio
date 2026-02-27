import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { adminMiddleware } from '../../middlewares/auth.middleware.js';
import { refundInscricao } from '../../services/refund.service.js';

export async function reembolsosRoutes(app: FastifyInstance) {

  // POST /api/admin/inscricoes/:id/reembolso
  app.post<{ Params: { id: string } }>(
    '/:id/reembolso',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      const { id } = request.params;

      const body = z.object({
        motivo: z.string().min(1, 'Motivo é obrigatório'),
        valorCentavos: z.number().int().positive().optional(),
      }).parse(request.body);

      const result = await refundInscricao({
        inscricaoId: id,
        adminId: request.usuario!.id,
        motivo: body.motivo,
        amountCentavos: body.valorCentavos,
        ip: request.ip,
        userAgent: request.headers['user-agent'],
      });

      return reply.send(result);
    }
  );
}
