import { PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { Readable } from 'stream';
import { r2Client } from '../../config/r2.js';
import { prisma } from '../../config/database.js';
import { env } from '../../config/env.js';
import type { TipoUpload } from './uploads.schemas.js';

export class UploadsService {
  /**
   * Gerar key padronizada
   * Formato: eventos/{eventoId}/{tipo}/{timestamp}-{slug}.{ext}
   */
  gerarKey(
    eventoId: string,
    tipo: TipoUpload,
    fileName: string,
    contentType: string
  ): string {
    const timestamp = Date.now();
    const ext = this.contentTypeToExt(contentType);
    const slug = this.slugify(fileName.replace(/\.[^.]+$/, ''));

    return `eventos/${eventoId}/${tipo}/${timestamp}-${slug}.${ext}`;
  }

  /**
   * Gerar presigned URL para PUT direto no R2
   */
  async getPresignedPutUrl(key: string, contentType: string, expiresIn = 60): Promise<string> {
    const command = new PutObjectCommand({
      Bucket: env.R2_BUCKET,
      Key: key,
      ContentType: contentType,
    });

    return getSignedUrl(r2Client, command, { expiresIn });
  }

  /**
   * Upload de arquivo via backend (evita CORS)
   */
  async uploadFile(key: string, buffer: Buffer, contentType: string): Promise<void> {
    const command = new PutObjectCommand({
      Bucket: env.R2_BUCKET,
      Key: key,
      Body: buffer,
      ContentType: contentType,
    });

    await r2Client.send(command);
  }

  /**
   * Validar que a key pertence ao eventoId e tipo
   */
  validateKeyOwnership(
    eventoId: string,
    tipo: TipoUpload,
    key: string
  ): boolean {
    const prefixoEsperado = `eventos/${eventoId}/${tipo}/`;
    return key.startsWith(prefixoEsperado);
  }

  /**
   * Construir URL pública a partir da key
   */
  buildPublicUrl(key: string | null): string | null {
    if (!key) return null;

    if (env.R2_PUBLIC_BASE_URL) {
      return `${env.R2_PUBLIC_BASE_URL}/${key}`;
    }

    // Fallback: proxy via backend
    const backendUrl = env.BACKEND_URL || 'http://localhost:4000';
    return `${backendUrl}/api/uploads/file/${key}`;
  }

  /**
   * Salvar key no evento (campo correto baseado no tipo)
   */
  async salvarKeyNoEvento(eventoId: string, tipo: TipoUpload, key: string) {
    const campoMap: Record<TipoUpload, string> = {
      banner:   'bannerImagemKey',
      kit:      'kitImagemKey',
      card:     'cardImagemKey',
      percurso: 'percursoVideoKey',
    };

    const evento = await prisma.evento.update({
      where: { id: eventoId },
      data: { [campoMap[tipo]]: key },
      select: {
        id: true,
        titulo: true,
        slug: true,
        bannerImagemKey: true,
        kitImagemKey: true,
        cardImagemKey: true,
        percursoVideoKey: true,
      },
    });

    return this.formatarEventoComUrls(evento);
  }

  /**
   * Adicionar URLs públicas ao evento
   */
  formatarEventoComUrls<
    T extends {
      bannerImagemKey?: string | null;
      kitImagemKey?: string | null;
      cardImagemKey?: string | null;
      percursoVideoKey?: string | null;
    }
  >(evento: T) {
    return {
      ...evento,
      bannerImagemUrl: this.buildPublicUrl(evento.bannerImagemKey ?? null),
      kitImagemUrl: this.buildPublicUrl(evento.kitImagemKey ?? null),
      cardImagemUrl: this.buildPublicUrl(evento.cardImagemKey ?? null),
      percursoVideoUrl: this.buildPublicUrl(evento.percursoVideoKey ?? null),
    };
  }

  /**
   * Proxy: buscar arquivo do R2 e fazer stream
   */
  async getFileStream(key: string) {
    // Segurança: normalizar path e bloquear traversal (../../) + prefixos não permitidos
    const normalized = key.replace(/\\/g, '/').replace(/\/+/g, '/');
    const hasTraversal = normalized.split('/').some(seg => seg === '..' || seg === '.');
    if (hasTraversal || (!normalized.startsWith('eventos/') && !normalized.startsWith('usuarios/'))) {
      throw new Error('KEY_NAO_PERMITIDA');
    }

    const command = new GetObjectCommand({
      Bucket: env.R2_BUCKET,
      Key: key,
    });

    const response = await r2Client.send(command);

    return {
      stream: response.Body,
      contentType: response.ContentType ?? 'application/octet-stream',
      contentLength: response.ContentLength,
    };
  }

  // ============================================
  // HELPERS PRIVADOS
  // ============================================

  private contentTypeToExt(contentType: string): string {
    const map: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'video/mp4': 'mp4',
      'video/webm': 'webm',
      'video/quicktime': 'mp4',
    };
    return map[contentType] ?? 'bin';
  }

  private slugify(text: string): string {
    return text
      .toString()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .substring(0, 50);
  }
}

export const uploadsService = new UploadsService();
