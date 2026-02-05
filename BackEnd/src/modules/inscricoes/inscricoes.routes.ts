import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { prisma } from '../../config/database.js';
import { authMiddleware, adminMiddleware } from '../../middlewares/auth.middleware.js';

// Validação matemática do CPF
function validarCPF(cpf: string): boolean {
  const cpfLimpo = cpf.replace(/\D/g, '');

  if (cpfLimpo.length !== 11) return false;
  if (/^(\d)\1+$/.test(cpfLimpo)) return false;

  let soma = 0;
  for (let i = 0; i < 9; i++) {
    soma += parseInt(cpfLimpo.charAt(i)) * (10 - i);
  }
  let resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== parseInt(cpfLimpo.charAt(9))) return false;

  soma = 0;
  for (let i = 0; i < 10; i++) {
    soma += parseInt(cpfLimpo.charAt(i)) * (11 - i);
  }
  resto = (soma * 10) % 11;
  if (resto === 10 || resto === 11) resto = 0;
  if (resto !== parseInt(cpfLimpo.charAt(10))) return false;

  return true;
}

// Calcula idade a partir da data de nascimento
function calcularIdade(dataNascimento: Date): number {
  const hoje = new Date();
  let idade = hoje.getFullYear() - dataNascimento.getFullYear();
  const mesAtual = hoje.getMonth();
  const mesNascimento = dataNascimento.getMonth();

  if (mesAtual < mesNascimento || (mesAtual === mesNascimento && hoje.getDate() < dataNascimento.getDate())) {
    idade--;
  }

  return idade;
}

// Schema de validação para criar inscrição
const criarInscricaoSchema = z.object({
  eventoId: z.string().min(1, 'ID do evento é obrigatório'),
  categoriaId: z.string().min(1, 'ID da categoria é obrigatório'),
  loteId: z.string().min(1, 'ID do lote é obrigatório'),
  cupomCodigo: z.string().optional(),
  // Dados do atleta
  nomeAtleta: z.string().min(3, 'Nome deve ter pelo menos 3 caracteres'),
  cpf: z.string().length(11, 'CPF deve ter 11 dígitos'),
  email: z.string().email('Email inválido'),
  telefone: z.string().min(10, 'Telefone inválido'),
  dataNascimento: z.string().transform((str) => new Date(str)),
  sexo: z.enum(['M', 'F'], { message: 'Sexo deve ser M ou F' }),
  cidade: z.string().min(2, 'Cidade é obrigatória'),
  estado: z.string().length(2, 'Estado deve ter 2 caracteres'),
  // Opcionais
  equipe: z.string().optional(),
  pcd: z.boolean().optional(),
  tipoPcd: z.string().optional(),
  tempoEstimado: z.string().optional(),
  tamanhoKit: z.string().optional(),
});

export async function inscricoesRoutes(app: FastifyInstance) {
  // POST /api/inscricoes - Criar inscrição
  app.post('/', { preHandler: [authMiddleware] }, async (request, reply) => {
    try {
      const body = criarInscricaoSchema.parse(request.body);
      const usuarioId = request.usuario!.id;

      // Verificar se evento existe e está aberto para inscrições
      const evento = await prisma.evento.findUnique({
        where: { id: body.eventoId },
      });

      if (!evento) {
        return reply.status(404).send({
          error: 'Evento não encontrado',
          statusCode: 404,
        });
      }

      // Verificar se status permite inscrições
      const statusPermitidos = ['PRE_VENDA', 'INSCRICOES_ABERTAS', 'ULTIMAS_UNIDADES', 'PUBLICADO'];
      if (!statusPermitidos.includes(evento.status)) {
        return reply.status(400).send({
          error: 'Evento não está aberto para inscrições',
          statusCode: 400,
        });
      }

      // Validar CPF matematicamente
      if (!validarCPF(body.cpf)) {
        return reply.status(400).send({
          error: 'CPF inválido',
          statusCode: 400,
        });
      }

      // Calcular e validar idade
      const idade = calcularIdade(body.dataNascimento);

      // Validar idade mínima do evento
      if (evento.idadeMinima && idade < evento.idadeMinima) {
        return reply.status(400).send({
          error: `Idade mínima para este evento é ${evento.idadeMinima} anos. Sua idade: ${idade} anos.`,
          statusCode: 400,
        });
      }

      // Validar menor de idade (18 anos)
      if (idade < 18) {
        return reply.status(400).send({
          error: 'É necessário ter pelo menos 18 anos para se inscrever.',
          statusCode: 400,
        });
      }

      // Verificar se categoria existe e pertence ao evento
      const categoria = await prisma.categoria.findFirst({
        where: {
          id: body.categoriaId,
          eventoId: body.eventoId,
          ativo: true,
        },
      });

      if (!categoria) {
        return reply.status(404).send({
          error: 'Categoria não encontrada ou inativa',
          statusCode: 404,
        });
      }

      // Verificar vagas disponíveis na categoria
      if (categoria.vagasTotal && categoria.vagasOcupadas >= categoria.vagasTotal) {
        return reply.status(400).send({
          error: 'Categoria sem vagas disponíveis',
          statusCode: 400,
        });
      }

      // Validar idade mínima da categoria
      if (categoria.idadeMinima && idade < categoria.idadeMinima) {
        return reply.status(400).send({
          error: `Esta categoria exige idade mínima de ${categoria.idadeMinima} anos. Sua idade: ${idade} anos.`,
          statusCode: 400,
        });
      }

      // Validar idade máxima da categoria
      if (categoria.idadeMaxima && idade > categoria.idadeMaxima) {
        return reply.status(400).send({
          error: `Esta categoria exige idade máxima de ${categoria.idadeMaxima} anos. Sua idade: ${idade} anos.`,
          statusCode: 400,
        });
      }

      // Validar categorias de idoso (60+ anos)
      const nomeCategoria = categoria.nome.toLowerCase();
      if ((nomeCategoria.includes('idoso') || nomeCategoria.includes('60+') || nomeCategoria.includes('melhor idade')) && idade < 60) {
        return reply.status(400).send({
          error: `Esta categoria é exclusiva para idosos (60+ anos). Sua idade: ${idade} anos.`,
          statusCode: 400,
        });
      }

      // Verificar se lote existe, está ativo e dentro do período
      const lote = await prisma.lote.findFirst({
        where: {
          id: body.loteId,
          eventoId: body.eventoId,
          status: 'ATIVO',
        },
      });

      if (!lote) {
        return reply.status(404).send({
          error: 'Lote não encontrado ou inativo',
          statusCode: 404,
        });
      }

      const agora = new Date();
      if (agora < lote.dataInicio || agora > lote.dataFim) {
        return reply.status(400).send({
          error: 'Lote fora do período de vendas',
          statusCode: 400,
        });
      }

      // Verificar quantidade disponível no lote
      if (lote.quantidadeTotal && lote.quantidadeVendida >= lote.quantidadeTotal) {
        return reply.status(400).send({
          error: 'Lote esgotado',
          statusCode: 400,
        });
      }

      // Verificar se usuário já está inscrito neste evento
      const inscricaoExistente = await prisma.inscricao.findFirst({
        where: {
          usuarioId,
          eventoId: body.eventoId,
          status: {
            in: ['PENDENTE_PAGAMENTO', 'AGUARDANDO_CONFIRMACAO', 'CONFIRMADA'],
          },
        },
      });

      if (inscricaoExistente) {
        return reply.status(400).send({
          error: 'Você já possui uma inscrição ativa neste evento',
          statusCode: 400,
        });
      }

      // Calcular valor
      let valorInscricao = lote.valor;

      // Aplicar desconto PCD se aplicável
      if (body.pcd && lote.valorPcd) {
        valorInscricao = lote.valorPcd;
      }

      let valorDesconto = 0;
      let cupomId: string | null = null;

      // Aplicar cupom se fornecido
      if (body.cupomCodigo) {
        const cupom = await prisma.cupom.findFirst({
          where: {
            codigo: body.cupomCodigo.toUpperCase(),
            ativo: true,
            OR: [
              { eventoId: body.eventoId },
              { eventoId: null }, // Cupom global
            ],
          },
        });

        if (cupom) {
          const agora = new Date();
          if (agora >= cupom.dataInicio && agora <= cupom.dataFim) {
            // Verificar quantidade disponível
            if (!cupom.quantidadeTotal || cupom.quantidadeUsada < cupom.quantidadeTotal) {
              // Verificar valor mínimo
              if (!cupom.valorMinimo || valorInscricao >= cupom.valorMinimo) {
                if (cupom.tipo === 'PORCENTAGEM') {
                  valorDesconto = Math.floor(valorInscricao * (cupom.valor / 100));
                } else {
                  valorDesconto = cupom.valor;
                }
                cupomId = cupom.id;
              }
            }
          }
        }
      }

      const valorFinal = Math.max(0, valorInscricao - valorDesconto);

      // Criar inscrição em transação
      const inscricao = await prisma.$transaction(async (tx) => {
        // Criar inscrição
        const novaInscricao = await tx.inscricao.create({
          data: {
            usuarioId,
            eventoId: body.eventoId,
            categoriaId: body.categoriaId,
            loteId: body.loteId,
            cupomId,
            nomeAtleta: body.nomeAtleta,
            cpf: body.cpf,
            email: body.email,
            telefone: body.telefone,
            dataNascimento: body.dataNascimento,
            sexo: body.sexo,
            cidade: body.cidade,
            estado: body.estado.toUpperCase(),
            equipe: body.equipe,
            pcd: body.pcd ?? false,
            tipoPcd: body.tipoPcd,
            tempoEstimado: body.tempoEstimado,
            tamanhoKit: body.tamanhoKit,
            valorInscricao,
            valorDesconto,
            valorFinal,
            status: 'PENDENTE_PAGAMENTO',
          },
          include: {
            evento: {
              select: {
                id: true,
                titulo: true,
                slug: true,
                dataEvento: true,
              },
            },
            categoria: {
              select: {
                id: true,
                nome: true,
                distancia: true,
              },
            },
            lote: {
              select: {
                id: true,
                nome: true,
                valor: true,
              },
            },
          },
        });

        // Incrementar vagas ocupadas na categoria
        await tx.categoria.update({
          where: { id: body.categoriaId },
          data: {
            vagasOcupadas: {
              increment: 1,
            },
          },
        });

        // Incrementar quantidade vendida no lote
        await tx.lote.update({
          where: { id: body.loteId },
          data: {
            quantidadeVendida: {
              increment: 1,
            },
          },
        });

        // Incrementar uso do cupom se aplicável
        if (cupomId) {
          await tx.cupom.update({
            where: { id: cupomId },
            data: {
              quantidadeUsada: {
                increment: 1,
              },
            },
          });
        }

        return novaInscricao;
      });

      return reply.status(201).send({
        message: 'Inscrição criada com sucesso',
        inscricao,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return reply.status(400).send({
          error: 'Dados inválidos',
          details: error.errors,
          statusCode: 400,
        });
      }
      console.error('Erro ao criar inscrição:', error);
      return reply.status(500).send({
        error: 'Erro interno do servidor',
        statusCode: 500,
      });
    }
  });

  // GET /api/inscricoes/:id - Buscar inscrição por ID
  app.get<{ Params: { id: string } }>('/:id', { preHandler: [authMiddleware] }, async (request, reply) => {
    try {
      const { id } = request.params;
      const usuarioId = request.usuario!.id;
      const isAdmin = request.usuario!.tipo === 'ADMIN';

      const inscricao = await prisma.inscricao.findUnique({
        where: { id },
        include: {
          evento: {
            select: {
              id: true,
              titulo: true,
              slug: true,
              dataEvento: true,
              localNome: true,
              cidade: true,
              estado: true,
              imagemCapa: true,
            },
          },
          categoria: {
            select: {
              id: true,
              nome: true,
              distancia: true,
              genero: true,
            },
          },
          lote: {
            select: {
              id: true,
              nome: true,
              valor: true,
            },
          },
          pagamento: true,
          cupom: {
            select: {
              id: true,
              codigo: true,
              tipo: true,
              valor: true,
            },
          },
        },
      });

      if (!inscricao) {
        return reply.status(404).send({
          error: 'Inscrição não encontrada',
          statusCode: 404,
        });
      }

      // Verificar se usuário pode ver esta inscrição
      if (!isAdmin && inscricao.usuarioId !== usuarioId) {
        return reply.status(403).send({
          error: 'Acesso negado',
          statusCode: 403,
        });
      }

      return { inscricao };
    } catch (error) {
      console.error('Erro ao buscar inscrição:', error);
      return reply.status(500).send({
        error: 'Erro interno do servidor',
        statusCode: 500,
      });
    }
  });

  // GET /api/inscricoes/usuario/minhas - Listar inscrições do usuário logado
  app.get('/usuario/minhas', { preHandler: [authMiddleware] }, async (request, reply) => {
    try {
      const usuarioId = request.usuario!.id;

      const inscricoes = await prisma.inscricao.findMany({
        where: { usuarioId },
        include: {
          evento: {
            select: {
              id: true,
              titulo: true,
              slug: true,
              dataEvento: true,
              localNome: true,
              cidade: true,
              estado: true,
              imagemCapa: true,
            },
          },
          categoria: {
            select: {
              id: true,
              nome: true,
              distancia: true,
            },
          },
          pagamento: {
            select: {
              id: true,
              status: true,
              metodoPagamento: true,
            },
          },
        },
        orderBy: {
          criadoEm: 'desc',
        },
      });

      return { inscricoes };
    } catch (error) {
      console.error('Erro ao listar inscrições:', error);
      return reply.status(500).send({
        error: 'Erro interno do servidor',
        statusCode: 500,
      });
    }
  });

  // GET /api/inscricoes/evento/:eventoId - Listar inscrições de um evento (admin)
  app.get<{ Params: { eventoId: string }; Querystring: { status?: string; categoriaId?: string; busca?: string } }>(
    '/evento/:eventoId',
    { preHandler: [adminMiddleware] },
    async (request, reply) => {
      try {
        const { eventoId } = request.params;
        const { status, categoriaId, busca } = request.query;

        // Verificar se evento existe
        const evento = await prisma.evento.findUnique({
          where: { id: eventoId },
        });

        if (!evento) {
          return reply.status(404).send({
            error: 'Evento não encontrado',
            statusCode: 404,
          });
        }

        // Montar filtros
        const where: any = { eventoId };

        if (status) {
          where.status = status;
        }

        if (categoriaId) {
          where.categoriaId = categoriaId;
        }

        if (busca) {
          where.OR = [
            { nomeAtleta: { contains: busca, mode: 'insensitive' } },
            { cpf: { contains: busca } },
            { email: { contains: busca, mode: 'insensitive' } },
          ];
        }

        const inscricoes = await prisma.inscricao.findMany({
          where,
          include: {
            categoria: {
              select: {
                id: true,
                nome: true,
                distancia: true,
              },
            },
            lote: {
              select: {
                id: true,
                nome: true,
              },
            },
            pagamento: {
              select: {
                id: true,
                status: true,
                metodoPagamento: true,
              },
            },
          },
          orderBy: {
            criadoEm: 'desc',
          },
        });

        // Estatísticas
        const estatisticas = await prisma.inscricao.groupBy({
          by: ['status'],
          where: { eventoId },
          _count: true,
        });

        return {
          inscricoes,
          estatisticas,
          total: inscricoes.length,
        };
      } catch (error) {
        console.error('Erro ao listar inscrições do evento:', error);
        return reply.status(500).send({
          error: 'Erro interno do servidor',
          statusCode: 500,
        });
      }
    }
  );

  // PUT /api/inscricoes/:id/cancelar - Cancelar inscrição
  app.put<{ Params: { id: string } }>('/:id/cancelar', { preHandler: [authMiddleware] }, async (request, reply) => {
    try {
      const { id } = request.params;
      const usuarioId = request.usuario!.id;
      const isAdmin = request.usuario!.tipo === 'ADMIN';

      const inscricao = await prisma.inscricao.findUnique({
        where: { id },
        include: {
          pagamento: true,
        },
      });

      if (!inscricao) {
        return reply.status(404).send({
          error: 'Inscrição não encontrada',
          statusCode: 404,
        });
      }

      // Verificar permissão
      if (!isAdmin && inscricao.usuarioId !== usuarioId) {
        return reply.status(403).send({
          error: 'Acesso negado',
          statusCode: 403,
        });
      }

      // Verificar se pode cancelar
      if (inscricao.status === 'CANCELADA' || inscricao.status === 'REEMBOLSADA') {
        return reply.status(400).send({
          error: 'Inscrição já está cancelada',
          statusCode: 400,
        });
      }

      // Se já confirmada, precisaria de reembolso (apenas admin)
      if (inscricao.status === 'CONFIRMADA' && !isAdmin) {
        return reply.status(400).send({
          error: 'Inscrição confirmada só pode ser cancelada por um administrador',
          statusCode: 400,
        });
      }

      // Cancelar em transação
      await prisma.$transaction(async (tx) => {
        // Atualizar status da inscrição
        await tx.inscricao.update({
          where: { id },
          data: {
            status: 'CANCELADA',
            canceladaEm: new Date(),
          },
        });

        // Decrementar vagas ocupadas na categoria
        await tx.categoria.update({
          where: { id: inscricao.categoriaId },
          data: {
            vagasOcupadas: {
              decrement: 1,
            },
          },
        });

        // Decrementar quantidade vendida no lote
        await tx.lote.update({
          where: { id: inscricao.loteId },
          data: {
            quantidadeVendida: {
              decrement: 1,
            },
          },
        });

        // Decrementar uso do cupom se aplicável
        if (inscricao.cupomId) {
          await tx.cupom.update({
            where: { id: inscricao.cupomId },
            data: {
              quantidadeUsada: {
                decrement: 1,
              },
            },
          });
        }
      });

      return reply.send({
        message: 'Inscrição cancelada com sucesso',
      });
    } catch (error) {
      console.error('Erro ao cancelar inscrição:', error);
      return reply.status(500).send({
        error: 'Erro interno do servidor',
        statusCode: 500,
      });
    }
  });

  // PUT /api/inscricoes/:id/confirmar - Confirmar inscrição manualmente (admin)
  app.put<{ Params: { id: string } }>('/:id/confirmar', { preHandler: [adminMiddleware] }, async (request, reply) => {
    try {
      const { id } = request.params;

      const inscricao = await prisma.inscricao.findUnique({
        where: { id },
      });

      if (!inscricao) {
        return reply.status(404).send({
          error: 'Inscrição não encontrada',
          statusCode: 404,
        });
      }

      if (inscricao.status === 'CONFIRMADA') {
        return reply.status(400).send({
          error: 'Inscrição já está confirmada',
          statusCode: 400,
        });
      }

      // Gerar número do peito (próximo disponível para o evento)
      const ultimaInscricao = await prisma.inscricao.findFirst({
        where: {
          eventoId: inscricao.eventoId,
          status: 'CONFIRMADA',
        },
        orderBy: {
          numero: 'desc',
        },
      });

      const inscricaoAtualizada = await prisma.inscricao.update({
        where: { id },
        data: {
          status: 'CONFIRMADA',
          confirmadaEm: new Date(),
        },
        include: {
          evento: {
            select: {
              titulo: true,
            },
          },
          categoria: {
            select: {
              nome: true,
              distancia: true,
            },
          },
        },
      });

      return reply.send({
        message: 'Inscrição confirmada com sucesso',
        inscricao: inscricaoAtualizada,
      });
    } catch (error) {
      console.error('Erro ao confirmar inscrição:', error);
      return reply.status(500).send({
        error: 'Erro interno do servidor',
        statusCode: 500,
      });
    }
  });
}
