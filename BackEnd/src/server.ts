import { app } from './app.js';
import { env } from './config/env.js';
import { prisma, connectDatabase, disconnectDatabase } from './config/database.js';
import { iniciarWorker, pararWorker } from './workers/expiration.worker.js';
import { iniciarEmailWorker, pararEmailWorker } from './workers/email.worker.js';

async function start() {
  try {
    // Conectar ao banco de dados
    await connectDatabase();

    // Recuperar jobs travados em PROCESSING de um restart/crash anterior
    const { count } = await prisma.emailJob.updateMany({
      where: { status: 'PROCESSING' },
      data: { status: 'PENDING' },
    });
    if (count > 0) {
      console.log(`🔄 ${count} EmailJob(s) orphanizados em PROCESSING → recolocados em PENDING`);
    }

    // Iniciar servidor
    await app.listen({
      host: '0.0.0.0',
      port: env.PORT,
    });

    // Iniciar worker de expiracao (roda a cada 60 segundos)
    iniciarWorker(60000);

    // Iniciar worker de email (roda a cada 2 segundos)
    iniciarEmailWorker(2_000);

    console.log(`🚀 Servidor rodando em http://localhost:${env.PORT}`);
    console.log(`📊 Ambiente: ${env.NODE_ENV}`);
    console.log(`❤️  Health check: http://localhost:${env.PORT}/health`);
    console.log(`⏰ Worker de expiracao: ativo (60s)`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n🛑 Encerrando servidor...');
  pararWorker();
  pararEmailWorker();
  await disconnectDatabase();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\n🛑 Encerrando servidor...');
  pararWorker();
  pararEmailWorker();
  await disconnectDatabase();
  process.exit(0);
});

start();
