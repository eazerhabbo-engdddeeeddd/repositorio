import { PrismaClient } from '@prisma/client';

type PrismaTx = Parameters<Parameters<PrismaClient['$transaction']>[0]>[0];

export async function decrementarEstoqueItemEvento(
  itemKitId: string,
  tamanho: string | null,
  tx: PrismaTx
): Promise<void> {
  const itemKit = await tx.itemKit.findUnique({
    where: { id: itemKitId },
    select: { itemEventoId: true, temTamanhos: true },
  });

  if (!itemKit?.itemEventoId) return;

  if (tamanho && itemKit.temTamanhos) {
    await tx.tamanhoItemEvento.updateMany({
      where: {
        itemEventoId: itemKit.itemEventoId,
        nome: tamanho,
      },
      data: { quantidadeUsada: { increment: 1 } },
    });
  } else {
    await tx.itemEvento.update({
      where: { id: itemKit.itemEventoId },
      data: { quantidadeUsada: { increment: 1 } },
    });
  }
}
