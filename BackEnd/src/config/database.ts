import { PrismaClient } from '@prisma/client';
import { readReplicas } from '@prisma/extension-read-replicas';
import { env } from './env.js';

// ============================================================
// SLOW QUERY THRESHOLD
// ============================================================

const DB_SLOW_THRESHOLD_MS = 2000;

// ============================================================
// FACTORY: cria o PrismaClient com as extensões corretas
// ============================================================

function createPrismaClient() {
  const base = new PrismaClient({
    log: env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });

  // Extensão 1: Slow query logging (já existente)
  const withSlowLog = base.$extends({
    query: {
      $allModels: {
        async $allOperations({ operation, model, args, query }) {
          const start = Date.now();
          const result = await query(args);
          const duration = Date.now() - start;

          if (duration > DB_SLOW_THRESHOLD_MS && model !== 'SlowRequestLog') {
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

  // Extensão 2: Read Replicas (somente se DATABASE_REPLICA_URL estiver configurada)
  //
  // Comportamento automático:
  //   - Reads (findMany, findUnique, count, groupBy, queryRaw...) → REPLICA
  //   - Writes (create, update, delete, executeRaw...)           → PRIMARY
  //   - $transaction(...)                                        → PRIMARY
  //   - $primary().find*()                                       → PRIMARY (forçado)
  //
  if (env.DATABASE_REPLICA_URL) {
    console.log('📖 [DB] Read replica configurada — reads vão para a replica');
    return withSlowLog.$extends(
      readReplicas({
        url: env.DATABASE_REPLICA_URL,
      })
    );
  }

  console.log('⚠️  [DB] DATABASE_REPLICA_URL não configurada — todas as queries no primary');
  return withSlowLog;
}

// ============================================================
// SINGLETON (evita múltiplas conexões em desenvolvimento)
// ============================================================

const globalForPrisma = globalThis as unknown as {
  prisma: ReturnType<typeof createPrismaClient> | undefined;
};

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

// ============================================================
// LIFECYCLE
// ============================================================

export async function connectDatabase() {
  try {
    await (prisma as any).$connect();
    console.log('✅ [DB] Conectado ao banco de dados (primary)');
    if (env.DATABASE_REPLICA_URL) {
      console.log('📖 [DB] Read replica ativa');
    }
  } catch (error) {
    console.error('❌ [DB] Erro ao conectar ao banco de dados:', error);
    process.exit(1);
  }
}

export async function disconnectDatabase() {
  await (prisma as any).$disconnect();
  console.log('🔌 [DB] Desconectado do banco de dados');
}
