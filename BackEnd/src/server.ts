import { app } from './app.js';
import { env } from './config/env.js';
import { prisma, connectDatabase, disconnectDatabase } from './config/database.js';
import { iniciarWorker, pararWorker } from './workers/expiration.worker.js';
import { iniciarEmailWorker, pararEmailWorker } from './workers/email.worker.js';
import { iniciarAlertEngine, pararAlertEngine } from './services/alert.service.js';
import { iniciarNotificacoesWorker, pararNotificacoesWorker } from './workers/notificacoes.worker.js';
import { iniciarWebhookWorker, pararWebhookWorker } from './workers/webhook.worker.js';
import { iniciarTransferWorker, pararTransferWorker } from './workers/transfer-status.worker.js';
import { iniciarPixExecWorker, pararPixExecWorker } from './workers/pix-execution.worker.js';
import { iniciarNotificacaoClaudeWorker, pararNotificacaoClaudeWorker } from './workers/notificacoes-claude.worker.js';
import { iniciarPixGeradorWorker, pararPixGeradorWorker } from './workers/pix-gerador.worker.js';
import { getEmailQueue, getWebhookQueue, getNotificacoesQueue, closeEmailQueue, closeWebhookQueue, closeNotificacoesQueue, closeAllSchedulerQueues } from './queues/index.js';


async function start() {
  try {
    // Conectar ao banco de dados
    await connectDatabase();

    // Startup recovery: re-enqueue any PENDING jobs into BullMQ
    // (handles crash recovery and first startup with existing data)

    const { count: emailCount } = await prisma.emailJob.updateMany({
      where: { status: 'PROCESSING' },
      data: { status: 'PENDING' },
    });
    if (emailCount > 0) {
      console.log(`🔄 ${emailCount} EmailJob(s) orphanizados → recolocados em PENDING`);
    }
    // Re-enqueue all PENDING email jobs
    const pendingEmails = await prisma.emailJob.findMany({
      where: { status: 'PENDING' },
      select: { id: true },
    });
    if (pendingEmails.length > 0) {
      await Promise.all(
        pendingEmails.map(j =>
          getEmailQueue().add('send-email', { emailJobId: j.id }, {
            jobId: j.id,
          }).catch(() => {}),
        ),
      );
      console.log(`📬 ${pendingEmails.length} EmailJob(s) pendentes → enfileirados no BullMQ`);
    }

    const { count: webhookCount } = await prisma.webhookJob.updateMany({
      where: { status: 'PROCESSING' },
      data: { status: 'PENDING' },
    });
    if (webhookCount > 0) {
      console.log(`🔄 ${webhookCount} WebhookJob(s) orphanizados → recolocados em PENDING`);
    }
    const pendingWebhooks = await prisma.webhookJob.findMany({
      where: { status: 'PENDING' },
      select: { id: true },
    });
    if (pendingWebhooks.length > 0) {
      await Promise.all(
        pendingWebhooks.map(j =>
          getWebhookQueue().add('process-webhook', { webhookJobId: j.id }, {
            jobId: j.id,
          }).catch(() => {}),
        ),
      );
      console.log(`🔔 ${pendingWebhooks.length} WebhookJob(s) pendentes → enfileirados no BullMQ`);
    }

    const { count: notifCount } = await prisma.notificacaoJob.updateMany({
      where: { status: 'PROCESSING' },
      data: { status: 'PENDING' },
    });
    if (notifCount > 0) {
      console.log(`🔄 ${notifCount} NotificacaoJob(s) orphanizados → recolocados em PENDING`);
    }
    const pendingNotifs = await prisma.notificacaoJob.findMany({
      where: { status: 'PENDING' },
      select: { id: true },
    });
    if (pendingNotifs.length > 0) {
      await Promise.all(
        pendingNotifs.map(j =>
          getNotificacoesQueue().add('process-notificacao', { notificacaoJobId: j.id }, {
            jobId: j.id,
          }).catch(() => {}),
        ),
      );
      console.log(`🔔 ${pendingNotifs.length} NotificacaoJob(s) pendentes → enfileirados no BullMQ`);
    }

    // Recuperar Transferencias travadas em PROCESSANDO sem gatewayTransfId (crash antes de chamar API)
    const { count: transferCount } = await prisma.transferencia.updateMany({
      where: { status: 'PROCESSANDO', gatewayTransfId: null },
      data: { status: 'PENDENTE' },
    });
    if (transferCount > 0) {
      console.log(`🔄 ${transferCount} Transferencia(s) orphanizadas → recolocadas em PENDENTE`);
    }

    // Iniciar servidor
    await app.listen({
      host: '0.0.0.0',
      port: env.PORT,
    });

    // Workers opcionais — desativar com DISABLE_WORKERS=true (ex: serviço web com múltiplas réplicas)
    const disableWorkers = process.env.DISABLE_WORKERS === 'true';
    if (disableWorkers) {
      console.log('⏸️  Workers desativados (DISABLE_WORKERS=true)');
    } else {
      await iniciarWorker();
      iniciarEmailWorker();
      iniciarWebhookWorker();
      iniciarAlertEngine();
      await iniciarNotificacoesWorker();
      iniciarNotificacaoClaudeWorker();
      await iniciarTransferWorker();
      await iniciarPixExecWorker();
      iniciarPixGeradorWorker();
    }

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
  await pararWorker();
  await pararEmailWorker();
  await pararWebhookWorker();
  pararAlertEngine();
  await pararNotificacoesWorker();
  await pararNotificacaoClaudeWorker();
  await pararTransferWorker();
  await pararPixExecWorker();
  pararPixGeradorWorker();

  await Promise.all([closeEmailQueue(), closeWebhookQueue(), closeNotificacoesQueue(), closeAllSchedulerQueues()]);
  await disconnectDatabase();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.log('\n🛑 Encerrando servidor...');
  await pararWorker();
  await pararEmailWorker();
  await pararWebhookWorker();
  pararAlertEngine();
  await pararNotificacoesWorker();
  await pararNotificacaoClaudeWorker();
  await pararTransferWorker();
  await pararPixExecWorker();
  pararPixGeradorWorker();

  await Promise.all([closeEmailQueue(), closeWebhookQueue(), closeNotificacoesQueue(), closeAllSchedulerQueues()]);
  await disconnectDatabase();
  process.exit(0);
});

start();
