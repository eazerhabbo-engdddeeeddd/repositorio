import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { authMiddleware, adminMiddleware } from '../../middlewares/auth.middleware.js';
import { uploadsService } from '../uploads/uploads.service.js';
import { meKey } from '../auth/auth.routes.js';
import { cacheService } from '../../services/cache.service.js';

// Schema para atualização de perfil
const atualizarPerfilSchema = z.object({
  nome: z.string().min(3, 'Nome deve ter pelo menos 3 caracteres').optional(),
  telefone: z.string().optional().nullable(),
  dataNascimento: z.string().optional().nullable(),
  sexo: z.enum(['M', 'F']).optional().nullable(),
  cep: z.string().optional().nullable(),
  logradouro: z.string().optional().nullable(),
  numero: z.string().optional().nullable(),
  complemento: z.string().optional().nullable(),
  bairro: z.string().optional().nullable(),
  cidade: z.string().optional().nullable(),
  estado: z.string().max(2).optional().nullable(),
  equipe: z.string().optional().nullable(),
  pcd: z.boolean().optional(),
  tipoPcd: z.string().optional().nullable(),
  newsletter: z.boolean().optional(),
});

export async function usuariosRoutes(app: FastifyInstance) {
  // GET /api/usuarios - Listar usuarios (admin)
  app.get('/', { preHandler: [adminMiddleware] }, async (request, reply) => {
    const usuarios = await prisma.usuario.findMany({
      select: {
        id: true,
        nome: true,
        email: true,
        cpf: true,
        telefone: true,
        tipo: true,
        status: true,
        cidade: true,
        estado: true,
        criadoEm: true,
      },
      orderBy: {
        criadoEm: 'desc',
      },
    });

    return { usuarios };
  });

  // GET /api/usuarios/buscar?q= - Busca rápida de atletas (admin) por nome, CPF ou email
  app.get<{ Querystring: { q?: string } }>('/buscar', { preHandler: [adminMiddleware] }, async (request, reply) => {
    const q = (request.query.q ?? '').trim();
    if (q.length < 2) return reply.send({ usuarios: [] });

    const cpfLimpo = q.replace(/\D/g, '');

    const usuarios = await prisma.usuario.findMany({
      where: {
        tipo: 'ATLETA',
        status: 'ATIVO',
        OR: [
          { nome: { contains: q, mode: 'insensitive' } },
          { email: { contains: q, mode: 'insensitive' } },
          ...(cpfLimpo.length >= 3 ? [{ cpf: { contains: cpfLimpo } }] : []),
        ],
      },
      select: {
        id: true,
        nome: true,
        email: true,
        cpf: true,
        telefone: true,
        dataNascimento: true,
        sexo: true,
        cidade: true,
        estado: true,
      },
      take: 8,
      orderBy: { nome: 'asc' },
    });

    return reply.send({ usuarios });
  });

  // GET /api/usuarios/me - Dados do usuario logado
  app.get('/me', async (request, reply) => {
    // TODO: Implementar com autenticacao
    return reply.status(501).send({
      message: 'Perfil - Em desenvolvimento',
    });
  });

  // PUT /api/usuarios/me - Atualizar perfil
  app.put('/me', { preHandler: [authMiddleware] }, async (request, reply) => {
    try {
      const body = atualizarPerfilSchema.parse(request.body);
      const usuarioId = request.usuario!.id;

      // Preparar dados para atualização
      const dadosAtualizacao: Record<string, unknown> = {};

      // Campos de texto
      if (body.nome !== undefined) dadosAtualizacao.nome = body.nome;
      if (body.telefone !== undefined) dadosAtualizacao.telefone = body.telefone || null;
      if (body.sexo !== undefined) dadosAtualizacao.sexo = body.sexo || null;
      if (body.cep !== undefined) dadosAtualizacao.cep = body.cep || null;
      if (body.logradouro !== undefined) dadosAtualizacao.logradouro = body.logradouro || null;
      if (body.numero !== undefined) dadosAtualizacao.numero = body.numero || null;
      if (body.complemento !== undefined) dadosAtualizacao.complemento = body.complemento || null;
      if (body.bairro !== undefined) dadosAtualizacao.bairro = body.bairro || null;
      if (body.cidade !== undefined) dadosAtualizacao.cidade = body.cidade || null;
      if (body.estado !== undefined) dadosAtualizacao.estado = body.estado || null;
      if (body.equipe !== undefined) dadosAtualizacao.equipe = body.equipe || null;
      if (body.newsletter !== undefined) dadosAtualizacao.newsletter = body.newsletter;

      // Data de nascimento
      if (body.dataNascimento !== undefined) {
        dadosAtualizacao.dataNascimento = body.dataNascimento ? new Date(body.dataNascimento) : null;
      }

      // PCD - se false, limpar tipoPcd
      if (body.pcd !== undefined) {
        dadosAtualizacao.pcd = body.pcd;
        if (!body.pcd) {
          dadosAtualizacao.tipoPcd = null;
        }
      }
      if (body.tipoPcd !== undefined && body.pcd !== false) {
        dadosAtualizacao.tipoPcd = body.tipoPcd || null;
      }

      const usuario = await prisma.usuario.update({
        where: { id: usuarioId },
        data: dadosAtualizacao,
        select: {
          id: true,
          nome: true,
          email: true,
          cpf: true,
          telefone: true,
          tipo: true,
          status: true,
          avatar: true,
          dataNascimento: true,
          sexo: true,
          cep: true,
          logradouro: true,
          numero: true,
          complemento: true,
          bairro: true,
          cidade: true,
          estado: true,
          equipe: true,
          pcd: true,
          tipoPcd: true,
          newsletter: true,
          criadoEm: true,
        },
      });

      await cacheService.del(meKey(usuarioId));

      return reply.send({
        message: 'Perfil atualizado com sucesso',
        usuario,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({
          error: 'Dados inválidos',
          details: error.errors,
          statusCode: 400,
        });
      }
      console.error('Erro ao atualizar perfil:', error);
      return reply.status(500).send({
        error: 'Erro interno do servidor',
        statusCode: 500,
      });
    }
  });

  // POST /api/usuarios/me/avatar - Atualizar foto de perfil
  app.post('/me/avatar', { preHandler: [authMiddleware] }, async (request, reply) => {
    try {
      const usuarioId = request.usuario!.id;

      let fileBuffer: Buffer | null = null;
      let mimeType = '';

      const parts = request.parts();
      for await (const part of parts) {
        if (part.type === 'file') {
          const chunks: Buffer[] = [];
          for await (const chunk of part.file) chunks.push(chunk);
          fileBuffer = Buffer.concat(chunks);
          mimeType = part.mimetype;
        }
      }

      if (!fileBuffer) {
        return reply.status(400).send({ error: 'Nenhum arquivo enviado' });
      }
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)) {
        return reply.status(400).send({ error: 'Formato inválido. Use JPEG, PNG ou WebP' });
      }
      if (fileBuffer.byteLength > 5 * 1024 * 1024) {
        return reply.status(400).send({ error: 'Imagem muito grande (máx. 5 MB)' });
      }

      const key = `usuarios/${usuarioId}/avatar/${Date.now()}.jpg`;
      await uploadsService.uploadFile(key, fileBuffer, mimeType);

      const avatarUrl = uploadsService.buildPublicUrl(key)!;

      await prisma.usuario.update({
        where: { id: usuarioId },
        data: { avatar: avatarUrl },
      });

      await cacheService.del(meKey(usuarioId));

      return reply.send({ avatarUrl });
    } catch (error: any) {
      console.error('[Avatar] Erro:', error.message);
      return reply.status(500).send({ error: 'Erro ao salvar foto de perfil' });
    }
  });

  // GET /api/usuarios/:id - Buscar usuario por ID (admin)
  app.get<{ Params: { id: string } }>('/:id', { preHandler: [adminMiddleware] }, async (request, reply) => {
    const { id } = request.params;

    const usuario = await prisma.usuario.findUnique({
      where: { id },
      select: {
        id: true,
        nome: true,
        email: true,
        cpf: true,
        telefone: true,
        tipo: true,
        status: true,
        dataNascimento: true,
        sexo: true,
        cidade: true,
        estado: true,
        equipe: true,
        pcd: true,
        tipoPcd: true,
        criadoEm: true,
        ultimoAcesso: true,
        _count: {
          select: {
            inscricoes: true,
          },
        },
      },
    });

    if (!usuario) {
      return reply.status(404).send({
        error: 'Usuario nao encontrado',
      });
    }

    return { usuario };
  });
}
