import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

async function main() {
  const p = new PrismaClient();
  const e = await p.evento.findUnique({ where: { slug: 'corrida-da-pascoa' }, select: { id: true, titulo: true } });
  console.log(JSON.stringify(e));
  await p.$disconnect();
}

main();
