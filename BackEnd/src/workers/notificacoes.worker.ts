import { prisma } from '../config/database.js';
import { criarNotificacao } from '../modules/notificacoes/notificacoes.service.js';

let intervalo: NodeJS.Timeout | null = null;

async function verificarEventosProximos() {
  const agora = new Date();

  // Janelas de tempo: eventos que começam em 6h30–7h30 a partir de agora (1 dia = 24h ± 30min)
  // e eventos que começam em 6d23h–7d1h a partir de agora (7 dias ± 30min)

  function janelaHoras(horas: number) {
    const inicio = new Date(agora.getTime() + (horas - 0.5) * 60 * 60 * 1000);
    const fim = new Date(agora.getTime() + (horas + 0.5) * 60 * 60 * 1000);
    return { inicio, fim };
  }

  const janela7Dias = janelaHoras(7 * 24);
  const janela1Dia = janelaHoras(24);

  async function processarJanela(
    janela: { inicio: Date; fim: Date },
    tipo: 'EVENTO_7_DIAS' | 'EVENTO_1_DIA',
  ) {
    const eventos = await prisma.evento.findMany({
      where: {
        dataEvento: { gte: janela.inicio, lte: janela.fim },
        status: { notIn: ['CANCELADO', 'RASCUNHO'] },
      },
      select: {
        id: true,
        titulo: true,
        slug: true,
        dataEvento: true,
        cidade: true,
        estado: true,
      },
    });

    for (const evento of eventos) {
      // Buscar atletas inscritos e confirmados neste evento
      const inscricoes = await prisma.inscricao.findMany({
        where: {
          eventoId: evento.id,
          status: 'CONFIRMADA',
          usuario: { tipo: 'ATLETA', status: 'ATIVO' },
        },
        select: {
          usuarioId: true,
          usuario: { select: { nome: true, sexo: true } },
        },
      });

      const dataFormatada = new Date(evento.dataEvento).toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: 'long',
        year: 'numeric',
      });

      for (const { usuarioId, usuario } of inscricoes) {
        // dedupeKey scoped to tipo + user + event — unique per intended notification
        const dedupeKey = `${tipo}:${usuarioId}:${evento.id}`;

        // criarNotificacao silently swallows P2002 if dedupeKey already exists,
        // covering PENDING, PROCESSING, and DONE jobs. No pre-check needed.
        await criarNotificacao(
          usuarioId,
          tipo,
          {
            nomeUsuario: usuario.nome.split(' ')[0],
            sexo: usuario.sexo,
            nomeEvento: evento.titulo,
            dataEvento: dataFormatada,
            cidadeEvento: `${evento.cidade}/${evento.estado}`,
          },
          `/eventos/${evento.slug}`,
          dedupeKey,
        );
      }
    }
  }

  try {
    await processarJanela(janela7Dias, 'EVENTO_7_DIAS');
    await processarJanela(janela1Dia, 'EVENTO_1_DIA');
  } catch (err) {
    console.error('[NotificacoesWorker] Erro:', err);
  }
}

export function iniciarNotificacoesWorker(intervalMs = 60 * 60 * 1000) {
  console.log('[NotificacoesWorker] Iniciado — verificando a cada', intervalMs / 60000, 'min');
  intervalo = setInterval(verificarEventosProximos, intervalMs);
  // Roda imediatamente também
  verificarEventosProximos();
}

export function pararNotificacoesWorker() {
  if (intervalo) {
    clearInterval(intervalo);
    intervalo = null;
  }
}
