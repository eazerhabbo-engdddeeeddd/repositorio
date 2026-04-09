import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { adminMiddleware } from '../../middlewares/auth.middleware.js';
import { uploadsService } from '../uploads/uploads.service.js';
import { cacheService } from '../../services/cache.service.js';
import { notificarTodosAtletas } from '../notificacoes/notificacoes.service.js';
import { subcontaService } from '../../services/asaas-subconta.service.js';
import { env } from '../../config/env.js';

const CACHE = {
  PUBLICOS: 'eventos:publicos',
  ADMIN_TODOS: 'eventos:admin:todos',
  slug: (slug: string) => `evento:slug:${slug}`,
  admin: (id: string) => `evento:admin:${id}`,
};

// Schema de validação para criar evento
const criarEventoSchema = z.object({
  titulo: z.string().min(3, 'Título deve ter pelo menos 3 caracteres'),
  slug: z.string().optional(),
  descricao: z.string().min(10, 'Descrição deve ter pelo menos 10 caracteres'),
  regulamento: z.string().min(10, 'Regulamento deve ter pelo menos 10 caracteres'),
  dataEvento: z.string().transform((str) => new Date(str)),
  horarioLargada: z.string().optional(),
  localNome: z.string().min(3, 'Nome do local deve ter pelo menos 3 caracteres'),
  endereco: z.string().min(5, 'Endereço deve ter pelo menos 5 caracteres'),
  cidade: z.string().min(2, 'Cidade deve ter pelo menos 2 caracteres'),
  estado: z.string().length(2, 'Estado deve ter 2 caracteres (ex: SP)'),
  cep: z.string().optional(),
  coordenadas: z.string().optional(),
  imagemCapa: z.string().optional(),
  imagemBanner: z.string().optional(),
  galeria: z.array(z.string()).optional(),
  limiteInscricoes: z.number().int().positive().optional(),
  dataAberturaInscricoes: z.string().transform((str) => new Date(str)).optional().nullable(),
  dataEncerramentoInscricoes: z.string().transform((str) => new Date(str)).optional().nullable(),
  permitePcd: z.boolean().optional(),
  permiteIdoso: z.boolean().optional(),
  idadeMinima: z.number().int().min(0).optional(),
  idadeMaxima: z.number().int().positive().optional(),
  possuiKit: z.boolean().optional(),
  descricaoKit: z.string().optional(),
  tamanhosDisponiveis: z.array(z.string()).optional(),
  localRetirada: z.string().optional(),
  dataRetiradaInicio: z.string().transform((str) => new Date(str)).optional(),
  dataRetiradaFim: z.string().transform((str) => new Date(str)).optional(),
  horarioRetirada: z.string().optional(),
  informacoesEntregaKit: z.string().optional(),
  mapaPercurso: z.string().optional(),
  altimetria: z.string().optional(),
  observacoes: z.string().optional(),
  contatoEvento: z.string().optional(),
  status: z.enum([
    'RASCUNHO',
    // Inscrições Abertas
    'PRE_VENDA',
    'INSCRICOES_ABERTAS',
    'ULTIMAS_UNIDADES',
  ]).optional(),
  destaque: z.boolean().optional(),
  ordem: z.number().int().optional(),
  metaTitle: z.string().optional(),
  metaDescription: z.string().optional(),
  metaKeywords: z.string().optional(),
});

// Schema de validação para atualizar evento (todos campos opcionais)
const atualizarEventoSchema = criarEventoSchema.partial();

// Função para gerar slug a partir do título
function gerarSlug(titulo: string): string {
  return titulo
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // Remove acentos
    .replace(/[^a-z0-9\s-]/g, '') // Remove caracteres especiais
    .replace(/\s+/g, '-') // Substitui espaços por hífens
    .replace(/-+/g, '-') // Remove hífens duplicados
    .trim();
}

export async function eventosRoutes(app: FastifyInstance) {
  // GET /api/eventos - Listar eventos publicos
  app.get('/', async (request, reply) => {
    // Cache-Control: CDN/Vercel cacheia por 60s, browser por 30s, serve stale por 5min durante revalidação
    reply.header('Cache-Control', 'public, s-maxage=60, max-age=30, stale-while-revalidate=300');

    const cached = await cacheService.get<object>(CACHE.PUBLICOS);
    if (cached) return cached;

    const eventos = await prisma.evento.findMany({
      where: {
        status: {
          in: [
            'PRE_VENDA',
            'INSCRICOES_ABERTAS',
            'ULTIMAS_UNIDADES',
          ],
        },
      },
      select: {
        id: true,
        titulo: true,
        slug: true,
        descricao: true,
        dataEvento: true,
        horarioLargada: true,
        localNome: true,
        cidade: true,
        estado: true,
        imagemCapa: true,
        bannerImagemKey: true,
        kitImagemKey: true,
        cardImagemKey: true,
        status: true,
        destaque: true,
        categorias: {
          select: {
            id: true,
            nome: true,
            distancia: true,
            vagasTotal: true,
            vagasOcupadas: true,
          },
          where: {
            ativo: true,
          },
        },
      },
      orderBy: [
        { destaque: 'desc' },
        { dataEvento: 'asc' },
      ],
    });

    const eventosComUrls = eventos.map(e => uploadsService.formatarEventoComUrls(e));
    const result = { eventos: eventosComUrls };
    await cacheService.set(CACHE.PUBLICOS, result);
    return result;
  });

  // GET /api/eventos/:slug - Detalhes do evento
  app.get<{ Params: { slug: string } }>('/:slug', async (request, reply) => {
    const { slug } = request.params;

    // Cache-Control: CDN/Vercel cacheia por 60s, browser por 30s, serve stale por 5min
    reply.header('Cache-Control', 'public, s-maxage=60, max-age=30, stale-while-revalidate=300');

    const cached = await cacheService.get<object>(CACHE.slug(slug));
    if (cached) return cached;

    const evento = await prisma.evento.findUnique({
      where: { slug },
      include: {
        categorias: {
          where: { ativo: true },
          orderBy: { ordem: 'asc' },
        },
      },
    });

    if (!evento) {
      return reply.status(404).send({ error: 'Evento nao encontrado' });
    }

    const result = { evento: uploadsService.formatarEventoComUrls(evento) };
    await cacheService.set(CACHE.slug(slug), result);
    return result;
  });

  // POST /api/eventos - Criar evento (admin)
  app.post('/', { preHandler: [adminMiddleware] }, async (request, reply) => {
    try {
      const body = criarEventoSchema.parse(request.body);

      // Gerar slug se não fornecido
      let slug = body.slug || gerarSlug(body.titulo);

      // Verificar se slug já existe
      const slugExiste = await prisma.evento.findUnique({
        where: { slug },
      });

      if (slugExiste) {
        // Adicionar timestamp para tornar único
        slug = `${slug}-${Date.now()}`;
      }

      // Criar evento
      const evento = await prisma.evento.create({
        data: {
          criadoPorId: request.usuario!.id,
          titulo: body.titulo,
          slug,
          descricao: body.descricao,
          regulamento: body.regulamento,
          dataEvento: body.dataEvento,
          horarioLargada: body.horarioLargada,
          localNome: body.localNome,
          endereco: body.endereco,
          cidade: body.cidade,
          estado: body.estado.toUpperCase(),
          cep: body.cep,
          coordenadas: body.coordenadas,
          imagemCapa: body.imagemCapa,
          imagemBanner: body.imagemBanner,
          galeria: body.galeria || [],
          limiteInscricoes: body.limiteInscricoes,
          permitePcd: body.permitePcd ?? true,
          permiteIdoso: body.permiteIdoso ?? true,
          idadeMinima: body.idadeMinima ?? 16,
          idadeMaxima: body.idadeMaxima,
          possuiKit: body.possuiKit ?? true,
          descricaoKit: body.descricaoKit,
          tamanhosDisponiveis: body.tamanhosDisponiveis || [],
          localRetirada: body.localRetirada,
          dataRetiradaInicio: body.dataRetiradaInicio,
          dataRetiradaFim: body.dataRetiradaFim,
          horarioRetirada: body.horarioRetirada,
          informacoesEntregaKit: body.informacoesEntregaKit,
          mapaPercurso: body.mapaPercurso,
          altimetria: body.altimetria,
          observacoes: body.observacoes,
          contatoEvento: body.contatoEvento,
          status: body.status || 'RASCUNHO',
          destaque: body.destaque ?? false,
          ordem: body.ordem ?? 0,
          metaTitle: body.metaTitle,
          metaDescription: body.metaDescription,
          metaKeywords: body.metaKeywords,
        },
        include: {
          categorias: true,
        },
      });

      await cacheService.del(CACHE.PUBLICOS, CACHE.ADMIN_TODOS);

      return reply.status(201).send({
        message: 'Evento criado com sucesso',
        evento: uploadsService.formatarEventoComUrls(evento),
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({
          error: 'Dados inválidos',
          details: error.errors,
          statusCode: 400,
        });
      }
      console.error('Erro ao criar evento:', error);
      return reply.status(500).send({
        error: 'Erro interno do servidor',
        statusCode: 500,
      });
    }
  });

  // PUT /api/eventos/:id - Atualizar evento (admin)
  app.put<{ Params: { id: string } }>('/:id', { preHandler: [adminMiddleware] }, async (request, reply) => {
    try {
      const { id } = request.params;
      const body = atualizarEventoSchema.parse(request.body);

      // Verificar se evento existe
      const eventoExistente = await prisma.evento.findUnique({
        where: { id },
      });

      if (!eventoExistente) {
        return reply.status(404).send({
          error: 'Evento não encontrado',
          statusCode: 404,
        });
      }

      // Se slug for alterado, verificar unicidade
      if (body.slug && body.slug !== eventoExistente.slug) {
        const slugExiste = await prisma.evento.findUnique({
          where: { slug: body.slug },
        });

        if (slugExiste) {
          return reply.status(400).send({
            error: 'Slug já está em uso por outro evento',
            statusCode: 400,
          });
        }
      }

      // Preparar dados para atualização
      const dadosAtualizacao: any = { ...body };
      if (body.estado) {
        dadosAtualizacao.estado = body.estado.toUpperCase();
      }

      // Se status mudar para inscrições abertas e ainda não tem publicadoEm, definir agora
      const statusInscricoesAbertas = ['PRE_VENDA', 'INSCRICOES_ABERTAS', 'ULTIMAS_UNIDADES'];
      if (body.status && statusInscricoesAbertas.includes(body.status) && !eventoExistente.publicadoEm) {
        dadosAtualizacao.publicadoEm = new Date();
      }

      // Auto-criar subconta Asaas ao publicar evento pela primeira vez
      const statusPublicacao = ['PRE_VENDA', 'INSCRICOES_ABERTAS', 'ULTIMAS_UNIDADES', 'PUBLICADO'];
      if (
        body.status &&
        statusPublicacao.includes(body.status) &&
        !statusPublicacao.includes(eventoExistente.status) &&
        env.PAYMENT_GATEWAY === 'asaas'
      ) {
        subcontaService.criarSubconta(id).catch(err =>
          console.error(`[Subconta] Falha ao auto-criar subconta para evento ${id}:`, err)
        );
      }

      // Atualizar evento
      const evento = await prisma.evento.update({
        where: { id },
        data: dadosAtualizacao,
        include: {
          categorias: true,
        },
      });

      await cacheService.del(
        CACHE.PUBLICOS,
        CACHE.ADMIN_TODOS,
        CACHE.admin(id),
        CACHE.slug(eventoExistente.slug),
        ...(body.slug && body.slug !== eventoExistente.slug ? [CACHE.slug(body.slug)] : []),
      );

      // Notificar todos os atletas quando evento abre inscrições pela primeira vez
      if (
        body.status === 'INSCRICOES_ABERTAS' &&
        eventoExistente.status !== 'INSCRICOES_ABERTAS'
      ) {
        const dataFormatada = new Date(evento.dataEvento).toLocaleDateString('pt-BR', {
          day: '2-digit', month: 'long', year: 'numeric',
        });
        notificarTodosAtletas('EVENTO_ABERTO', (u) => ({
          nomeUsuario: u.nome.split(' ')[0],
          sexo: u.sexo,
          nomeEvento: evento.titulo,
          dataEvento: dataFormatada,
          cidadeEvento: `${evento.cidade}/${evento.estado}`,
        }), `/eventos/${evento.slug}`).catch(err => console.error('[Notificacoes] Falha ao notificar evento aberto:', err));
      }

      return reply.send({
        message: 'Evento atualizado com sucesso',
        evento: uploadsService.formatarEventoComUrls(evento),
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({
          error: 'Dados inválidos',
          details: error.errors,
          statusCode: 400,
        });
      }
      console.error('Erro ao atualizar evento:', error);
      return reply.status(500).send({
        error: 'Erro interno do servidor',
        statusCode: 500,
      });
    }
  });

  // DELETE /api/eventos/:id - Deletar evento (admin)
  app.delete<{ Params: { id: string } }>('/:id', { preHandler: [adminMiddleware] }, async (request, reply) => {
    try {
      const { id } = request.params;

      // Verificar se evento existe
      const evento = await prisma.evento.findUnique({
        where: { id },
        include: {
          inscricoes: {
            where: {
              status: {
                in: ['CONFIRMADA', 'PENDENTE_PAGAMENTO', 'AGUARDANDO_CONFIRMACAO'],
              },
            },
          },
        },
      });

      if (!evento) {
        return reply.status(404).send({
          error: 'Evento não encontrado',
          statusCode: 404,
        });
      }

      // Verificar se há inscrições ativas
      if (evento.inscricoes.length > 0) {
        return reply.status(400).send({
          error: 'Não é possível deletar evento com inscrições ativas',
          statusCode: 400,
        });
      }

      await prisma.evento.delete({ where: { id } });

      await cacheService.del(
        CACHE.PUBLICOS,
        CACHE.ADMIN_TODOS,
        CACHE.admin(id),
        CACHE.slug(evento.slug),
      );

      return reply.send({ message: 'Evento deletado com sucesso' });
    } catch (error) {
      console.error('Erro ao deletar evento:', error);
      return reply.status(500).send({
        error: 'Erro interno do servidor',
        statusCode: 500,
      });
    }
  });

  // GET /api/eventos/admin/todos - Listar TODOS eventos (admin) - incluindo rascunhos
  app.get('/admin/todos', { preHandler: [adminMiddleware] }, async (request, reply) => {
    try {
      const cached = await cacheService.get<object>(CACHE.ADMIN_TODOS);
      if (cached) return cached;

      const eventos = await prisma.evento.findMany({
        select: {
          id: true,
          titulo: true,
          slug: true,
          dataEvento: true,
          cidade: true,
          estado: true,
          status: true,
          destaque: true,
          criadoEm: true,
          bannerImagemKey: true,
          kitImagemKey: true,
          cardImagemKey: true,
          _count: {
            select: {
              inscricoes: {
                where: { status: 'CONFIRMADA' },
              },
              categorias: true,
            },
          },
          inscricoes: {
            select: {
              status: true,
            },
          },
        },
        orderBy: [
          { criadoEm: 'desc' },
        ],
      });

      const eventosComUrls = eventos.map(e => uploadsService.formatarEventoComUrls(e));
      const result = { eventos: eventosComUrls };
      await cacheService.set(CACHE.ADMIN_TODOS, result);
      return result;
    } catch (error) {
      console.error('Erro ao listar eventos:', error);
      return reply.status(500).send({
        error: 'Erro interno do servidor',
        statusCode: 500,
      });
    }
  });

  // GET /api/eventos/admin/:id - Buscar evento por ID (admin)
  app.get<{ Params: { id: string } }>('/admin/:id', { preHandler: [adminMiddleware] }, async (request, reply) => {
    try {
      const { id } = request.params;

      const cached = await cacheService.get<object>(CACHE.admin(id));
      if (cached) return cached;

      const evento = await prisma.evento.findUnique({
        where: { id },
        include: {
          categorias: {
            orderBy: { ordem: 'asc' },
          },
          cupons: {
            orderBy: { criadoEm: 'desc' },
          },
          _count: {
            select: {
              inscricoes: {
                where: { status: 'CONFIRMADA' },
              },
            },
          },
        },
      });

      if (!evento) {
        return reply.status(404).send({
          error: 'Evento não encontrado',
          statusCode: 404,
        });
      }

      const result = { evento: uploadsService.formatarEventoComUrls(evento) };
      await cacheService.set(CACHE.admin(id), result);
      return result;
    } catch (error) {
      console.error('Erro ao buscar evento:', error);
      return reply.status(500).send({
        error: 'Erro interno do servidor',
        statusCode: 500,
      });
    }
  });

  // GET /api/eventos/admin/:id/stats - KPIs do evento (dashboard hub)
  app.get<{ Params: { id: string } }>('/admin/:id/stats', { preHandler: [adminMiddleware] }, async (request, reply) => {
    try {
      const { id } = request.params;

      const [evento, inscricoesStats, faturamento, suporteAbertas, despesasAggregate, despesasPagas] = await Promise.all([
        prisma.evento.findUnique({
          where: { id },
          select: {
            id: true,
            titulo: true,
            slug: true,
            dataEvento: true,
            horarioLargada: true,
            status: true,
            cidade: true,
            estado: true,
          },
        }),
        prisma.inscricao.groupBy({
          by: ['status'],
          where: { eventoId: id },
          _count: true,
        }),
        prisma.pagamento.aggregate({
          where: {
            inscricao: { eventoId: id },
            status: 'APROVADO',
          },
          _sum: { valor: true },
          _count: true,
        }),
        prisma.solicitacaoSuporte.count({
          where: { eventoId: id, status: 'ABERTA' },
        }),
        prisma.despesa.aggregate({
          where: { eventoId: id },
          _sum: { valorCentavos: true },
          _count: true,
        }),
        prisma.despesa.count({
          where: {
            eventoId: id,
            transferencia: { status: 'APROVADA' },
          },
        }),
      ]);

      if (!evento) {
        return reply.status(404).send({ error: 'Evento não encontrado', statusCode: 404 });
      }

      const getCount = (status: string) =>
        inscricoesStats.find((s) => s.status === status)?._count ?? 0;

      const confirmadas = getCount('CONFIRMADA');
      const canceladas =
        getCount('CANCELADA') + getCount('EXPIRADA') + getCount('REEMBOLSADA');
      const total = inscricoesStats.reduce((acc, s) => acc + s._count, 0);

      return {
        evento,
        inscricoes: { total, confirmadas, canceladas },
        faturamento: {
          totalConfirmado: faturamento._sum.valor ?? 0,
          quantidadeTransacoes: faturamento._count,
        },
        suporte: { abertas: suporteAbertas },
        despesas: {
          total: despesasAggregate._sum.valorCentavos ?? 0,
          quantidade: despesasAggregate._count,
          pagas: despesasPagas,
        },
      };
    } catch (error) {
      console.error('Erro ao buscar stats do evento:', error);
      return reply.status(500).send({ error: 'Erro interno do servidor', statusCode: 500 });
    }
  });

  // GET /api/eventos/admin/:id/vagas - Controle de vagas por categoria (somente CONFIRMADAS)
  app.get<{ Params: { id: string } }>('/admin/:id/vagas', { preHandler: [adminMiddleware] }, async (request, reply) => {
    try {
      const { id } = request.params;

      const evento = await prisma.evento.findUnique({ where: { id }, select: { id: true } });
      if (!evento) {
        return reply.status(404).send({ error: 'Evento não encontrado', statusCode: 404 });
      }

      const [categorias, confirmadasPorCategoria] = await Promise.all([
        prisma.categoria.findMany({
          where: { eventoId: id, ativo: true },
          select: {
            id: true,
            nome: true,
            distancia: true,
            vagasTotal: true,
          },
          orderBy: { ordem: 'asc' },
        }),
        prisma.inscricao.groupBy({
          by: ['categoriaId'],
          where: { eventoId: id, status: 'CONFIRMADA' },
          _count: { id: true },
        }),
      ]);

      const getConfirmadas = (catId: string) =>
        confirmadasPorCategoria.find((g) => g.categoriaId === catId)?._count.id ?? 0;

      const categoriasComVagas = categorias.map((cat) => {
        const confirmadas = getConfirmadas(cat.id);
        return {
          id: cat.id,
          nome: cat.nome,
          distancia: cat.distancia,
          vagas: cat.vagasTotal,
          confirmadas,
          restantes: cat.vagasTotal != null ? Math.max(0, cat.vagasTotal - confirmadas) : null,
        };
      });

      // Totais (só soma categorias com limite definido)
      const categoriasComLimite = categoriasComVagas.filter((c) => c.vagas != null);
      const totalVagas = categoriasComLimite.length > 0
        ? categoriasComLimite.reduce((s, c) => s + (c.vagas ?? 0), 0)
        : null;
      const totalConfirmadas = categoriasComVagas.reduce((s, c) => s + c.confirmadas, 0);
      const totalRestantes = totalVagas != null ? Math.max(0, totalVagas - totalConfirmadas) : null;

      return {
        totais: { vagas: totalVagas, confirmadas: totalConfirmadas, restantes: totalRestantes },
        categorias: categoriasComVagas,
      };
    } catch (error) {
      console.error('Erro ao buscar vagas do evento:', error);
      return reply.status(500).send({ error: 'Erro interno do servidor', statusCode: 500 });
    }
  });

  // ─── Subcontas Asaas ──────────────────────────────────────────────────────

  // GET /api/eventos/admin/:id/saldo — Saldo ao vivo da subconta do evento
  app.get<{ Params: { id: string } }>('/admin/:id/saldo', { preHandler: [adminMiddleware] }, async (request, reply) => {
    try {
      const { id } = request.params;

      // Verificar se evento existe
      const evento = await prisma.evento.findUnique({ where: { id }, select: { id: true } });
      if (!evento) {
        return reply.status(404).send({ error: 'Evento não encontrado' });
      }

      const saldo = await subcontaService.consultarSaldo(id);
      if (!saldo) {
        return reply.send({
          temSubconta: false,
          disponivelCentavos: 0,
          totalCentavos: 0,
          disponivelFormatado: 'R$ 0,00',
        });
      }

      return reply.send({
        temSubconta: true,
        disponivelCentavos: saldo.disponivelCentavos,
        totalCentavos: saldo.totalCentavos,
        disponivelFormatado: new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(saldo.disponivelCentavos / 100),
      });
    } catch (err: any) {
      console.error('[Saldo Subconta] Erro:', err);
      return reply.status(502).send({ error: err.message || 'Erro ao consultar saldo' });
    }
  });

  // POST /api/eventos/admin/:id/subconta — Criar subconta manualmente
  app.post<{ Params: { id: string } }>('/admin/:id/subconta', { preHandler: [adminMiddleware] }, async (request, reply) => {
    try {
      const { id } = request.params;

      const evento = await prisma.evento.findUnique({ where: { id }, select: { id: true, titulo: true } });
      if (!evento) {
        return reply.status(404).send({ error: 'Evento não encontrado' });
      }

      const result = await subcontaService.criarSubconta(id);

      return reply.status(result.isNew ? 201 : 200).send({
        message: result.isNew ? 'Subconta criada com sucesso' : 'Subconta já existia',
        walletId: result.walletId,
        isNew: result.isNew,
      });
    } catch (err: any) {
      console.error('[Criar Subconta] Erro:', err);
      return reply.status(500).send({ error: err.message || 'Erro ao criar subconta' });
    }
  });
}
