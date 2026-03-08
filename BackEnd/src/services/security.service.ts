import { prisma } from '../config/database.js';

type SecurityEventType =
  | 'LOGIN_OK' | 'LOGIN_FAILED' | 'REFRESH_FAILED'
  | 'RATE_LIMIT_HIT' | 'ORIGIN_BLOCKED' | 'FORBIDDEN_ACCESS'
  | 'DEV_ACCESS' | 'RESET_REQUESTED' | 'RESET_USED'
  | 'MAGIC_LINK_SENT' | 'MAGIC_LINK_USED';

export function logSecurityEvent(data: {
  event: SecurityEventType;
  ip?: string;
  userAgent?: string;
  userId?: string;
  userTipo?: string;
  route?: string;
  details?: Record<string, any>;
}) {
  // FORBIDDEN_ACCESS é sempre registrado — qualquer um tentando acessar o que não pode é suspeito
  if (data.event !== 'FORBIDDEN_ACCESS') {
    // Para outros eventos, ignorar ações de ADMIN/DEV — apenas usuário final importa
    if (data.userTipo === 'ADMIN' || data.userTipo === 'DEV') return;

    // Ignorar rotas internas (exceto login/auth que são abertas)
    if (data.route?.startsWith('/api/dev') || data.route?.startsWith('/api/admin')) return;
  }

  const { userTipo: _, ...payload } = data;
  prisma.securityEvent.create({ data: payload }).catch(() => {});
}
