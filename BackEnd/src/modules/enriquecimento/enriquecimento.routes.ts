import { FastifyInstance } from 'fastify';
import { authMiddleware } from '../../middlewares/auth.middleware.js';

// Cache in-memory: evita chamadas duplicadas ao mesmo CPF no mesmo processo
const cache = new Map<string, { nome: string | null; dataNascimento: string | null; sexo: string | null; ts: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutos

async function consultarBigDataCorp(cpf: string): Promise<{ nome: string | null; dataNascimento: string | null; sexo: string | null } | null> {
  const token = process.env.BIGDATACORP_ACCESS_TOKEN;
  if (!token) return null; // serviço não configurado ainda

  const res = await fetch('https://api.bigdatacorp.com.br/pessoas', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
      'AccessToken': token,
    },
    body: JSON.stringify({
      Datasets: 'basic_data',
      q: `doc{${cpf}}`,
    }),
  });

  if (!res.ok) return { nome: null, dataNascimento: null, sexo: null };

  const data = await res.json() as any;
  const r = data?.Result?.[0]?.basic_data?.Result?.[0];
  if (!r) return { nome: null, dataNascimento: null, sexo: null };

  const nome: string | null = r.Name ?? null;
  const dataNascimento: string | null = r.BirthDate
    ? (r.BirthDate as string).split('T')[0]
    : null;
  const sexo: string | null =
    r.Gender?.Code === 'M' ? 'M' :
    r.Gender?.Code === 'F' ? 'F' : null;

  return { nome, dataNascimento, sexo };
}

export async function enriquecimentoRoutes(app: FastifyInstance) {
  // POST /api/enriquecimento/cpf
  // Acessível por admin e colaboradores PDV (ambos autenticados)
  app.post<{ Body: { cpf?: string } }>('/cpf', {
    preHandler: [authMiddleware],
  }, async (request, reply) => {
    if (!process.env.BIGDATACORP_ACCESS_TOKEN) {
      // Serviço ainda não configurado — retorna 503 para o frontend ficar silencioso
      return reply.status(503).send({ error: 'Serviço não configurado' });
    }

    const cpf = (request.body.cpf ?? '').replace(/\D/g, '');
    if (cpf.length !== 11) {
      return reply.status(400).send({ error: 'CPF inválido' });
    }

    // Cache hit
    const hit = cache.get(cpf);
    if (hit && Date.now() - hit.ts < CACHE_TTL) {
      return reply.send({ nome: hit.nome, dataNascimento: hit.dataNascimento, sexo: hit.sexo });
    }

    let result: { nome: string | null; dataNascimento: string | null; sexo: string | null };
    try {
      result = (await consultarBigDataCorp(cpf)) ?? { nome: null, dataNascimento: null, sexo: null };
    } catch {
      result = { nome: null, dataNascimento: null, sexo: null };
    }

    // Limpar cache se estiver grande demais
    if (cache.size >= 500) {
      const oldest = [...cache.entries()].sort((a, b) => a[1].ts - b[1].ts).slice(0, 50);
      oldest.forEach(([k]) => cache.delete(k));
    }
    cache.set(cpf, { ...result, ts: Date.now() });

    return reply.send(result);
  });
}
