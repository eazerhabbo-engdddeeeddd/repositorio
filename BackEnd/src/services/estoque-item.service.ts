import { Prisma } from '@prisma/client';

export async function decrementarEstoqueItemEvento(
  itemKitId: string,
  tamanho: string | null,
  tx: Prisma.TransactionClient
): Promise<void> {
  const itemKit = await tx.itemKit.findUnique({
    where: { id: itemKitId },
    select: { itemEventoId: true, temTamanhos: true },
  });

  if (!itemKit) {
    console.error(`[decrementarEstoqueItemEvento] itemKit não encontrado: ${itemKitId}`);
    return;
  }
  if (!itemKit.itemEventoId) return;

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
