import { PrismaClient } from '@prisma/client';
import { env } from './env.js';

const DB_SLOW_THRESHOLD_MS = 200;

function createPrismaClient() {
  const base = new PrismaClient({
    log: env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

  return base.$extends({
    query: {
      $allModels: {
        async $allOperations({ operation, model, args, query }) {
          const start = Date.now();
          const result = await query(args);
          const duration = Date.now() - start;

          if (duration > DB_SLOW_THRESHOLD_MS) {
            // fire-and-forget para não bloquear
            base.slowRequestLog.create({
              data: {
                requestId: 'db-query',
                route: `${model}.${operation}`,
                method: 'DB',
                statusCode: 200,
                durationMs: duration,
                slowLevel: duration > 1000 ? 'CRITICAL' : 'WARNING',
                service: 'database',
              },
            }).catch(() => {});
          }

          return result;
        },
      },
    },
  });
}

const globalForPrisma = globalThis as unknown as {
  prisma: ReturnType<typeof createPrismaClient> | undefined;
};

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

export async function connectDatabase() {
  try {
    await (prisma as any).$connect();
    console.log('✅ Conectado ao banco de dados');
  } catch (error) {
    console.error('❌ Erro ao conectar ao banco de dados:', error);
    process.exit(1);
  }
}

export async function disconnectDatabase() {
  await (prisma as any).$disconnect();
  console.log('🔌 Desconectado do banco de dados');
}
