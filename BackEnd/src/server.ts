import { app } from './app.js';
import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';

async function start() {
  try {
    // Conectar ao banco de dados
    await connectDatabase();

    // Iniciar servidor
    await app.listen({
      host: '0.0.0.0',
      port: env.PORT,
    });

    console.log(`🚀 Servidor rodando em http://localhost:${env.PORT}`);
    console.log(`📊 Ambiente: ${env.NODE_ENV}`);
    console.log(`❤️  Health check: http://localhost:${env.PORT}/health`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGINT', async () => {
  console.log('\n🛑 Encerrando servidor...');
  await disconnectDatabase();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\n🛑 Encerrando servidor...');
  await disconnectDatabase();
  process.exit(0);
});

start();
