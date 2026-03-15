import { FastifyInstance } from 'fastify';
import { prisma } from '../../config/database.js';
import { env } from '../../config/env.js';
import { adminMiddleware } from '../../middlewares/auth.middleware.js';
import { uploadsService } from './uploads.service.js';
import { presignSchema, confirmSchema, type TipoUpload } from './uploads.schemas.js';

export async function uploadsRoutes(app: FastifyInstance) {
  /**
   * POST /api/uploads/presign
   * Gerar URL assinada para upload direto no R2
   */
  app.post('/presign', { preHandler: [adminMiddleware] }, async (request, reply) => {
    try {
      const data = presignSchema.parse(request.body);

      console.log(`[Uploads] Gerando presigned URL: tipo=${data.tipo} evento=${data.eventoId}`);

      // Verificar se evento existe
      const evento = await prisma.evento.findUnique({
        where: { id: data.eventoId },
        select: { id: true },
      });

      if (!evento) {
        return reply.status(404).send({
          success: false,
          error: 'Evento não encontrado',
        });
      }

      // Gerar key e URL assinada
      const key = uploadsService.gerarKey(
        data.eventoId,
        data.tipo,
        data.fileName,
        data.contentType
      );

      const expiresIn = data.tipo === 'percurso' ? 600 : 60;
      const uploadUrl = await uploadsService.getPresignedPutUrl(key, data.contentType, expiresIn);

      console.log(`[Uploads] URL gerada: ${key}`);

      return reply.status(200).send({
        success: true,
        key,
        uploadUrl,
        expiresIn: 60,
      });
    } catch (error: any) {
      console.error('[Uploads] Erro ao gerar presigned URL:', error.message);

      return reply.status(500).send({
        success: false,
        error: 'Erro ao gerar URL de upload',
      });
    }
  });

  /**
   * POST /api/uploads/upload
   * Upload de imagem via backend (evita CORS do R2)
   */
  app.post('/upload', { preHandler: [adminMiddleware] }, async (request, reply) => {
    try {
      // Processar todas as partes do multipart
      const parts = request.parts();

      let fileBuffer: Buffer | null = null;
      let fileName = '';
      let mimeType = '';
      let eventoId = '';
      let tipo = '';

      for await (const part of parts) {
        if (part.type === 'file') {
          // É um arquivo
          const chunks: Buffer[] = [];
          for await (const chunk of part.file) {
            chunks.push(chunk);
          }
          fileBuffer = Buffer.concat(chunks);
          fileName = part.filename;
          mimeType = part.mimetype;
        } else {
          // É um campo
          if (part.fieldname === 'eventoId') {
            eventoId = part.value as string;
          } else if (part.fieldname === 'tipo') {
            tipo = part.value as string;
          }
        }
      }

      if (!fileBuffer) {
        return reply.status(400).send({
          success: false,
          error: 'Nenhum arquivo enviado',
        });
      }

      if (!eventoId || !tipo) {
        return reply.status(400).send({
          success: false,
          error: 'eventoId e tipo são obrigatórios',
        });
      }

      // Validar tipo
      if (!['card', 'kit', 'banner', 'percurso'].includes(tipo)) {
        return reply.status(400).send({
          success: false,
          error: 'Tipo inválido. Use: card, kit, banner ou percurso',
        });
      }

      // Verificar se evento existe
      const evento = await prisma.evento.findUnique({
        where: { id: eventoId },
        select: { id: true },
      });

      if (!evento) {
        return reply.status(404).send({
          success: false,
          error: 'Evento não encontrado',
        });
      }

      // Comprimir imagens antes do upload
      if (tipo !== 'percurso' && mimeType.startsWith('image/')) {
        const sharp = (await import('sharp')).default;
        const dims: Record<string, [number, number]> = {
          card:   [800,  800],
          kit:    [1200, 800],
          banner: [1400, 500],
        };
        const [w, h] = dims[tipo] ?? [1200, 800];
        fileBuffer = await sharp(fileBuffer)
          .resize(w, h, { fit: 'inside', withoutEnlargement: true })
          .webp({ quality: 85 })
          .toBuffer();
        mimeType = 'image/webp';
      }

      // Gerar key (usa mimeType atualizado → extensão .webp)
      const key = uploadsService.gerarKey(
        eventoId,
        tipo as TipoUpload,
        fileName,
        mimeType
      );

      console.log(`[Uploads] Fazendo upload: ${key}`);

      // Upload para R2
      await uploadsService.uploadFile(key, fileBuffer, mimeType);

      // Salvar key no banco
      const eventoAtualizado = await uploadsService.salvarKeyNoEvento(
        eventoId,
        tipo as TipoUpload,
        key
      );

      console.log(`[Uploads] Upload concluído: ${tipo} para evento ${eventoId}`);

      return reply.status(200).send({
        success: true,
        message: 'Imagem enviada com sucesso',
        evento: eventoAtualizado,
      });
    } catch (error: any) {
      console.error('[Uploads] Erro no upload:', error.message);

      return reply.status(500).send({
        success: false,
        error: 'Erro ao fazer upload da imagem',
      });
    }
  });

  /**
   * POST /api/uploads/confirm
   * Confirmar upload e salvar key no banco
   */
  app.post('/confirm', { preHandler: [adminMiddleware] }, async (request, reply) => {
    try {
      const data = confirmSchema.parse(request.body);

      console.log(`[Uploads] Confirmando upload: tipo=${data.tipo} key=${data.key}`);

      // Validar que a key pertence ao evento
      const keyValida = uploadsService.validateKeyOwnership(
        data.eventoId,
        data.tipo,
        data.key
      );

      if (!keyValida) {
        return reply.status(400).send({
          success: false,
          error: 'Key inválida para este evento',
        });
      }

      // Salvar key no banco
      const evento = await uploadsService.salvarKeyNoEvento(
        data.eventoId,
        data.tipo,
        data.key
      );

      console.log(`[Uploads] Upload confirmado: ${data.tipo} para evento ${data.eventoId}`);

      return reply.status(200).send({
        success: true,
        message: 'Imagem salva com sucesso',
        evento,
      });
    } catch (error: any) {
      console.error('[Uploads] Erro ao confirmar upload:', error.message);

      return reply.status(500).send({
        success: false,
        error: 'Erro ao confirmar upload',
      });
    }
  });

  /**
   * GET /api/uploads/file/*
   * Proxy para servir arquivos do R2 (público)
   */
  app.get('/file/*', async (request, reply) => {
    try {
      // Pegar tudo depois de /file/
      const fullUrl = request.url;
      const keyEncoded = fullUrl.replace('/api/uploads/file/', '');
      const decodedKey = decodeURIComponent(keyEncoded);

      console.log('[Uploads Proxy] URL:', fullUrl);
      console.log('[Uploads Proxy] Key:', decodedKey);

      const { stream, contentType, contentLength } =
        await uploadsService.getFileStream(decodedKey);

      reply.header('Content-Type', contentType);
      reply.header('Cache-Control', 'public, max-age=31536000, immutable');
      reply.header('Access-Control-Allow-Origin', '*');

      if (contentLength) {
        reply.header('Content-Length', contentLength);
      }

      return reply.send(stream);
    } catch (error: any) {
      console.error('[Uploads Proxy] Erro:', error.message);

      if (error.message === 'KEY_NAO_PERMITIDA') {
        return reply.status(403).send({ error: 'Acesso negado' });
      }

      return reply.status(404).send({ error: 'Arquivo não encontrado' });
    }
  });

  /**
   * GET /api/uploads/health
   * Diagnóstico (apenas desenvolvimento)
   */
  if (env.isDevelopment) {
    app.get('/health', async (request, reply) => {
      return reply.send({
        status: 'ok',
        bucket: env.R2_BUCKET,
        endpoint: env.R2_ENDPOINT,
        publicBaseUrl: env.R2_PUBLIC_BASE_URL || '(usando proxy)',
      });
    });
  }
}
