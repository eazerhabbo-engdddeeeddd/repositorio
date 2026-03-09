/**
 * migrar-inscricao-item-kit.ts
 *
 * Popula a tabela InscricaoItemKit para inscrições existentes
 * e recalcula quantidadeUsada de cada ItemKit.
 */
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const inscricoes = await prisma.inscricao.findMany({
    where: { kitId: { not: null } },
    select: {
      id: true,
      kitId: true,
      tamanhoKit: true,
      extrasJson: true,
      itensKit: { select: { itemKitId: true } },
    },
  });

  console.log(`Total inscrições com kit: ${inscricoes.length}`);
  const semItens = inscricoes.filter(i => i.itensKit.length === 0);
  console.log(`Sem itens registrados: ${semItens.length}`);

  let criados = 0;
  for (const insc of semItens) {
    const itensBase = await prisma.itemKit.findMany({
      where: { kitId: insc.kitId as string, isOpcional: false },
      select: { id: true, temTamanhos: true },
    });

    for (const item of itensBase) {
      await prisma.inscricaoItemKit.upsert({
        where: { inscricaoId_itemKitId: { inscricaoId: insc.id, itemKitId: item.id } },
        create: {
          inscricaoId: insc.id,
          itemKitId: item.id,
          tamanho: item.temTamanhos ? ((insc as any).tamanhoKit ?? null) : null,
        },
        update: {},
      });
      criados++;
    }

    if (insc.extrasJson) {
      const extras = insc.extrasJson as { itemId: string; tamanho?: string }[];
      for (const extra of extras) {
        const itemExiste = await prisma.itemKit.findUnique({ where: { id: extra.itemId }, select: { id: true } });
        if (!itemExiste) { console.warn(`  ⚠ Item ${extra.itemId} não existe mais — ignorado`); continue; }
        await prisma.inscricaoItemKit.upsert({
          where: { inscricaoId_itemKitId: { inscricaoId: insc.id, itemKitId: extra.itemId } },
          create: { inscricaoId: insc.id, itemKitId: extra.itemId, tamanho: extra.tamanho ?? null },
          update: {},
        });
        criados++;
      }
    }
  }

  console.log(`\nInscricaoItemKit criados: ${criados}`);

  // Recalcular quantidadeUsada por contagem real (só CONFIRMADAS)
  const contagens = await prisma.inscricaoItemKit.groupBy({
    by: ['itemKitId'],
    where: { inscricao: { status: 'CONFIRMADA' } },
    _count: { itemKitId: true },
  });

  // Zerar todos os itens primeiro
  await prisma.itemKit.updateMany({ data: { quantidadeUsada: 0 } });

  for (const c of contagens) {
    await prisma.itemKit.update({
      where: { id: c.itemKitId },
      data: { quantidadeUsada: c._count.itemKitId },
    });
  }

  console.log(`\nquantidadeUsada recalculada para ${contagens.length} item(ns):`);
  for (const c of contagens) {
    const item = await prisma.itemKit.findUnique({ where: { id: c.itemKitId }, select: { nome: true } });
    console.log(`  ✅ ${item?.nome}: ${c._count.itemKitId}`);
  }
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
