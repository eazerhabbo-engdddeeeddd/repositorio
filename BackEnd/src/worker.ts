import 'dotenv/config';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { iniciarWorker, pararWorker } from './workers/expiration.worker.js';
import { iniciarEmailWorker, pararEmailWorker } from './workers/email.worker.js';
import { prisma } from './config/database.js';

async function start() {
  await connectDatabase();

  // Recuperar jobs orphanizados de um crash anterior
  const { count } = await prisma.emailJob.updateMany({
    where: { status: 'PROCESSING' },
    data: { status: 'PENDING' },
  });
  if (count > 0) {
    console.log(`🔄 ${count} EmailJob(s) orphanizados em PROCESSING → recolocados em PENDING`);
  }

  await iniciarWorker();
  iniciarEmailWorker();

  console.log('✅ Worker standalone iniciado (sem API HTTP)');
}

async function shutdown() {
  console.log('\n🛑 Encerrando worker...');
  await pararWorker();
  pararEmailWorker();
  await disconnectDatabase();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

start().catch((err) => {
  console.error('❌ Erro ao iniciar worker:', err);
  process.exit(1);
});
