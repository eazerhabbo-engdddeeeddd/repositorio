import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { adminMiddleware } from '../../middlewares/auth.middleware.js';
import { banCpf, unbanCpf, unbanCpfById, listBans, checkCpfsBatch } from '../../services/cpf-ban.service.js';

const cpfSchema = z.string().min(11).transform((v) => v.replace(/\D/g, ''));

export async function cpfBansRoutes(app: FastifyInstance) {

  // GET /api/admin/cpf-bans?status=ATIVO|REVOGADO
  app.get('/', { preHandler: [adminMiddleware] }, async (request, reply) => {
    const { status } = request.query as { status?: string };
    const filtro = status === 'ATIVO' || status === 'REVOGADO' ? status : undefined;
    const bans = await listBans(filtro);
    return reply.send({ bans });
  });

  // POST /api/admin/cpf-bans — banir CPF
  app.post('/', { preHandler: [adminMiddleware] }, async (request, reply) => {
    const body = z.object({
      cpf: cpfSchema,
      motivo: z.string().optional(),
    }).parse(request.body);

    const { id: banId } = await banCpf({
      cpf: body.cpf,
      motivo: body.motivo,
      adminId: request.usuario?.id,
      ip: request.ip,
      userAgent: request.headers['user-agent'],
    });

    return reply.status(201).send({ ok: true, banId });
  });

  // POST /api/admin/cpf-bans/check-batch — verificar status de ban de múltiplos CPFs
  app.post('/check-batch', { preHandler: [adminMiddleware] }, async (request, reply) => {
    const { cpfs } = z.object({ cpfs: z.array(z.string()).max(500) }).parse(request.body);
    const result = await checkCpfsBatch(cpfs);
    return reply.send({ result });
  });

  // POST /api/admin/cpf-bans/unban — desbanir por CPF completo
  app.post('/unban', { preHandler: [adminMiddleware] }, async (request, reply) => {
    const body = z.object({ cpf: cpfSchema }).parse(request.body);

    await unbanCpf({
      cpf: body.cpf,
      adminId: request.usuario?.id,
      ip: request.ip,
      userAgent: request.headers['user-agent'],
    });

    return reply.send({ ok: true });
  });

  // POST /api/admin/cpf-bans/:id/unban — desbanir por ID do ban (usado na listagem)
  app.post<{ Params: { id: string } }>('/:id/unban', { preHandler: [adminMiddleware] }, async (request, reply) => {
    await unbanCpfById({
      banId: request.params.id,
      adminId: request.usuario?.id,
      ip: request.ip,
      userAgent: request.headers['user-agent'],
    });

    return reply.send({ ok: true });
  });
}
