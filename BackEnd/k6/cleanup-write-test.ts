/**
 * Cleanup script — remove todos os dados criados pelo seed de stress test
 *
 * Como usar (da raiz do projeto):
 *   cd BackEnd && npx tsx k6/cleanup-write-test.ts
 */

import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { existsSync, unlinkSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const prisma = new PrismaClient();
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const EVENTO_SLUG = 'k6-write-stress-test';
const USER_EMAIL_DOMAIN = '@k6test.com.br';
const BATCH_SIZE = 500;

async function main() {
  console.log('🧹 Iniciando cleanup dos dados de stress test...\n');

  // ── Evento + cascata ──────────────────────────────────────────────────────

  const evento = await prisma.evento.findUnique({
    where: { slug: EVENTO_SLUG },
    select: { id: true },
  });

  if (evento) {
    // Inscrições e pagamentos
    const inscricoes = await prisma.inscricao.findMany({
      where: { eventoId: evento.id },
      select: { id: true },
    });

    if (inscricoes.length > 0) {
      const ids = inscricoes.map(i => i.id);

      // Pagamentos
      const { count: pagCount } = await prisma.pagamento.deleteMany({
        where: { inscricaoId: { in: ids } },
      });
      console.log(`  ✓ ${pagCount} pagamentos removidos`);

      // EmailJobs relacionados (dedupeKey contém o id do pagamento — cleanup opcional)
      // Não deletamos EmailJobs para não interferir com outros eventos

      // Inscrições
      const { count: inscCount } = await prisma.inscricao.deleteMany({
        where: { eventoId: evento.id },
      });
      console.log(`  ✓ ${inscCount} inscrições removidas`);
    } else {
      console.log(`  ✓ Nenhuma inscrição encontrada`);
    }

    // Categorias
    const { count: catCount } = await prisma.categoria.deleteMany({
      where: { eventoId: evento.id },
    });
    console.log(`  ✓ ${catCount} categorias removidas`);

    // Evento
    await prisma.evento.delete({ where: { id: evento.id } });
    console.log(`  ✓ Evento removido`);
  } else {
    console.log('  ℹ Evento de teste não encontrado (já foi removido?)');
  }

  // ── Usuários de teste ─────────────────────────────────────────────────────

  let deletedUsers = 0;
  while (true) {
    const batch = await prisma.usuario.findMany({
      where: { email: { contains: USER_EMAIL_DOMAIN } },
      select: { id: true },
      take: BATCH_SIZE,
    });
    if (batch.length === 0) break;
    await prisma.usuario.deleteMany({ where: { id: { in: batch.map(u => u.id) } } });
    deletedUsers += batch.length;
  }
  console.log(`  ✓ ${deletedUsers} usuários de teste removidos`);

  // ── test-data.json ────────────────────────────────────────────────────────

  const testDataPath = join(__dirname, 'test-data.json');
  if (existsSync(testDataPath)) {
    unlinkSync(testDataPath);
    console.log(`  ✓ test-data.json removido`);
  } else {
    console.log(`  ℹ test-data.json não encontrado`);
  }

  console.log('\n✅ Cleanup concluído!');
  console.log('⚠️  Lembre-se de remover DISABLE_WORKERS=true do Railway e fazer deploy.');
}

main()
  .catch(e => { console.error('❌ Erro:', e); process.exit(1); })
  .finally(() => prisma.$disconnect());
