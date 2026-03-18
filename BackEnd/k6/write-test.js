/**
 * k6 Write Stress Test — ContaPassos
 * Fluxo testado: Inscrição + Geração de PIX (fluxo completo de escrita)
 *
 * ─── Pré-requisitos ────────────────────────────────────────────────────────
 *
 *   1. Executar o seed:  cd BackEnd && npx tsx k6/seed-write-test.ts
 *   2. Definir DISABLE_WORKERS=true no Railway e fazer deploy
 *   3. Os workers ficam desligados durante os testes (sem expiração de reservas
 *      e sem notificações — os PIX ficam pendentes mas não expiram)
 *
 * ─── Como usar (da raiz do projeto) ────────────────────────────────────────
 *
 *   k6 run -e BASE_URL=https://contapassos-production.up.railway.app -e SCENARIO=fw1_smoke   --summary-export="testes_stress/fw1_smoke.json"   BackEnd/k6/write-test.js
 *   k6 run -e BASE_URL=https://contapassos-production.up.railway.app -e SCENARIO=fw2_carga   --summary-export="testes_stress/fw2_carga.json"   BackEnd/k6/write-test.js
 *   k6 run -e BASE_URL=https://contapassos-production.up.railway.app -e SCENARIO=fw3_stress  --summary-export="testes_stress/fw3_stress.json"  BackEnd/k6/write-test.js
 *   k6 run -e BASE_URL=https://contapassos-production.up.railway.app -e SCENARIO=fw4_pico    --summary-export="testes_stress/fw4_pico.json"    BackEnd/k6/write-test.js
 *   k6 run -e BASE_URL=https://contapassos-production.up.railway.app -e SCENARIO=fw5_abertura --summary-export="testes_stress/fw5_abertura.json" BackEnd/k6/write-test.js
 *
 * ─── Plano de fases ────────────────────────────────────────────────────────
 *
 *   fw1_smoke    →  10 VUs  / 1 iter cada  — valida o fluxo completo
 *   fw2_carga    → 100 VUs  / 100 iter     — carga de 100 inscrições simultâneas
 *   fw3_stress   → 500 VUs  / 500 iter     — pressão no pool de conexões Neon
 *   fw4_pico     → 1000 VUs / 1000 iter    — ponto de degradação real
 *   fw5_abertura →  50 arr/s / 60s         — modelo aberto: abertura de evento
 *
 *   NÃO avance para a próxima fase se: erro > 5% OU p95 > 5000ms
 *
 * ─── Usuários por fase (sem sobreposição) ──────────────────────────────────
 *
 *   fw1_smoke    → users[0..9]         (10 usuários)
 *   fw2_carga    → users[10..109]      (100 usuários)
 *   fw3_stress   → users[110..609]     (500 usuários)
 *   fw4_pico     → users[610..1609]    (1.000 usuários)
 *   fw5_abertura → users[1610..4609]   (3.000 usuários)
 */

import http from 'k6/http';
import { check } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';
import { SharedArray } from 'k6/data';
import exec from 'k6/execution';

// ─── Carregar dados do seed ───────────────────────────────────────────────────

const testData = JSON.parse(open('./test-data.json'));
const users = new SharedArray('users', () => testData.users);

const BASE_URL = (__ENV.BASE_URL || 'http://localhost:4000') + '/api';
const SCENARIO  = __ENV.SCENARIO || 'fw1_smoke';

// ─── Métricas customizadas ────────────────────────────────────────────────────

const errorRate        = new Rate('cp_write_errors');
const inscricaoDur     = new Trend('cp_inscricao_duration');
const pixDur           = new Trend('cp_pix_duration');
const totalFluxoDur    = new Trend('cp_fluxo_total_duration');
const inscricaoErrors  = new Counter('cp_inscricao_errors');
const pixErrors        = new Counter('cp_pix_errors');
const erros4xx         = new Counter('cp_write_erros_4xx');
const erros5xx         = new Counter('cp_write_erros_5xx');

// ─── Offset de usuário por fase (sem sobreposição) ────────────────────────────

const SCENARIO_OFFSETS = {
  fw1_smoke:    0,
  fw2_carga:    10,
  fw3_stress:   110,
  fw4_pico:     610,
  fw5_abertura: 1610,
};

// ─── Cenários ─────────────────────────────────────────────────────────────────

const scenarios = {

  // FASE 1 — Smoke: valida que o fluxo completo funciona
  fw1_smoke: {
    executor: 'per-vu-iterations',
    vus: 10,
    iterations: 1,
    maxDuration: '3m',
  },

  // FASE 2 — Carga: 100 inscrições simultâneas
  fw2_carga: {
    executor: 'shared-iterations',
    vus: 100,
    iterations: 100,
    maxDuration: '4m',
  },

  // FASE 3 — Stress: 500 inscrições (pool de conexões Neon começa a enfileirar)
  fw3_stress: {
    executor: 'shared-iterations',
    vus: 500,
    iterations: 500,
    maxDuration: '6m',
  },

  // FASE 4 — Pico: 1.000 inscrições (ponto de degradação)
  fw4_pico: {
    executor: 'shared-iterations',
    vus: 1000,
    iterations: 1000,
    maxDuration: '8m',
  },

  // FASE 5 — Abertura: modelo aberto, 50 arr/s por 60s = ~3.000 iterações
  fw5_abertura: {
    executor: 'constant-arrival-rate',
    rate: 50,
    timeUnit: '1s',
    duration: '60s',
    preAllocatedVUs: 600,
    maxVUs: 1200,
  },
};

// ─── Thresholds ───────────────────────────────────────────────────────────────

export const options = {
  scenarios: { [SCENARIO]: scenarios[SCENARIO] },
  thresholds: {
    cp_write_errors:      ['rate<0.05'],     // < 5% erros
    cp_inscricao_duration:['p(95)<7000'],    // p95 inscrição < 7s (inclui ~7 queries DB + auth)
    cp_pix_duration:      ['p(95)<8000'],    // p95 PIX < 8s (MP API + DB)
    cp_fluxo_total_duration: ['p(95)<12000'], // p95 fluxo total < 12s
  },
  summaryTrendStats: ['avg', 'min', 'med', 'max', 'p(90)', 'p(95)', 'p(99)'],
};

// ─── Função principal ─────────────────────────────────────────────────────────

export default function () {
  const scenarioName = exec.scenario.name;
  const offset = SCENARIO_OFFSETS[scenarioName] ?? 0;
  const iterIdx = exec.scenario.iterationInTest;
  const userIdx = offset + iterIdx;

  if (userIdx >= users.length) {
    console.error(`[AVISO] userIdx=${userIdx} fora do range (total=${users.length}). Verifique o seed.`);
    errorRate.add(1);
    return;
  }

  const user = users[userIdx];

  // Distribuir entre as 3 categorias para reduzir contenção no contador atômico
  const categorias = testData.categorias;
  const categoria = categorias[iterIdx % categorias.length];

  const headers = {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${user.token}`,
    // SEM Origin header → bypass CSRF (server-to-server é sempre permitido)
  };

  const fluxoInicio = Date.now();

  // ── PASSO 1: Criar inscrição ────────────────────────────────────────────────

  const inscricaoBody = JSON.stringify({
    eventoId:      testData.eventoId,
    categoriaId:   categoria.id,
    nomeAtleta:    user.nome,
    cpf:           user.cpf,
    email:         user.email,
    telefone:      '11999999999',
    dataNascimento: '1990-06-15',
    sexo:          userIdx % 2 === 0 ? 'M' : 'F',
    cidade:        'São Paulo',
    estado:        'SP',
  });

  const tInscricao = Date.now();
  const resInscricao = http.post(
    `${BASE_URL}/inscricoes`,
    inscricaoBody,
    { headers, timeout: '90s' }
  );
  inscricaoDur.add(Date.now() - tInscricao);

  // Contabilizar erros HTTP
  if (resInscricao.status >= 400 && resInscricao.status < 500) erros4xx.add(1);
  if (resInscricao.status >= 500) erros5xx.add(1);

  const inscricaoOk = check(resInscricao, {
    'inscricao: status 201': (r) => r.status === 201,
    'inscricao: tem inscricao.id': (r) => {
      try { return !!JSON.parse(r.body).inscricao?.id; } catch { return false; }
    },
  });

  errorRate.add(!inscricaoOk);

  if (!inscricaoOk) {
    inscricaoErrors.add(1);
    const preview = resInscricao.body ? resInscricao.body.substring(0, 300) : '(sem body)';
    console.log(`[ERRO inscricao] HTTP ${resInscricao.status} | user=${user.email} | body: ${preview}`);
    totalFluxoDur.add(Date.now() - fluxoInicio);
    return;
  }

  let inscricaoId;
  try {
    inscricaoId = JSON.parse(resInscricao.body).inscricao.id;
  } catch {
    inscricaoErrors.add(1);
    errorRate.add(1);
    return;
  }

  // ── PASSO 2: Gerar PIX ─────────────────────────────────────────────────────

  const pixBody = JSON.stringify({ inscricaoId });

  const tPix = Date.now();
  const resPix = http.post(
    `${BASE_URL}/pagamentos/pix`,
    pixBody,
    { headers, timeout: '45s' }
  );
  pixDur.add(Date.now() - tPix);

  if (resPix.status >= 400 && resPix.status < 500) erros4xx.add(1);
  if (resPix.status >= 500) erros5xx.add(1);

  const pixOk = check(resPix, {
    'pix: status 201': (r) => r.status === 201,
    'pix: tem pagamento.id': (r) => {
      try { return !!JSON.parse(r.body).pagamento?.id; } catch { return false; }
    },
    'pix: tem pixCopiaECola': (r) => {
      try { return !!JSON.parse(r.body).pagamento?.pixCopiaECola; } catch { return false; }
    },
  });

  errorRate.add(!pixOk);

  if (!pixOk) {
    pixErrors.add(1);
    const preview = resPix.body ? resPix.body.substring(0, 300) : '(sem body)';
    console.log(`[ERRO pix] HTTP ${resPix.status} | inscricaoId=${inscricaoId} | body: ${preview}`);
  }

  totalFluxoDur.add(Date.now() - fluxoInicio);
}
