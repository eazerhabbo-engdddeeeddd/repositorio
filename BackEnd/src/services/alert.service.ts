import { prisma } from '../config/database.js';
import { metricsCollector } from './metrics.service.js';

type AlertSeverity = 'P1' | 'P2';

interface AlertState {
  active: boolean;
  message: string;
  service?: string;
  detectedAt?: Date;
}

const alertStates = new Map<string, AlertState>();
let alertIntervalId: NodeJS.Timeout | null = null;

async function avaliarAlertas() {
  const summary = metricsCollector.getSummary(5);
  const now = new Date();

  const checks: Array<{ name: string; severity: AlertSeverity; service?: string; condition: boolean; message: string }> = [
    {
      name: 'error_rate_high',
      severity: 'P1',
      service: 'web',
      condition: summary.totalRequests > 10 && summary.errorRate > 0.1,
      message: `Error rate ${(summary.errorRate * 100).toFixed(1)}% > 10% (janela 5min)`,
    },
    {
      name: 'p95_high',
      severity: 'P2',
      service: 'web',
      condition: summary.p95 > 1000,
      message: `p95 latência ${summary.p95}ms > 1000ms (janela 5min)`,
    },
    {
      name: 'email_queue_failed',
      severity: 'P1',
      service: 'email_worker',
      condition: false, // avaliado abaixo
      message: '',
    },
  ];

  // Verificar fila de email
  try {
    const failedEmails = await prisma.emailJob.count({ where: { status: 'FAILED' } });
    const pendingEmails = await prisma.emailJob.count({ where: { status: 'PENDING' } });
    const emailCheck = checks.find(c => c.name === 'email_queue_failed')!;
    emailCheck.condition = failedEmails > 10 || pendingEmails > 50;
    emailCheck.message = `Email queue: ${failedEmails} FAILED, ${pendingEmails} PENDING`;
  } catch {}

  for (const check of checks) {
    const prev = alertStates.get(check.name);

    if (check.condition && !prev?.active) {
      // Novo alerta ativo
      alertStates.set(check.name, { active: true, message: check.message, service: check.service, detectedAt: now });
      prisma.incident.create({
        data: { severity: check.severity, alert: check.name, message: check.message, service: check.service },
      }).catch(() => {});
    } else if (!check.condition && prev?.active) {
      // Alerta resolvido
      alertStates.set(check.name, { active: false, message: check.message });
      prisma.incident.updateMany({
        where: { alert: check.name, resolvedAt: null },
        data: { resolvedAt: now },
      }).catch(() => {});
    } else if (check.condition && prev?.active) {
      // Atualiza mensagem
      alertStates.set(check.name, { ...prev, message: check.message });
    }
  }
}

export function iniciarAlertEngine() {
  if (alertIntervalId) return;
  alertIntervalId = setInterval(async () => {
    try { await avaliarAlertas(); } catch {}
  }, 60_000);
  console.log('⚡ AlertEngine: ativo (60s)');
}

export function pararAlertEngine() {
  if (alertIntervalId) { clearInterval(alertIntervalId); alertIntervalId = null; }
}

export function getAlertStates() {
  const result: Array<{ name: string; active: boolean; message: string; service?: string; detectedAt?: Date }> = [];
  for (const [name, state] of alertStates.entries()) {
    result.push({ name, ...state });
  }
  return result;
}

const DIAGNOSES: Record<string, { cause: string; action: string }> = {
  error_rate_high: {
    cause: 'Alta taxa de erros 5xx — pode ser crash no handler, banco indisponível ou deploy com bug',
    action: 'Verifique /dev/errors para o stack trace, e Railway logs para crash',
  },
  p95_high: {
    cause: 'Latência alta — possível query N+1, índice faltando no banco ou Redis lento',
    action: 'Verifique /dev/performance top rotas lentas e /dev/cache para latência Redis',
  },
  email_queue_failed: {
    cause: 'Worker de email falhando — Resend com problema ou payload inválido',
    action: 'Verifique /dev/workers logs e Railway logs do processo worker',
  },
};

export function getDiagnosis(): Array<{ alert: string; active: boolean; cause?: string; action?: string }> {
  const result = [];
  for (const [name, state] of alertStates.entries()) {
    if (state.active) {
      const diag = DIAGNOSES[name];
      result.push({ alert: name, active: true, cause: diag?.cause, action: diag?.action });
    }
  }
  return result;
}
