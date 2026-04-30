import { FastifyInstance } from 'fastify';
import { authMiddleware } from '../../middlewares/auth.middleware.js';

// ─── Types ────────────────────────────────────────────────────────────────────

interface CpfResult {
  nome: string | null;
  dataNascimento: string | null; // YYYY-MM-DD or null
  sexo: string | null;           // 'M' | 'F' | null
}

// ─── Cache in-memory ─────────────────────────────────────────────────────────
// Evita chamadas duplicadas ao mesmo CPF no mesmo processo (cada req = R$0,12)

const cache = new Map<string, CpfResult & { ts: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutos

function cacheGet(cpf: string): CpfResult | null {
  const hit = cache.get(cpf);
  if (!hit) return null;
  if (Date.now() - hit.ts > CACHE_TTL) { cache.delete(cpf); return null; }
  return { nome: hit.nome, dataNascimento: hit.dataNascimento, sexo: hit.sexo };
}

function cacheSet(cpf: string, result: CpfResult): void {
  // Evitar crescimento ilimitado: descartar os 50 mais antigos se atingir 500 entradas
  if (cache.size >= 500) {
    const oldest = [...cache.entries()].sort((a, b) => a[1].ts - b[1].ts).slice(0, 50);
    oldest.forEach(([k]) => cache.delete(k));
  }
  cache.set(cpf, { ...result, ts: Date.now() });
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Normaliza datas retornadas pela API Brasil para o formato YYYY-MM-DD.
 * A API pode retornar em diferentes formatos dependendo da versão:
 *  - "24/06/1988"   → DD/MM/YYYY
 *  - "1988-06-24"   → YYYY-MM-DD (já normalizado)
 *  - "24061988"     → DDMMYYYY concatenado (8 dígitos)
 */
function normalizarData(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;

  // Já no formato esperado
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;

  // DD/MM/YYYY
  const ddmmyyyy = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if (ddmmyyyy) return `${ddmmyyyy[3]}-${ddmmyyyy[2]}-${ddmmyyyy[1]}`;

  // DDMMYYYY — 8 dígitos sem separadores
  const concat = s.match(/^(\d{2})(\d{2})(\d{4})$/);
  if (concat) return `${concat[3]}-${concat[2]}-${concat[1]}`;

  return null;
}

// ─── Provider: API Brasil — Dados Cadastrais CPF ─────────────────────────────
// Documentação: https://doc.apibrasil.io/apis/creditos/fd25425c-bc08-11ef-bacf-000c298680a1
// Credencial necessária (painel https://apibrasil.com.br):
//   APIBRASIL_BEARER_TOKEN — token Bearer obtido no painel

async function consultarApiBrasil(cpf: string): Promise<CpfResult | null> {
  const bearerToken = process.env.APIBRASIL_BEARER_TOKEN;

  if (!bearerToken) return null; // serviço não configurado → silencioso

  let res: Response;
  try {
    res = await fetch('https://gateway.apibrasil.io/api/v2/consulta/cpf/credits', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${bearerToken}`,
      },
      body: JSON.stringify({ cpf, tipo: 'dados-cadastrais' }),
      signal: AbortSignal.timeout(10_000), // timeout 10 s
    });
  } catch (err) {
    console.error('[EnriquecimentoCPF] Erro de rede ao chamar API Brasil:', err);
    return { nome: null, dataNascimento: null, sexo: null };
  }

  if (!res.ok) {
    const texto = await res.text().catch(() => '');
    console.error(`[EnriquecimentoCPF] API Brasil retornou ${res.status}: ${texto}`);
    return { nome: null, dataNascimento: null, sexo: null };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const data: any = await res.json().catch(() => ({}));

  // Estrutura real: data.response.content.nome.conteudo.{nome, data_nascimento, sexo}
  const conteudo = data?.response?.content?.nome?.conteudo ?? {};

  const nome: string | null = conteudo?.nome ?? null;

  const rawDate: string | null = conteudo?.data_nascimento ?? null;
  const dataNascimento = rawDate ? normalizarData(rawDate) : null;

  // Sexo — tenta múltiplas chaves possíveis na resposta da API Brasil
  const rawSexo: string | null =
    conteudo?.sexo ??
    conteudo?.genero ??
    data?.response?.content?.sexo?.conteudo?.sexo ??
    data?.response?.content?.dados_cadastrais?.conteudo?.sexo ??
    null;
  const sexo: string | null =
    rawSexo === 'MASCULINO' || rawSexo === 'M' ? 'M' :
    rawSexo === 'FEMININO'  || rawSexo === 'F' ? 'F' :
    null;

  return { nome, dataNascimento, sexo };
}

// ─── Rotas ────────────────────────────────────────────────────────────────────

export async function enriquecimentoRoutes(app: FastifyInstance) {

  // ── POST /api/enriquecimento/cpf ──────────────────────────────────────────
  // Rota autenticada — usada por PDV, Admin e inscrição de atleta logado.
  app.post<{ Body: { cpf?: string } }>(
    '/cpf',
    { preHandler: [authMiddleware] },
    async (request, reply) => {
      if (!process.env.APIBRASIL_BEARER_TOKEN) {
        // Credenciais não configuradas → 503 silencioso no frontend
        return reply.status(503).send({ error: 'Serviço não configurado' });
      }

      const cpf = (request.body.cpf ?? '').replace(/\D/g, '');
      if (cpf.length !== 11) {
        return reply.status(400).send({ error: 'CPF inválido' });
      }

      const cached = cacheGet(cpf);
      if (cached) return reply.send(cached);

      const result: CpfResult = (await consultarApiBrasil(cpf)) ?? {
        nome: null, dataNascimento: null, sexo: null,
      };

      cacheSet(cpf, result);
      return reply.send(result);
    },
  );

  // ── POST /api/enriquecimento/cpf-publico ──────────────────────────────────
  // Rota pública — usada pela tela de cadastro (usuário ainda não autenticado).
  // Rate limit: 3 buscas / 5 minutos por IP para conter abuso (cada req = R$0,12).
  app.post<{ Body: { cpf?: string } }>(
    '/cpf-publico',
    {
      config: {
        rateLimit: {
          max: 3,
          timeWindow: '5 minutes',
          keyGenerator: (req) => req.ip,
          errorResponseBuilder: () => ({
            error: 'Muitas buscas. Aguarde alguns minutos e tente novamente.',
            statusCode: 429,
          }),
        },
      },
    },
    async (request, reply) => {
      if (!process.env.APIBRASIL_BEARER_TOKEN) {
        return reply.status(503).send({ error: 'Serviço não configurado' });
      }

      const cpf = (request.body.cpf ?? '').replace(/\D/g, '');
      if (cpf.length !== 11) {
        return reply.status(400).send({ error: 'CPF inválido' });
      }

      // O cache é compartilhado com a rota autenticada — se já foi buscado, não cobra novamente
      const cached = cacheGet(cpf);
      if (cached) return reply.send(cached);

      const result: CpfResult = (await consultarApiBrasil(cpf)) ?? {
        nome: null, dataNascimento: null, sexo: null,
      };

      cacheSet(cpf, result);
      return reply.send(result);
    },
  );
}
