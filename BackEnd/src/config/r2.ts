import { S3Client } from '@aws-sdk/client-s3';
import { env } from './env.js';

/**
 * Cliente S3 compatível com Cloudflare R2
 */
export const r2Client = new S3Client({
  region: 'auto',
  endpoint: env.R2_ENDPOINT,
  credentials: {
    accessKeyId: env.R2_ACCESS_KEY_ID || '',
    secretAccessKey: env.R2_SECRET_ACCESS_KEY || '',
  },
  forcePathStyle: true,
});

// Log apenas se R2 estiver configurado
if (env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY) {
  console.log('[R2] Cliente Cloudflare R2 configurado');
  console.log(`[R2] Bucket: ${env.R2_BUCKET}`);
} else {
  console.log('[R2] Cloudflare R2 não configurado (credenciais ausentes)');
}
