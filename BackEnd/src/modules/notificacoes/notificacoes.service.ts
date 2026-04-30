import Anthropic from '@anthropic-ai/sdk';
import { env } from '../../config/env.js';
import { prisma } from '../../config/database.js';
import { claudeRateLimiter } from '../../lib/rate-limiters.js';
import { getNotificacoesQueue } from '../../queues/notificacoes.queue.js';

const client = env.ANTHROPIC_API_KEY
  ? new Anthropic({ apiKey: env.ANTHROPIC_API_KEY })
  : null;

export type TipoNotificacao =
  | 'BOAS_VINDAS'
  | 'EVENTO_ABERTO'
  | 'INSCRICAO_CONFIRMADA'
  | 'EVENTO_7_DIAS'
  | 'EVENTO_1_DIA';

export interface DadosNotificacao {
  nomeUsuario: string;
  sexo?: string | null;
  nomeEvento?: string;
  dataEvento?: string;
  cidadeEvento?: string;
  categoriaEvento?: string;
}

export const TITULOS: Record<TipoNotificacao, string> = {
  BOAS_VINDAS: 'Bem-vindo(a) ao ContaPassos!',
  EVENTO_ABERTO: 'Novo evento disponível',
  INSCRICAO_CONFIRMADA: 'Inscrição confirmada!',
  EVENTO_7_DIAS: 'Sua corrida está chegando!',
  EVENTO_1_DIA: 'Amanhã é o grande dia!',
};

const PROMPTS: Record<TipoNotificacao, (d: DadosNotificacao) => string> = {
  BOAS_VINDAS: (d) => `
Gere uma mensagem curta e animada de boas-vindas para a plataforma ContaPassos,
que é uma plataforma de inscrições em corridas de rua.
Usuário: ${d.nomeUsuario}, sexo: ${d.sexo ?? 'não informado'}.
Adapte o gênero gramaticalmente (ex: "bem-vindo" ou "bem-vinda").
A mensagem deve ser calorosa, motivadora e mencionar que na plataforma ele/ela pode
se inscrever em eventos de corrida. Máximo 2 frases. Sem emojis excessivos, no máximo 1.`,

  EVENTO_ABERTO: (d) => `
Gere uma mensagem curta e animada avisando que um novo evento de corrida acabou de abrir inscrições.
Usuário: ${d.nomeUsuario}, sexo: ${d.sexo ?? 'não informado'}.
Evento: "${d.nomeEvento}", data: ${d.dataEvento}, cidade: ${d.cidadeEvento}.
A mensagem deve ser empolgante e convidar o usuário a garantir sua vaga. Máximo 2 frases. No máximo 1 emoji.`,

  INSCRICAO_CONFIRMADA: (d) => `
Gere uma mensagem curta e animada confirmando que a inscrição do usuário em um evento de corrida foi confirmada.
Usuário: ${d.nomeUsuario}, sexo: ${d.sexo ?? 'não informado'}.
Evento: "${d.nomeEvento}", data: ${d.dataEvento}, cidade: ${d.cidadeEvento}, categoria: ${d.categoriaEvento}.
A mensagem deve ser calorosa, parabenizar e motivar para o treino. Máximo 2 frases. No máximo 1 emoji.`,

  EVENTO_7_DIAS: (d) => `
Gere uma mensagem curta avisando que faltam 7 dias para o evento de corrida do usuário.
Usuário: ${d.nomeUsuario}, sexo: ${d.sexo ?? 'não informado'}.
Evento: "${d.nomeEvento}", data: ${d.dataEvento}, cidade: ${d.cidadeEvento}.
A mensagem deve ser motivadora e incentivar a preparação final. Máximo 2 frases. No máximo 1 emoji.`,

  EVENTO_1_DIA: (d) => `
Gere uma mensagem curta e empolgante avisando que amanhã é o dia do evento de corrida do usuário.
Usuário: ${d.nomeUsuario}, sexo: ${d.sexo ?? 'não informado'}.
Evento: "${d.nomeEvento}", cidade: ${d.cidadeEvento}.
A mensagem deve ser super animada e energizante para o grande dia. Máximo 2 frases. No máximo 1 emoji.`,
};

export async function gerarMensagemClaude(tipo: TipoNotificacao, dados: DadosNotificacao): Promise<string> {
  if (!client) {
    return mensagemFallback(tipo, dados);
  }

  try {
    // Rate limiting: aguarda token antes de chamar Anthropic API
    await claudeRateLimiter.waitForToken();

    const prompt = PROMPTS[tipo](dados);
    const response = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 150,
      messages: [
        {
          role: 'user',
          content: `${prompt}\n\nResponda APENAS com o texto da notificação, sem aspas, sem explicações.`,
        },
      ],
    });

    const text = response.content[0];
    if (text.type === 'text') {
      return text.text.trim();
    }
  } catch (err) {
    console.error('[Notificacoes] Erro ao chamar Claude:', err);
  }

  return mensagemFallback(tipo, dados);
}

export function mensagemFallback(tipo: TipoNotificacao, dados: DadosNotificacao): string {
  const pronome = dados.sexo === 'F' ? 'bem-vinda' : 'bem-vindo';
  switch (tipo) {
    case 'BOAS_VINDAS':
      return `Seja ${pronome} ao ContaPassos, ${dados.nomeUsuario}! Aqui você encontra os melhores eventos de corrida da sua região.`;
    case 'EVENTO_ABERTO':
      return `Novo evento disponível: ${dados.nomeEvento} em ${dados.cidadeEvento}. Garanta sua vaga!`;
    case 'INSCRICAO_CONFIRMADA':
      return `Sua inscrição no evento ${dados.nomeEvento} foi confirmada! Bons treinos, ${dados.nomeUsuario}.`;
    case 'EVENTO_7_DIAS':
      return `Faltam apenas 7 dias para o ${dados.nomeEvento}! É hora de caprichar na preparação final.`;
    case 'EVENTO_1_DIA':
      return `Amanhã é o grande dia! O ${dados.nomeEvento} te espera. Descanse bem esta noite!`;
  }
}

/**
 * Enfileira um NotificacaoJob para geração assíncrona via Claude.
 * O worker notificacoes-claude.worker.ts processa a fila e cria o registro Notificacao.
 * Se dedupeKey for fornecida e já existir, a criação é silenciosamente ignorada (P2002).
 */
export async function criarNotificacao(
  usuarioId: string,
  tipo: TipoNotificacao,
  dados: DadosNotificacao,
  linkUrl?: string,
  dedupeKey?: string,
) {
  let createdJobId: string | undefined;
  try {
    const dbJob = await prisma.notificacaoJob.create({
      data: {
        usuarioId,
        tipo,
        dadosJson: dados as any,
        linkUrl: linkUrl ?? null,
        dedupeKey: dedupeKey ?? null,
      },
    });
    createdJobId = dbJob.id;
  } catch (err: any) {
    if (err?.code === 'P2002') {
      // Dedup: job já existe para esta chave — ignorar silenciosamente
      return;
    }
    throw err;
  }
  // Enqueue to BullMQ (non-fatal if fails — startup recovery handles it)
  getNotificacoesQueue().add('process-notificacao', { notificacaoJobId: createdJobId }, {
    jobId: createdJobId,
  }).catch(() => {});
}

export async function notificarInscricaoConfirmada(inscricaoId: string) {
  const inscricao = await prisma.inscricao.findUnique({
    where: { id: inscricaoId },
    select: {
      usuarioId: true,
      nomeAtleta: true,
      sexo: true,
      evento: { select: { titulo: true, dataEvento: true, cidade: true, estado: true, slug: true } },
      categoria: { select: { nome: true } },
      usuario: { select: { tipo: true } },
    },
  });

  if (!inscricao || inscricao.usuario.tipo !== 'ATLETA') return;

  const dataFormatada = new Date(inscricao.evento.dataEvento).toLocaleDateString('pt-BR', {
    day: '2-digit', month: 'long', year: 'numeric',
  });

  await criarNotificacao(
    inscricao.usuarioId,
    'INSCRICAO_CONFIRMADA',
    {
      nomeUsuario: inscricao.nomeAtleta.split(' ')[0],
      sexo: inscricao.sexo,
      nomeEvento: inscricao.evento.titulo,
      dataEvento: dataFormatada,
      cidadeEvento: `${inscricao.evento.cidade}/${inscricao.evento.estado}`,
      categoriaEvento: inscricao.categoria.nome,
    },
    `/eventos/${inscricao.evento.slug}`,
    `INSCRICAO_CONFIRMADA:${inscricaoId}`,   // ← dedupeKey added
  );
}

/**
 * Notifica todos os atletas ativos com mensagem de massa.
 * M3 — Usa mensagemFallback (sem chamada à API do Claude) para evitar:
 *   - Sobrecarga de memória (todos os atletas carregados de uma vez)
 *   - Travamento por chamadas Claude em série (1 call/atleta × milhares de atletas)
 *   - Rate limit da API Claude em notificações em massa
 * Processa em lotes de 100 para controlar uso de memória.
 */
export async function notificarTodosAtletas(
  tipo: TipoNotificacao,
  getDados: (usuario: { id: string; nome: string; sexo: string | null }) => DadosNotificacao,
  linkUrl?: string,
) {
  const BATCH_SIZE = 100;
  let skip = 0;

  while (true) {
    const atletas = await prisma.usuario.findMany({
      where: { tipo: 'ATLETA', status: 'ATIVO' },
      select: { id: true, nome: true, sexo: true },
      take: BATCH_SIZE,
      skip,
    });

    if (atletas.length === 0) break;

    const titulo = TITULOS[tipo];

    await Promise.all(
      atletas.map(async (atleta) => {
        try {
          const dados = getDados(atleta);
          // Usa fallback diretamente — sem API do Claude para notificações em massa
          const mensagem = mensagemFallback(tipo, dados);
          await prisma.notificacao.create({
            data: { usuarioId: atleta.id, tipo, titulo, mensagem, linkUrl: linkUrl ?? null },
          });
        } catch (err) {
          console.error(`[Notificacoes] Falha ao notificar usuário ${atleta.id}:`, err);
        }
      }),
    );

    skip += BATCH_SIZE;
    if (atletas.length < BATCH_SIZE) break;
  }
}
