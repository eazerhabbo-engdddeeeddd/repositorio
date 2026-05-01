import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { hashPassword, comparePassword } from '../../utils/hash.js';
import {
  verifyRefreshToken,
  verifyAccessToken,
} from '../../utils/jwt.js';
import { hashToken } from '../../utils/crypto.js';
import { getClearCookieOptions } from './cookies.js';
import { env } from '../../config/env.js';
import { rateLimitCritico } from '../../middlewares/rate-limit.middleware.js';
import { passwordResetService } from './password-reset.service.js';
import { emitirSessao } from './session.service.js';
import { isCpfBanned } from '../../services/cpf-ban.service.js';
import { criarNotificacao } from '../notificacoes/notificacoes.service.js';
import { cacheService } from '../../services/cache.service.js';
import { logSecurityEvent } from '../../services/security.service.js';

const TTL_ME = 60; // 60s — curto para refletir mudanças de perfil rapidamente
export const meKey = (userId: string) => `auth:me:${userId}`;

// ─── Schemas ─────────────────────────────────────────────────────────────────

const cadastroSchema = z.object({
  nome: z.string().min(3, 'Nome deve ter pelo menos 3 caracteres'),
  email: z.string().email('Email inválido'),
  senha: z.string().min(6, 'Senha deve ter pelo menos 6 caracteres'),
  cpf: z.string().length(11, 'CPF deve ter 11 dígitos'),
  telefone: z.string().optional(),
  dataNascimento: z.string().optional(),
  sexo: z.string().optional(),
  cep: z.string().optional(),
  logradouro: z.string().optional(),
  numero: z.string().optional(),
  complemento: z.string().optional(),
  bairro: z.string().optional(),
  cidade: z.string().optional(),
  estado: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string().email('Email inválido'),
  senha: z.string().min(1, 'Senha é obrigatória'),
  manterConectado: z.boolean().optional().default(false),
});

// ─── Rotas ───────────────────────────────────────────────────────────────────

export async function authRoutes(app: FastifyInstance) {

  // ── POST /api/auth/cadastro ────────────────────────────────────────────────
  app.post('/cadastro', {
    config: {
      rateLimit: { max: 10, timeWindow: '15 minutes' },
    },
  }, async (request, reply) => {
    try {
      const body = cadastroSchema.parse(request.body);

      const emailExiste = await prisma.usuario.findUnique({
        where: { email: body.email },
        select: { id: true, senha: true },
      });
      if (emailExiste) {
        // Conta criada pelo admin sem senha — orientar a definir senha
        if (!emailExiste.senha) {
          return reply.status(409).send({ code: 'CONTA_SEM_SENHA', email: body.email });
        }
        return reply.status(400).send({ error: 'Email já cadastrado', statusCode: 400 });
      }

      const cpfExiste = await prisma.usuario.findUnique({ where: { cpf: body.cpf } });
      if (cpfExiste) {
        return reply.status(400).send({ error: 'CPF já cadastrado', statusCode: 400 });
      }

      if (await isCpfBanned(body.cpf)) {
        return reply.status(403).send({ error: 'Não foi possível criar a conta.', statusCode: 403 });
      }

      const senhaHash = await hashPassword(body.senha);

      const usuario = await prisma.usuario.create({
        data: {
          nome: body.nome,
          email: body.email,
          senha: senhaHash,
          cpf: body.cpf,
          telefone: body.telefone,
          dataNascimento: body.dataNascimento ? new Date(body.dataNascimento) : undefined,
          sexo: body.sexo,
          cep: body.cep,
          logradouro: body.logradouro,
          numero: body.numero,
          complemento: body.complemento,
          bairro: body.bairro,
          cidade: body.cidade,
          estado: body.estado,
          tipo: 'ATLETA',
          status: 'ATIVO',
        },
        select: { 
          id: true, nome: true, email: true, tipo: true, criadoEm: true,
          cpf: true, telefone: true, dataNascimento: true, sexo: true, cidade: true, estado: true
        },
      });

      await emitirSessao(
        reply,
        { id: usuario.id, tipo: usuario.tipo },
        false,
        request.ip,
        request.headers['user-agent'] || 'unknown'
      );

      // Notificação de boas-vindas (fire-and-forget)
      criarNotificacao(usuario.id, 'BOAS_VINDAS', {
        nomeUsuario: usuario.nome.split(' ')[0],
        sexo: body.sexo,
      }).catch(err => console.error('[Notificacoes] Falha ao criar boas-vindas:', err));

      return reply.status(201).send({ success: true, usuario });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({ error: 'Dados inválidos', details: error.errors, statusCode: 400 });
      }
      console.error('Erro no cadastro:', error);
      return reply.status(500).send({ error: 'Erro interno do servidor', statusCode: 500 });
    }
  });

  // ── POST /api/auth/login ───────────────────────────────────────────────────
  app.post('/login', { config: { rateLimit: rateLimitCritico } }, async (request, reply) => {
    try {
      const body = loginSchema.parse(request.body);

      const usuario = await prisma.usuario.findUnique({
        where: { email: body.email },
        select: { 
          id: true, nome: true, email: true, senha: true, tipo: true, status: true, avatar: true, 
          cpf: true, telefone: true, dataNascimento: true, sexo: true, cidade: true, estado: true,
          colaboradorPdv: { select: { id: true } } 
        },
      });

      if (!usuario) {
        logSecurityEvent({ event: 'LOGIN_FAILED', ip: request.ip, userAgent: request.headers['user-agent'], route: '/api/auth/login', details: { email: body.email } });
        return reply.status(401).send({ error: 'Email ou senha incorretos', statusCode: 401 });
      }

      if (usuario.status !== 'ATIVO') {
        return reply.status(401).send({ error: 'Email ou senha incorretos', statusCode: 401 });
      }

      // Conta sem senha — criada via guest checkout, usar magic link
      if (!usuario.senha) {
        return reply.status(401).send({
          error: 'Esta conta usa acesso por link. Verifique seu email ou redefina sua senha.',
          code: 'USE_MAGIC_LINK',
          statusCode: 401,
        });
      }

      const senhaValida = await comparePassword(body.senha, usuario.senha);
      if (!senhaValida) {
        logSecurityEvent({ event: 'LOGIN_FAILED', ip: request.ip, userAgent: request.headers['user-agent'], route: '/api/auth/login', details: { email: body.email } });
        return reply.status(401).send({ error: 'Email ou senha incorretos', statusCode: 401 });
      }

      await emitirSessao(
        reply,
        { id: usuario.id, tipo: usuario.tipo },
        body.manterConectado,
        request.ip,
        request.headers['user-agent'] || 'unknown'
      );

      logSecurityEvent({ event: 'LOGIN_OK', ip: request.ip, userAgent: request.headers['user-agent'], userId: usuario.id, userTipo: usuario.tipo, route: '/api/auth/login' });

      await prisma.usuario.update({
        where: { id: usuario.id },
        data: { ultimoAcesso: new Date() },
      });

      const { senha: _, colaboradorPdv, ...usuarioSemSenha } = usuario;

      return reply.send({ success: true, usuario: { ...usuarioSemSenha, isColaboradorPdv: !!colaboradorPdv } });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({ error: 'Dados inválidos', details: error.errors, statusCode: 400 });
      }
      console.error('Erro no login:', error);
      return reply.status(500).send({ error: 'Erro interno do servidor', statusCode: 500 });
    }
  });

  // ── POST /api/auth/verificar-cpf ──────────────────────────────────────────
  app.post('/verificar-cpf', { config: { rateLimit: { max: 20, timeWindow: '15 minutes' } } }, async (request, reply) => {
    const schema = z.object({ cpf: z.string().length(11, 'CPF deve ter 11 dígitos') });
    let cpf: string;
    try {
      ({ cpf } = schema.parse(request.body));
    } catch {
      return reply.status(400).send({ error: 'CPF inválido', statusCode: 400 });
    }

    const usuario = await prisma.usuario.findUnique({
      where: { cpf },
      select: { id: true, status: true, senha: true },
    });

    if (!usuario || usuario.status !== 'ATIVO') {
      return reply.send({ temCadastro: false, temSenha: false });
    }

    return reply.send({ temCadastro: true, temSenha: !!usuario.senha });
  });

  // ── POST /api/auth/login-cpf ───────────────────────────────────────────────
  app.post('/login-cpf', { config: { rateLimit: rateLimitCritico } }, async (request, reply) => {
    const schema = z.object({
      cpf: z.string().length(11, 'CPF deve ter 11 dígitos'),
      senha: z.string().min(1, 'Senha é obrigatória'),
    });

    let body: z.infer<typeof schema>;
    try {
      body = schema.parse(request.body);
    } catch {
      return reply.status(400).send({ error: 'Dados inválidos', statusCode: 400 });
    }

    const usuario = await prisma.usuario.findUnique({
      where: { cpf: body.cpf },
      select: {
        id: true, nome: true, email: true, senha: true, tipo: true, status: true, avatar: true,
        cpf: true, telefone: true, dataNascimento: true, sexo: true, cidade: true, estado: true,
        colaboradorPdv: { select: { id: true } },
      },
    });

    if (!usuario || usuario.status !== 'ATIVO' || !usuario.senha) {
      logSecurityEvent({ event: 'LOGIN_FAILED', ip: request.ip, userAgent: request.headers['user-agent'], route: '/api/auth/login-cpf', details: { cpf: body.cpf } });
      return reply.status(401).send({ error: 'CPF ou senha incorretos', statusCode: 401 });
    }

    const senhaValida = await comparePassword(body.senha, usuario.senha);
    if (!senhaValida) {
      logSecurityEvent({ event: 'LOGIN_FAILED', ip: request.ip, userAgent: request.headers['user-agent'], route: '/api/auth/login-cpf', details: { cpf: body.cpf } });
      return reply.status(401).send({ error: 'CPF ou senha incorretos', statusCode: 401 });
    }

    await emitirSessao(reply, { id: usuario.id, tipo: usuario.tipo }, false, request.ip, request.headers['user-agent'] || 'unknown');

    logSecurityEvent({ event: 'LOGIN_OK', ip: request.ip, userAgent: request.headers['user-agent'], userId: usuario.id, userTipo: usuario.tipo, route: '/api/auth/login-cpf' });

    await prisma.usuario.update({ where: { id: usuario.id }, data: { ultimoAcesso: new Date() } });

    const { senha: _, colaboradorPdv, ...usuarioSemSenha } = usuario;
    return reply.send({ success: true, usuario: { ...usuarioSemSenha, isColaboradorPdv: !!colaboradorPdv } });
  });

  // ── GET /api/auth/me ───────────────────────────────────────────────────────
  app.get('/me', async (request: any, reply) => {
    try {
      // Cookie primeiro, depois Authorization header (Postman/testes)
      const accessToken =
        request.cookies?.[env.COOKIE_NAME_ACCESS] ??
        request.headers.authorization?.split(' ')[1];

      if (!accessToken) {
        return reply.status(401).send({ error: 'Não autenticado', statusCode: 401 });
      }

      const payload = verifyAccessToken(accessToken);

      const cached = await cacheService.get<object>(meKey(payload.sub));
      if (cached) return reply.send(cached);

      const usuario = await prisma.usuario.findUnique({
        where: { id: payload.sub },
        select: {
          id: true, nome: true, email: true, cpf: true, telefone: true,
          tipo: true, status: true, avatar: true, dataNascimento: true,
          sexo: true, cep: true, logradouro: true, numero: true,
          complemento: true, bairro: true, cidade: true, estado: true,
          equipe: true, pcd: true, tipoPcd: true, newsletter: true, criadoEm: true,
          colaboradorPdv: { select: { id: true } },
        },
      });

      if (!usuario || usuario.status !== 'ATIVO') {
        return reply.status(401).send({ error: 'Usuário não encontrado ou inativo', statusCode: 401 });
      }

      const { colaboradorPdv, ...usuarioSemRelacao } = usuario;
      const result = { usuario: { ...usuarioSemRelacao, isColaboradorPdv: !!colaboradorPdv } };
      await cacheService.set(meKey(payload.sub), result, TTL_ME);
      return reply.send(result);
    } catch {
      return reply.status(401).send({ error: 'Token inválido ou expirado', statusCode: 401 });
    }
  });

  // ── POST /api/auth/refresh ─────────────────────────────────────────────────
  app.post('/refresh', { config: { rateLimit: { max: 30, timeWindow: '15 minutes' } } }, async (request: any, reply) => {
    try {
      const refreshToken = request.cookies?.[env.COOKIE_NAME_REFRESH];

      if (!refreshToken) {
        return reply.status(401).send({ error: 'Refresh token ausente', statusCode: 401, code: 'MISSING_REFRESH_TOKEN' });
      }

      // 1. Verificar assinatura e expiração
      let payload: { sub: string; tipo: string; jti: string };
      try {
        payload = verifyRefreshToken(refreshToken) as typeof payload;
      } catch {
        logSecurityEvent({ event: 'REFRESH_FAILED', ip: request.ip, route: '/api/auth/refresh' });
        return reply.status(401).send({ error: 'Refresh token inválido', statusCode: 401, code: 'INVALID_REFRESH_TOKEN' });
      }

      const tokenHash = hashToken(refreshToken);

      // 2. Buscar sessão pelo hash
      const sessao = await prisma.sessao.findUnique({ where: { tokenHash } });

      // 3. SESSÃO NÃO ENCONTRADA — token fabricado ou DB limpo
      if (!sessao) {
        return reply.status(401).send({ error: 'Sessão não encontrada', statusCode: 401, code: 'INVALID_SESSION' });
      }

      // 4. REUSE DETECTION — sessão já revogada → possível token roubado
      if (sessao.revokedAt !== null) {
        await prisma.sessao.updateMany({
          where: { usuarioId: sessao.usuarioId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        reply.clearCookie(env.COOKIE_NAME_ACCESS, getClearCookieOptions());
        reply.clearCookie(env.COOKIE_NAME_REFRESH, getClearCookieOptions());
        return reply.status(401).send({
          error: 'Sessão comprometida. Faça login novamente.',
          statusCode: 401,
          code: 'SESSION_COMPROMISED',
        });
      }

      // 5. Sessão expirada no banco
      if (sessao.expiresEm < new Date()) {
        await prisma.sessao.update({ where: { id: sessao.id }, data: { revokedAt: new Date() } });
        reply.clearCookie(env.COOKIE_NAME_ACCESS, getClearCookieOptions());
        reply.clearCookie(env.COOKIE_NAME_REFRESH, getClearCookieOptions());
        return reply.status(401).send({ error: 'Sessão expirada', statusCode: 401, code: 'SESSION_EXPIRED' });
      }

      // 6. Buscar usuário
      const usuario = await prisma.usuario.findUnique({
        where: { id: sessao.usuarioId },
        select: { 
          id: true, nome: true, email: true, tipo: true, status: true, avatar: true,
          cpf: true, telefone: true, dataNascimento: true, sexo: true, cidade: true, estado: true
        },
      });

      if (!usuario || usuario.status !== 'ATIVO') {
        return reply.status(401).send({ error: 'Usuário inativo ou bloqueado', statusCode: 401 });
      }

      // 7. Revogar sessão antiga (rotation)
      await prisma.sessao.update({
        where: { id: sessao.id },
        data: { revokedAt: new Date(), lastUsedAt: new Date() },
      });

      // 8. Emitir nova sessão — detectar se era "manter conectado" pela duração original
      const manterConectado =
        sessao.expiresEm.getTime() - sessao.criadoEm.getTime() >
        env.REFRESH_TOKEN_TTL_DAYS_TEMP * 24 * 60 * 60 * 1000;

      await emitirSessao(
        reply,
        { id: usuario.id, tipo: usuario.tipo },
        manterConectado,
        request.ip,
        request.headers['user-agent'] || 'unknown'
      );

      return reply.send({ success: true, usuario });
    } catch (error) {
      console.error('Erro no refresh:', error);
      return reply.status(500).send({ error: 'Erro interno do servidor', statusCode: 500 });
    }
  });

  // ── POST /api/auth/logout ──────────────────────────────────────────────────
  app.post('/logout', async (request: any, reply) => {
    try {
      const refreshToken = request.cookies?.[env.COOKIE_NAME_REFRESH];

      if (refreshToken) {
        const tokenHash = hashToken(refreshToken);
        await prisma.sessao.updateMany({
          where: { tokenHash, revokedAt: null },
          data: { revokedAt: new Date() },
        }).catch(() => {});
      }
    } catch {
      // best-effort
    } finally {
      reply.clearCookie(env.COOKIE_NAME_ACCESS, getClearCookieOptions());
      reply.clearCookie(env.COOKIE_NAME_REFRESH, getClearCookieOptions());
    }

    return reply.send({ success: true, message: 'Logout realizado com sucesso' });
  });

  // ── POST /api/auth/esqueci-senha ───────────────────────────────────────────
  // Rate limit por IP (5/15min) + por email (3/15min) — anti-enumeração/botnet
  app.post('/esqueci-senha', {
    config: {
      rateLimit: {
        max: env.FORGOT_RATE_LIMIT_MAX,
        timeWindow: `${env.FORGOT_RATE_LIMIT_WINDOW_MIN} minutes`,
        keyGenerator: (req: any) => {
          // Combina IP + email para duplo rate-limit
          const body = req.body as any;
          const email = typeof body?.email === 'string' ? body.email.toLowerCase() : '';
          return `forgot:${req.ip}:${email}`;
        },
      },
    },
  }, async (request, reply) => {
    const schema = z.object({ email: z.string().email('Email inválido') });

    let email: string;
    try {
      ({ email } = schema.parse(request.body));
    } catch {
      return reply.status(400).send({ success: false, error: 'Email inválido' });
    }

    try {
      await passwordResetService.requestReset(
        email,
        request.ip,
        request.headers['user-agent'] ?? undefined
      );
    } catch {
      // Silencia erros internos — resposta sempre genérica
    }

    // Sempre retorna 200 genérico (não revelar se email existe)
    return reply.send({
      success: true,
      message: 'Se existir uma conta para este email, enviaremos as instruções de recuperação.',
    });
  });

  // ── POST /api/auth/reset-password ─────────────────────────────────────────
  // Rate limit moderado por IP + token
  app.post('/reset-password', {
    config: {
      rateLimit: {
        max: env.RESET_RATE_LIMIT_MAX,
        timeWindow: `${env.RESET_RATE_LIMIT_WINDOW_MIN} minutes`,
      },
    },
  }, async (request: any, reply) => {
    const schema = z.object({
      token: z.string().min(1, 'Token é obrigatório'),
      novaSenha: z
        .string()
        .min(10, 'Senha deve ter pelo menos 10 caracteres')
        .regex(/[a-zA-Z]/, 'Senha deve conter pelo menos uma letra')
        .regex(/[0-9]/, 'Senha deve conter pelo menos um número'),
    });

    let data: z.infer<typeof schema>;
    try {
      data = schema.parse(request.body);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({ success: false, error: error.errors[0].message });
      }
      return reply.status(400).send({ success: false, error: 'Dados inválidos' });
    }

    try {
      const { usuarioId, tipo } = await passwordResetService.resetPassword(data.token, data.novaSenha);

      // Auto-login: emite sessão com os cookies
      await emitirSessao(
        reply,
        { id: usuarioId, tipo },
        false,
        request.ip,
        request.headers['user-agent'] || 'unknown',
      );

      return reply.send({ success: true, autoLogin: true, tipo });
    } catch {
      // Erro genérico — não revelar motivo (token inválido, expirado, já usado)
      return reply.status(400).send({ success: false, error: 'Token inválido ou expirado' });
    }
  });

  // ── POST /api/auth/verificar-senha ─────────────────────────────────────────
  // Verifica antecipadamente se email+senha são válidos para contas existentes.
  // Usado pelo formulário de inscrição para detectar senha errada antes do step 2.
  // Aceita cpf opcional: se email não existe mas CPF já pertence a outra conta, retorna CPF_DUPLICADO.
  app.post('/verificar-senha', {
    config: {
      rateLimit: { max: 20, timeWindow: '15 minutes' },
    },
  }, async (request, reply) => {
    const schema = z.object({
      email: z.string().email(),
      senha: z.string().min(1),
      cpf: z.string().length(11).optional(),
    });

    let body: z.infer<typeof schema>;
    try {
      body = schema.parse(request.body);
    } catch {
      return reply.status(400).send({ error: 'Dados inválidos' });
    }

    const usuario = await prisma.usuario.findUnique({
      where: { email: body.email },
      select: { senha: true, status: true },
    });

    // Email não existe — equalizar timing com bcrypt dummy para prevenir enumeração de usuários
    if (!usuario) {
      // Hash fixo pré-computado para equalizar o tempo de resposta com o caminho feliz (bcrypt ~100ms)
      const DUMMY_HASH = '$2b$10$CwTycUXWue0Thq9StjUM0uqmGZH6jFAUFCkfMBKjGAH9H5pqAFEay';
      await comparePassword(body.senha, DUMMY_HASH);

      if (body.cpf) {
        const cpfExiste = await prisma.usuario.findUnique({
          where: { cpf: body.cpf },
          select: { id: true },
        });
        if (cpfExiste) {
          return reply.status(409).send({
            error: 'Este CPF já está cadastrado com outro email. Use o email e senha da sua conta existente.',
            code: 'CPF_DUPLICADO',
          });
        }
      }
      return reply.send({ existe: false });
    }

    if (usuario.status !== 'ATIVO') {
      return reply.status(403).send({ error: 'Conta bloqueada.', code: 'CONTA_BLOQUEADA' });
    }

    if (!usuario.senha) {
      return reply.status(401).send({
        error: 'Esta conta usa acesso por link. Acesse /login e solicite um novo link.',
        code: 'USE_MAGIC_LINK',
      });
    }

    const valida = await comparePassword(body.senha, usuario.senha);
    if (!valida) {
      return reply.status(401).send({ error: 'Senha incorreta para este email.', code: 'SENHA_INCORRETA' });
    }

    return reply.send({ existe: true });
  });
}
