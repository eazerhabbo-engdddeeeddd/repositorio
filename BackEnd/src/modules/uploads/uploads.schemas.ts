import { z } from 'zod';

export const TIPOS_IMAGEM = ['banner', 'kit', 'card'] as const;

export const CONTENT_TYPES_PERMITIDOS = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export const DIMENSOES_REQUERIDAS = {
  banner: { width: 1200, height: 420, label: '1200x420px' },
  kit: { width: 600, height: 400, label: '600x400px' },
  card: { width: 1080, height: 1080, label: '1080x1080px' },
} as const;

export const presignSchema = z.object({
  eventoId: z.string().min(1, 'ID de evento obrigatório'),
  tipo: z.enum(TIPOS_IMAGEM),
  contentType: z.enum(CONTENT_TYPES_PERMITIDOS),
  fileName: z.string().min(1).max(200),
});

export const confirmSchema = z.object({
  eventoId: z.string().min(1, 'ID de evento obrigatório'),
  tipo: z.enum(TIPOS_IMAGEM),
  key: z.string().min(1),
});

export type TipoImagem = (typeof TIPOS_IMAGEM)[number];
export type PresignInput = z.infer<typeof presignSchema>;
export type ConfirmInput = z.infer<typeof confirmSchema>;
