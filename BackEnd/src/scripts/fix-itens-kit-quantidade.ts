/**
 * fix-itens-kit-quantidade.ts
 *
 * Ajuste retroativo: recalcula quantidadeUsada de todos os ItemKit
 * não-opcionais com base nas inscrições CONFIRMADAS existentes.
 *
 * Execução:
 *   cd BackEnd
 *   npx tsx src/scripts/fix-itens-kit-quantidade.ts
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🔧 Iniciando ajuste retroativo de quantidadeUsada dos itens de kit...\n');

  // Busca todos os kits ativos que têm itens não-opcionais
  const kits = await prisma.kit.findMany({
    where: { ativo: true },
    select: {
      id: true,
      nome: true,
      itens: {
        where: { isOpcional: false },
        select: { id: true, nome: true, quantidadeUsada: true },
      },
    },
  });

  let totalItensAjustados = 0;

  for (const kit of kits) {
    if (kit.itens.length === 0) continue;

    // Conta inscrições CONFIRMADAS com este kit
    const confirmadas = await prisma.inscricao.count({
      where: { kitId: kit.id, status: 'CONFIRMADA' },
    });

    if (confirmadas === 0) {
      console.log(`  ⏭  Kit "${kit.nome}" — 0 inscrições confirmadas, nenhum ajuste necessário.`);
      continue;
    }

    console.log(`  📦 Kit "${kit.nome}" — ${confirmadas} inscrição(ões) confirmada(s)`);

    for (const item of kit.itens) {
      const anterior = item.quantidadeUsada;
      await prisma.itemKit.update({
        where: { id: item.id },
        data: { quantidadeUsada: confirmadas },
      });
      console.log(`     ✅ Item "${item.nome}": ${anterior} → ${confirmadas}`);
      totalItensAjustados++;
    }
  }

  console.log(`\n✔  Ajuste concluído. ${totalItensAjustados} item(ns) atualizado(s).`);
}

main()
  .catch((e) => {
    console.error('❌ Erro:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
