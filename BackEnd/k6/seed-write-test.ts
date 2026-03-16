/**
 * Seed script para testes de escrita com k6
 *
 * Cria:
 *   - 1 evento de teste com status INSCRICOES_ABERTAS
 *   - 3 categorias sem limite de vagas
 *   - 5.000 usuários de teste com tokens JWT pré-assinados (24h)
 *
 * Salva os dados em: BackEnd/k6/test-data.json
 *
 * Como usar (da raiz do projeto):
 *   cd BackEnd && npx tsx k6/seed-write-test.ts
 */

import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import jwt from 'jsonwebtoken';
import { writeFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const prisma = new PrismaClient();
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const N_USERS = 5_000;
const ADMIN_EMAIL = 'admin@contapassos.com.br';
const EVENTO_SLUG = 'k6-write-stress-test';
const USER_EMAIL_PREFIX = 'k6test';
const USER_EMAIL_DOMAIN = '@k6test.com.br';
const BATCH_SIZE = 200;

// ── CPF Generator (matematicamente válido) ───────────────────────────────────

function gerarCpf(index: number): string {
  // base: 9 dígitos partindo de 100000001
  const base = (100_000_001 + index).toString().padStart(9, '0');
  const d = base.split('').map(Number);

  // 1º dígito verificador
  let soma = 0;
  for (let i = 0; i < 9; i++) soma += d[i] * (10 - i);
  let resto = (soma * 10) % 11;
  const d1 = resto >= 10 ? 0 : resto;
  d.push(d1);

  // 2º dígito verificador
  soma = 0;
  for (let i = 0; i < 10; i++) soma += d[i] * (11 - i);
  resto = (soma * 10) % 11;
  const d2 = resto >= 10 ? 0 : resto;
  d.push(d2);

  return d.join('');
}

// ── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  const accessSecret = process.env.JWT_ACCESS_SECRET;
  if (!accessSecret) throw new Error('JWT_ACCESS_SECRET não encontrado no .env');

  console.log('🧹 Limpando dados de teste anteriores...');

  // Buscar evento existente para deletar dados relacionados
  const eventoExistente = await prisma.evento.findUnique({
    where: { slug: EVENTO_SLUG },
    select: { id: true },
  });

  if (eventoExistente) {
    // Limpar inscrições e pagamentos do evento de teste
    const inscricoes = await prisma.inscricao.findMany({
      where: { eventoId: eventoExistente.id },
      select: { id: true },
    });
    if (inscricoes.length > 0) {
      await prisma.pagamento.deleteMany({ where: { inscricaoId: { in: inscricoes.map(i => i.id) } } });
      await prisma.inscricao.deleteMany({ where: { eventoId: eventoExistente.id } });
    }
    await prisma.categoria.deleteMany({ where: { eventoId: eventoExistente.id } });
    await prisma.evento.delete({ where: { id: eventoExistente.id } });
    console.log(`  ✓ Evento anterior removido`);
  }

  // Limpar usuários de teste anteriores em batches
  let deletedUsers = 0;
  let skip = 0;
  while (true) {
    const batch = await prisma.usuario.findMany({
      where: { email: { contains: USER_EMAIL_DOMAIN } },
      select: { id: true },
      take: BATCH_SIZE,
      skip,
    });
    if (batch.length === 0) break;
    await prisma.usuario.deleteMany({ where: { id: { in: batch.map(u => u.id) } } });
    deletedUsers += batch.length;
    skip += BATCH_SIZE;
  }
  if (deletedUsers > 0) console.log(`  ✓ ${deletedUsers} usuários anteriores removidos`);

  // ── Admin user ────────────────────────────────────────────────────────────

  const admin = await prisma.usuario.findUnique({
    where: { email: ADMIN_EMAIL },
    select: { id: true },
  });
  if (!admin) throw new Error(`Admin ${ADMIN_EMAIL} não encontrado. Execute "npx prisma db seed" primeiro.`);

  // ── Evento de teste ───────────────────────────────────────────────────────

  console.log('📅 Criando evento de teste...');
  const evento = await prisma.evento.create({
    data: {
      criadoPorId: admin.id,
      titulo: '[K6] Evento de Stress Test — Escrita',
      slug: EVENTO_SLUG,
      descricao: 'Evento criado automaticamente pelo seed de stress test k6. NÃO USAR EM PRODUÇÃO.',
      regulamento: 'Evento de teste automatizado.',
      dataEvento: new Date('2026-12-31T09:00:00Z'),
      localNome: 'Local de Teste k6',
      endereco: 'Rua Automatizada, 1000',
      cidade: 'São Paulo',
      estado: 'SP',
      status: 'INSCRICOES_ABERTAS',
      idadeMinima: 18,
    },
  });
  console.log(`  ✓ Evento: ${evento.id}`);

  // ── Categorias (vagasTotal = null → ilimitado) ────────────────────────────

  console.log('🏃 Criando categorias...');
  const categoriasData = [
    { nome: '[K6] 5KM', distancia: '5km', valor: 5000 },
    { nome: '[K6] 10KM', distancia: '10km', valor: 8000 },
    { nome: '[K6] 15KM', distancia: '15km', valor: 10000 },
  ];

  const categorias = await Promise.all(
    categoriasData.map(cat =>
      prisma.categoria.create({
        data: {
          eventoId: evento.id,
          nome: cat.nome,
          distancia: cat.distancia,
          valor: cat.valor,
          vagasTotal: null, // ilimitado
          ativo: true,
        },
      })
    )
  );
  console.log(`  ✓ ${categorias.length} categorias criadas`);

  // ── Usuários de teste em batches ──────────────────────────────────────────

  console.log(`👥 Criando ${N_USERS} usuários de teste...`);

  const allUsers: { id: string; email: string; nome: string; cpf: string; token: string }[] = [];
  let created = 0;

  for (let batchStart = 0; batchStart < N_USERS; batchStart += BATCH_SIZE) {
    const batchEnd = Math.min(batchStart + BATCH_SIZE, N_USERS);
    const batchData = [];

    for (let i = batchStart; i < batchEnd; i++) {
      const idx = i + 1; // 1-based
      const email = `${USER_EMAIL_PREFIX}${String(idx).padStart(5, '0')}${USER_EMAIL_DOMAIN}`;
      const cpf = gerarCpf(i);
      const nome = `K6 Atleta ${String(idx).padStart(5, '0')}`;
      batchData.push({ email, cpf, nome, idx });
    }

    // createMany em batch
    await prisma.usuario.createMany({
      data: batchData.map(u => ({
        email: u.email,
        nome: u.nome,
        cpf: u.cpf,
        telefone: '11999999999',
        dataNascimento: new Date('1990-06-15'),
        sexo: u.idx % 2 === 0 ? 'M' : 'F',
        cidade: 'São Paulo',
        estado: 'SP',
        emailVerificado: true,
        status: 'ATIVO',
        tipo: 'ATLETA',
      })),
      skipDuplicates: true,
    });

    // Buscar IDs dos usuários criados
    const usersInBatch = await prisma.usuario.findMany({
      where: { email: { in: batchData.map(u => u.email) } },
      select: { id: true, email: true, nome: true, cpf: true },
    });

    // Gerar tokens JWT (24h) para cada usuário
    for (const u of usersInBatch) {
      const token = jwt.sign(
        { sub: u.id, tipo: 'ATLETA' },
        accessSecret,
        { expiresIn: '24h' }
      );
      allUsers.push({ id: u.id, email: u.email, nome: u.nome, cpf: u.cpf, token });
    }

    created += usersInBatch.length;
    if (created % 1000 === 0 || created === N_USERS) {
      console.log(`  ✓ ${created}/${N_USERS} usuários processados`);
    }
  }

  // ── Salvar test-data.json ─────────────────────────────────────────────────

  const outputPath = join(__dirname, 'test-data.json');
  const testData = {
    _info: {
      geradoEm: new Date().toISOString(),
      totalUsuarios: allUsers.length,
      evento: { id: evento.id, slug: evento.slug, titulo: evento.titulo },
      categorias: categorias.map(c => ({ id: c.id, nome: c.nome, distancia: c.distancia })),
      fases: {
        fw1_smoke:   { offset: 0,    count: 10 },
        fw2_carga:   { offset: 10,   count: 100 },
        fw3_stress:  { offset: 110,  count: 500 },
        fw4_pico:    { offset: 610,  count: 1000 },
        fw5_abertura:{ offset: 1610, count: 3000 },
      },
    },
    eventoId: evento.id,
    categorias: categorias.map(c => ({ id: c.id, nome: c.nome, distancia: c.distancia })),
    users: allUsers,
  };

  writeFileSync(outputPath, JSON.stringify(testData, null, 2));
  console.log(`\n✅ Dados salvos em: ${outputPath}`);
  console.log(`   Evento ID  : ${evento.id}`);
  console.log(`   Categorias : ${categorias.map(c => c.nome).join(', ')}`);
  console.log(`   Usuários   : ${allUsers.length}`);
  console.log(`\n⚠️  IMPORTANTE antes de rodar os testes:`);
  console.log(`   1. Adicione DISABLE_WORKERS=true nas variáveis do Railway`);
  console.log(`   2. Faça um deploy para aplicar a variável`);
  console.log(`   3. Remova DISABLE_WORKERS=true após os testes`);
  console.log(`\n🏃 Rodar testes:`);
  console.log(`   k6 run -e BASE_URL=https://contapassos-production.up.railway.app -e SCENARIO=fw1_smoke --summary-export="testes_stress/fw1_smoke.json" BackEnd/k6/write-test.js`);
}

main()
  .catch(e => { console.error('❌ Erro:', e); process.exit(1); })
  .finally(() => prisma.$disconnect());
