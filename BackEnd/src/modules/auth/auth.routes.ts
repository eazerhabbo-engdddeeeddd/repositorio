import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { hashPassword, comparePassword } from '../../utils/hash.js';
import { generateToken, verifyToken } from '../../utils/jwt.js';

// Schemas de validação
const cadastroSchema = z.object({
  nome: z.string().min(3, 'Nome deve ter pelo menos 3 caracteres'),
  email: z.string().email('Email inválido'),
  senha: z.string().min(6, 'Senha deve ter pelo menos 6 caracteres'),
  cpf: z.string().length(11, 'CPF deve ter 11 dígitos'),
  telefone: z.string().optional(),
  dataNascimento: z.string().optional(),
  sexo: z.string().optional(),
  // Endereço (opcionais)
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
});

export async function authRoutes(app: FastifyInstance) {
  // POST /api/auth/cadastro
  app.post('/cadastro', async (request, reply) => {
    try {
      const body = cadastroSchema.parse(request.body);

      // Verificar se email já existe
      const emailExiste = await prisma.usuario.findUnique({
        where: { email: body.email },
      });

      if (emailExiste) {
        return reply.status(400).send({
          error: 'Email já cadastrado',
          statusCode: 400,
        });
      }

      // Verificar se CPF já existe
      const cpfExiste = await prisma.usuario.findUnique({
        where: { cpf: body.cpf },
      });

      if (cpfExiste) {
        return reply.status(400).send({
          error: 'CPF já cadastrado',
          statusCode: 400,
        });
      }

      // Hash da senha
      const senhaHash = await hashPassword(body.senha);

      // Criar usuário
      const usuario = await prisma.usuario.create({
        data: {
          nome: body.nome,
          email: body.email,
          senha: senhaHash,
          cpf: body.cpf,
          telefone: body.telefone,
          dataNascimento: body.dataNascimento ? new Date(body.dataNascimento) : undefined,
          sexo: body.sexo,
          // Endereço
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
          id: true,
          nome: true,
          email: true,
          tipo: true,
          criadoEm: true,
        },
      });

      // Gerar token JWT
      const token = generateToken({
        sub: usuario.id,
        tipo: usuario.tipo,
      });

      // Criar sessão
      await prisma.sessao.create({
        data: {
          usuarioId: usuario.id,
          token,
          dispositivo: request.headers['user-agent'] || 'unknown',
          ipAddress: request.ip,
          userAgent: request.headers['user-agent'] || 'unknown',
          expiresEm: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 dias
        },
      });

      return reply.status(201).send({
        message: 'Usuário cadastrado com sucesso',
        usuario,
        token,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({
          error: 'Dados inválidos',
          details: error.errors,
          statusCode: 400,
        });
      }
      console.error('Erro no cadastro:', error);
      return reply.status(500).send({
        error: 'Erro interno do servidor',
        statusCode: 500,
      });
    }
  });

  // POST /api/auth/login
  app.post('/login', async (request, reply) => {
    try {
      const body = loginSchema.parse(request.body);

      // Buscar usuário pelo email
      const usuario = await prisma.usuario.findUnique({
        where: { email: body.email },
        select: {
          id: true,
          nome: true,
          email: true,
          senha: true,
          tipo: true,
          status: true,
          avatar: true,
        },
      });

      if (!usuario) {
        return reply.status(401).send({
          error: 'Email ou senha incorretos',
          statusCode: 401,
        });
      }

      // Verificar status do usuário
      if (usuario.status !== 'ATIVO') {
        return reply.status(401).send({
          error: 'Usuário inativo ou bloqueado',
          statusCode: 401,
        });
      }

      // Verificar senha
      const senhaValida = await comparePassword(body.senha, usuario.senha);

      if (!senhaValida) {
        return reply.status(401).send({
          error: 'Email ou senha incorretos',
          statusCode: 401,
        });
      }

      // Gerar token JWT
      const token = generateToken({
        sub: usuario.id,
        tipo: usuario.tipo,
      });

      // Criar sessão
      await prisma.sessao.create({
        data: {
          usuarioId: usuario.id,
          token,
          dispositivo: request.headers['user-agent'] || 'unknown',
          ipAddress: request.ip,
          userAgent: request.headers['user-agent'] || 'unknown',
          expiresEm: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 dias
        },
      });

      // Atualizar último acesso
      await prisma.usuario.update({
        where: { id: usuario.id },
        data: { ultimoAcesso: new Date() },
      });

      // Remover senha do retorno
      const { senha: _, ...usuarioSemSenha } = usuario;

      return reply.send({
        message: 'Login realizado com sucesso',
        usuario: usuarioSemSenha,
        token,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({
          error: 'Dados inválidos',
          details: error.errors,
          statusCode: 400,
        });
      }
      console.error('Erro no login:', error);
      return reply.status(500).send({
        error: 'Erro interno do servidor',
        statusCode: 500,
      });
    }
  });

  // GET /api/auth/me - Retorna dados do usuário logado
  app.get('/me', async (request, reply) => {
    try {
      const authHeader = request.headers.authorization;

      if (!authHeader) {
        return reply.status(401).send({
          error: 'Token não fornecido',
          statusCode: 401,
        });
      }

      const [, token] = authHeader.split(' ');

      if (!token) {
        return reply.status(401).send({
          error: 'Token mal formatado',
          statusCode: 401,
        });
      }

      const payload = verifyToken(token);

      const usuario = await prisma.usuario.findUnique({
        where: { id: payload.sub },
        select: {
          id: true,
          nome: true,
          email: true,
          cpf: true,
          telefone: true,
          tipo: true,
          status: true,
          avatar: true,
          dataNascimento: true,
          sexo: true,
          cep: true,
          logradouro: true,
          numero: true,
          complemento: true,
          bairro: true,
          cidade: true,
          estado: true,
          equipe: true,
          pcd: true,
          tipoPcd: true,
          newsletter: true,
          criadoEm: true,
        },
      });

      if (!usuario) {
        return reply.status(401).send({
          error: 'Usuário não encontrado',
          statusCode: 401,
        });
      }

      return reply.send({ usuario });
    } catch (error) {
      return reply.status(401).send({
        error: 'Token inválido ou expirado',
        statusCode: 401,
      });
    }
  });

  // POST /api/auth/refresh
  app.post('/refresh', async (request, reply) => {
    try {
      const authHeader = request.headers.authorization;

      if (!authHeader) {
        return reply.status(401).send({
          error: 'Token não fornecido',
          statusCode: 401,
        });
      }

      const [, oldToken] = authHeader.split(' ');

      if (!oldToken) {
        return reply.status(401).send({
          error: 'Token mal formatado',
          statusCode: 401,
        });
      }

      const payload = verifyToken(oldToken);

      const usuario = await prisma.usuario.findUnique({
        where: { id: payload.sub },
        select: {
          id: true,
          tipo: true,
          status: true,
        },
      });

      if (!usuario || usuario.status !== 'ATIVO') {
        return reply.status(401).send({
          error: 'Usuário não encontrado ou inativo',
          statusCode: 401,
        });
      }

      // Gerar novo token
      const newToken = generateToken({
        sub: usuario.id,
        tipo: usuario.tipo,
      });

      // Invalidar sessão antiga e criar nova
      await prisma.sessao.deleteMany({
        where: { token: oldToken },
      });

      await prisma.sessao.create({
        data: {
          usuarioId: usuario.id,
          token: newToken,
          dispositivo: request.headers['user-agent'] || 'unknown',
          ipAddress: request.ip,
          userAgent: request.headers['user-agent'] || 'unknown',
          expiresEm: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
      });

      return reply.send({
        message: 'Token renovado com sucesso',
        token: newToken,
      });
    } catch (error) {
      return reply.status(401).send({
        error: 'Token inválido ou expirado',
        statusCode: 401,
      });
    }
  });

  // POST /api/auth/logout
  app.post('/logout', async (request, reply) => {
    try {
      const authHeader = request.headers.authorization;

      if (!authHeader) {
        return reply.status(401).send({
          error: 'Token não fornecido',
          statusCode: 401,
        });
      }

      const [, token] = authHeader.split(' ');

      if (token) {
        // Remover sessão
        await prisma.sessao.deleteMany({
          where: { token },
        });
      }

      return reply.send({
        message: 'Logout realizado com sucesso',
      });
    } catch (error) {
      return reply.status(500).send({
        error: 'Erro ao realizar logout',
        statusCode: 500,
      });
    }
  });

  // POST /api/auth/esqueci-senha
  app.post('/esqueci-senha', async (request, reply) => {
    const schema = z.object({
      email: z.string().email('Email inválido'),
    });

    try {
      const { email } = schema.parse(request.body);

      const usuario = await prisma.usuario.findUnique({
        where: { email },
      });

      // Sempre retorna sucesso para não expor se o email existe
      if (!usuario) {
        return reply.send({
          message: 'Se o email estiver cadastrado, você receberá um link para redefinir sua senha',
        });
      }

      // TODO: Implementar envio de email com token de reset
      // Por enquanto, apenas retorna sucesso
      return reply.send({
        message: 'Se o email estiver cadastrado, você receberá um link para redefinir sua senha',
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({
          error: 'Email inválido',
          statusCode: 400,
        });
      }
      return reply.status(500).send({
        error: 'Erro interno do servidor',
        statusCode: 500,
      });
    }
  });

  // POST /api/auth/reset-senha
  app.post('/reset-senha', async (request, reply) => {
    const schema = z.object({
      token: z.string(),
      novaSenha: z.string().min(6, 'Senha deve ter pelo menos 6 caracteres'),
    });

    try {
      const { token, novaSenha } = schema.parse(request.body);

      // TODO: Implementar verificação do token de reset
      // Por enquanto, retorna erro não implementado
      return reply.status(501).send({
        message: 'Reset de senha - Em desenvolvimento',
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({
          error: 'Dados inválidos',
          details: error.errors,
          statusCode: 400,
        });
      }
      return reply.status(500).send({
        error: 'Erro interno do servidor',
        statusCode: 500,
      });
    }
  });
}
