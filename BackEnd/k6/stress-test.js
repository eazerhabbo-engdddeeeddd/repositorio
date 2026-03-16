/**
 * k6 Stress Test — ContaPassos
 * Fluxo testado: Lista eventos → Detalhe do evento → Check duplicata (pré-inscrição)
 *
 * ─── Como usar ────────────────────────────────────────────────────────────────
 *
 *   BASE_URL  → URL do backend (obrigatório em produção)
 *   SCENARIO  → fase a executar (padrão: f1_smoke)
 *
 *   (rodar sempre da raiz do projeto)
 *
 *   k6 run --summary-export="testes_stress/f1_smoke.json"   -e BASE_URL=https://contapassos-production.up.railway.app -e SCENARIO=f1_smoke   BackEnd/k6/stress-test.js
 *   k6 run --summary-export="testes_stress/f2_carga.json"   -e BASE_URL=https://contapassos-production.up.railway.app -e SCENARIO=f2_carga   BackEnd/k6/stress-test.js
 *   k6 run --summary-export="testes_stress/f3_pressao.json" -e BASE_URL=https://contapassos-production.up.railway.app -e SCENARIO=f3_pressao BackEnd/k6/stress-test.js
 *   k6 run --summary-export="testes_stress/f4_stress.json"  -e BASE_URL=https://contapassos-production.up.railway.app -e SCENARIO=f4_stress  BackEnd/k6/stress-test.js
 *   k6 run --summary-export="testes_stress/f5_pico.json"    -e BASE_URL=https://contapassos-production.up.railway.app -e SCENARIO=f5_pico    BackEnd/k6/stress-test.js
 *   k6 run --summary-export="testes_stress/f6_abertura.json" -e BASE_URL=https://contapassos-production.up.railway.app -e SCENARIO=f6_abertura BackEnd/k6/stress-test.js
 *
 * ─── Plano de fases ───────────────────────────────────────────────────────────
 *
 *   f1_smoke    →  10 VUs  /  3 min   — verifica fluxo, estabelece baseline
 *   f2_carga    →  50→150  / 12 min   — carga normal (inscrições abertas)
 *   f3_pressao  → 150→500  / 20 min   — encontra onde o DB começa a enfileirar
 *   f4_stress   → 500→1000 / 20 min   — ponto de degradação
 *   f5_pico     → 1000→3k  / 25 min   — pico de lançamento (closed model)
 *   f6_abertura → 50 arr/s /  5 min   — open model: abertura real de evento (arrival-rate)
 *
 *   NÃO avance para a próxima fase se: erro > 5% OU p95 > 3000ms
 *
 * ─── Aliases dos cenários anteriores (mantidos) ───────────────────────────────
 *
 *   leve   → equivale a f1_smoke
 *   medio  → equivale a f2_carga
 *   pesado → equivale a f3_pressao
 *   spike  → pico rápido para 500 VUs
 */

import http from 'k6/http';
import { sleep, check, group } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:4000';
const SCENARIO = __ENV.SCENARIO || 'f1_smoke';

// ─── Métricas customizadas ────────────────────────────────────────────────────
const errorRate      = new Rate('cp_errors');
const eventosTime    = new Trend('cp_eventos_duration');
const detalheTime    = new Trend('cp_detalhe_duration');
const duplicataTime  = new Trend('cp_duplicata_duration');
const erros4xx       = new Counter('cp_erros_4xx');
const erros5xx       = new Counter('cp_erros_5xx');

// ─── Cenários ─────────────────────────────────────────────────────────────────
const scenarios = {

  // FASE 1 — Smoke: verifica que o fluxo funciona e mede baseline saudável
  f1_smoke: {
    executor: 'constant-vus',
    vus: 10,
    duration: '3m',
    gracefulStop: '15s',
  },

  // FASE 2 — Carga normal: simula um dia com inscrições abertas
  f2_carga: {
    executor: 'ramping-vus',
    startVUs: 0,
    stages: [
      { duration: '2m',  target: 50  },   // aquecimento
      { duration: '5m',  target: 50  },   // carga estável
      { duration: '2m',  target: 150 },   // pressão suave
      { duration: '2m',  target: 150 },   // sustenta
      { duration: '1m',  target: 0   },   // ramp down
    ],
    gracefulRampDown: '20s',
  },

  // FASE 3 — Pressão: encontra onde o banco começa a enfileirar queries
  f3_pressao: {
    executor: 'ramping-vus',
    startVUs: 0,
    stages: [
      { duration: '2m',  target: 150 },   // ponto de partida (igual ao pico da F2)
      { duration: '4m',  target: 150 },   // valida estabilidade
      { duration: '2m',  target: 300 },   // sobe
      { duration: '4m',  target: 300 },   // sustenta
      { duration: '2m',  target: 500 },   // sobe mais
      { duration: '4m',  target: 500 },   // sustenta — observe o p95
      { duration: '2m',  target: 0   },
    ],
    gracefulRampDown: '30s',
  },

  // FASE 4 — Stress: ponto de degradação real
  f4_stress: {
    executor: 'ramping-vus',
    startVUs: 0,
    stages: [
      { duration: '2m',  target: 500  },  // aquece no pico da F3
      { duration: '3m',  target: 500  },  // estabiliza
      { duration: '3m',  target: 750  },  // sobe
      { duration: '4m',  target: 750  },  // sustenta — aqui vai aparecer pressão
      { duration: '3m',  target: 1000 },  // pico
      { duration: '3m',  target: 1000 },  // sustenta — p95 vai mostrar o limite
      { duration: '2m',  target: 0    },
    ],
    gracefulRampDown: '30s',
  },

  // FASE 6 — Abertura de evento (open model): arrival-rate real
  // Simula 3.000 novos usuários chegando por minuto (50/s), independente do tempo de resposta.
  // Se o servidor ficar lento, k6 spawna mais VUs para manter a taxa — revelando esgotamento real
  // de pool de conexões, queue buildup e limites de concorrência que o closed model (ramping-vus) esconde.
  f6_abertura: {
    executor: 'constant-arrival-rate',
    rate: 50,               // 50 novas iterações por segundo = 3.000 usuários/min chegando
    timeUnit: '1s',
    duration: '5m',
    preAllocatedVUs: 600,   // pool inicial — cobre ~50/s × tempo médio por iteração
    maxVUs: 3000,           // teto: se o servidor ficar lento, k6 escala até aqui
  },

  // FASE 5 — Pico 3k: teste de lançamento de evento popular
  f5_pico: {
    executor: 'ramping-vus',
    startVUs: 0,
    stages: [
      { duration: '3m',  target: 500  },  // aquece
      { duration: '3m',  target: 1000 },  // sobe para o pico da F4
      { duration: '3m',  target: 2000 },  // dobra
      { duration: '5m',  target: 3000 },  // pico máximo
      { duration: '5m',  target: 3000 },  // sustenta — o sistema aguenta?
      { duration: '3m',  target: 1000 },  // começa a descer
      { duration: '3m',  target: 0    },  // ramp down completo
    ],
    gracefulRampDown: '60s',
  },

  // ─── Aliases (compatibilidade com os cenários anteriores) ──────────────────
  leve: {
    executor: 'ramping-vus',
    startVUs: 0,
    stages: [
      { duration: '30s', target: 10 },
      { duration: '1m',  target: 10 },
      { duration: '30s', target: 0  },
    ],
    gracefulRampDown: '10s',
  },
  medio: {
    executor: 'ramping-vus',
    startVUs: 0,
    stages: [
      { duration: '30s', target: 50  },
      { duration: '2m',  target: 50  },
      { duration: '30s', target: 100 },
      { duration: '1m',  target: 100 },
      { duration: '30s', target: 0   },
    ],
    gracefulRampDown: '15s',
  },
  pesado: {
    executor: 'ramping-vus',
    startVUs: 0,
    stages: [
      { duration: '1m', target: 100 },
      { duration: '2m', target: 300 },
      { duration: '1m', target: 500 },
      { duration: '2m', target: 500 },
      { duration: '1m', target: 0   },
    ],
    gracefulRampDown: '30s',
  },
  spike: {
    executor: 'ramping-vus',
    startVUs: 0,
    stages: [
      { duration: '10s', target: 10  },
      { duration: '10s', target: 500 },
      { duration: '1m',  target: 500 },
      { duration: '10s', target: 10  },
      { duration: '30s', target: 0   },
    ],
    gracefulRampDown: '10s',
  },
};

export const options = {
  scenarios: { test: scenarios[SCENARIO] || scenarios.f1_smoke },
  thresholds: {
    // Metas de saúde — um threshold que falhar aparece como FAIL no painel
    http_req_duration:    ['p(95)<3000', 'p(99)<6000'],
    http_req_failed:      ['rate<0.05'],
    cp_errors:            ['rate<0.05'],
    cp_eventos_duration:  ['p(95)<2000'],
    cp_detalhe_duration:  ['p(95)<2000'],
    cp_duplicata_duration: ['p(95)<1500'],
  },
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function recordStatus(res) {
  if (res.status >= 500)      { erros5xx.add(1); errorRate.add(1); }
  else if (res.status >= 400) { erros4xx.add(1); errorRate.add(1); }
  else                        { errorRate.add(0); }
}

// Espera aleatória entre min e max segundos (simula comportamento humano)
function thinkTime(min, max) {
  sleep(min + Math.random() * (max - min));
}

// Headers removidos — check-duplicata agora é GET (sem body)

// ─── Fluxo principal: visita evento → abre formulário ─────────────────────────
export default function () {

  thinkTime(0.5, 1); // usuário "chega" na página

  // ── 2. Lista de eventos (homepage) ────────────────────────────────────────
  let slugs = [];
  let eventIds = [];

  group('eventos_list', function () {
    const r = http.get(`${BASE_URL}/api/eventos`, { tags: { name: 'eventos_list' } });
    eventosTime.add(r.timings.duration);

    const ok = check(r, {
      'eventos 200':       (res) => res.status === 200,
      'retornou eventos':  (res) => {
        try { return Array.isArray(JSON.parse(res.body).eventos); } catch { return false; }
      },
    });
    recordStatus(r);

    if (ok && r.status === 200) {
      try {
        const body = JSON.parse(r.body);
        const abertos = (body.eventos || []).filter(e => e.status === 'INSCRICOES_ABERTAS');
        const lista = abertos.length > 0 ? abertos : (body.eventos || []);
        slugs = lista.map(e => e.slug).filter(Boolean);
        eventIds = lista.map(e => e.id).filter(Boolean);
      } catch {}
    }
  });

  if (slugs.length === 0) {
    sleep(2);
    return; // sem eventos disponíveis — encerra a iteração
  }

  // Usuário lê a lista por alguns segundos antes de clicar
  thinkTime(2, 5);

  // ── 3. Detalhe do evento (página do evento) ────────────────────────────────
  // Escolhe um evento aleatório da lista (distribui carga entre todos os eventos)
  const idx  = Math.floor(Math.random() * slugs.length);
  const slug = slugs[idx];
  const eventoId = eventIds[idx];

  group('evento_detalhe', function () {
    const r = http.get(`${BASE_URL}/api/eventos/${slug}`, { tags: { name: 'evento_detalhe' } });
    detalheTime.add(r.timings.duration);

    check(r, {
      'detalhe 200':       (res) => res.status === 200,
      'tem categorias':    (res) => {
        try {
          const b = JSON.parse(res.body);
          // Resposta é { evento: { categorias: [...] } }
          return Array.isArray(b.evento?.categorias) && b.evento.categorias.length > 0;
        } catch { return false; }
      },
    });
    recordStatus(r);
  });

  // Usuário lê a página do evento, vê as categorias e clica em "Inscrever-se"
  // Esse é o tempo mais longo — usuário real leva 5-15s aqui
  thinkTime(5, 12);

  // ── 4. Check duplicata (usuário começa a preencher o formulário) ───────────
  // Endpoint é GET com query params: eventoId + email
  // Usa emails fictícios que nunca existirão na base — sem criação de dados reais
  // Rate limit intencional: 30 req/15min por IP (anti-enumeração de emails)
  group('check_duplicata', function () {
    const email = `k6test${Math.floor(Math.random() * 999999)}@k6.invalid`;

    const r = http.get(
      `${BASE_URL}/api/inscricoes/check-duplicata?eventoId=${eventoId}&email=${encodeURIComponent(email)}`,
      {
        tags: { name: 'check_duplicata' },
        // Informa ao k6 que 429 é resposta esperada — não conta como http_req_failed
        responseCallback: http.expectedStatuses({ min: 200, max: 299 }, 429),
      }
    );
    duplicataTime.add(r.timings.duration);

    check(r, {
      // 200 = servidor respondeu com { duplicata: bool }
      // 429 = rate limit ativo — servidor saudável, proteção funcionando
      'check_duplicata ok': (res) => {
        if (res.status === 429) return true;
        if (res.status !== 200) return false;
        try { return typeof JSON.parse(res.body).duplicata === 'boolean'; } catch { return false; }
      },
    });
    // 429 é esperado neste endpoint — não registrar como erro de negócio
    if (r.status >= 500)                          { erros5xx.add(1); errorRate.add(1); }
    else if (r.status >= 400 && r.status !== 429) { erros4xx.add(1); errorRate.add(1); }
    else                                          { errorRate.add(0); }
  });

  // Usuário vê o resultado do check e continua preenchendo (ou desiste)
  thinkTime(2, 4);
}
