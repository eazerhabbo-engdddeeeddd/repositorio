/**
 * Cria inscrição de teste com itens obrigatórios + Copo (sem Cesta)
 */
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

const KIT_ID = 'cmma143w6000pma2vugtps6mz';
// IDs dos itens do kit
const ITEM_CAMISA = 'cmmiazmgq007w52yev32ag8h9';
const ITEM_COPO   = 'cmmiazmgr008152yeet7z9blc';
// Cesta: cmmiazmgr008252yeaz2vy760 — NÃO incluída

async function main() {
  // Pegar categoria e evento existentes
  const cat = await prisma.categoria.findFirst({
    select: { id: true, nome: true, distancia: true, eventoId: true },
  });
  if (!cat) throw new Error('Nenhuma categoria encontrada');
  console.log(`Categoria: ${cat.nome} (${cat.distancia})`);

  const kit = await prisma.kit.findUnique({ where: { id: KIT_ID }, select: { valor: true } });
  const valorKit = kit?.valor ?? 0;

  // Usar usuário de teste existente ou criar um
  let usuario = await prisma.usuario.findFirst({
    where: { email: 'teste2@contapassos.com' },
    select: { id: true },
  });
  if (!usuario) {
    usuario = await prisma.usuario.create({
      data: {
        nome: 'Atleta Teste 2',
        email: 'teste2@contapassos.com',
        cpf: '22233344455',
        tipo: 'ATLETA',
        status: 'ATIVO',
      },
      select: { id: true },
    });
  }

  // Criar inscrição CONFIRMADA
  const inscricao = await prisma.inscricao.create({
    data: {
      usuarioId: usuario.id,
      eventoId: cat.eventoId,
      categoriaId: cat.id,
      nomeAtleta: 'Atleta Teste 2',
      cpf: '22233344455',
      email: 'teste2@contapassos.com',
      telefone: '11988887777',
      dataNascimento: new Date('1995-06-15'),
      sexo: 'F',
      cidade: 'São Paulo',
      estado: 'SP',
      kitId: KIT_ID,
      valorInscricao: valorKit,
      valorFinal: valorKit,
      status: 'CONFIRMADA',
      confirmadaEm: new Date(),
    },
  });
  console.log(`Inscrição criada: ${inscricao.id}`);

  // Registrar apenas Camisa (obrigatório) + Copo — SEM Cesta
  await prisma.inscricaoItemKit.createMany({
    data: [
      { inscricaoId: inscricao.id, itemKitId: ITEM_CAMISA },
      { inscricaoId: inscricao.id, itemKitId: ITEM_COPO },
    ],
    skipDuplicates: true,
  });
  console.log('Itens registrados: Camisa + Copo (sem Cesta)');

  // Incrementar contadores dos itens incluídos
  await prisma.itemKit.updateMany({
    where: { id: { in: [ITEM_CAMISA, ITEM_COPO] } },
    data: { quantidadeUsada: { increment: 1 } },
  });

  // Gerar número de peito
  const maxNumero = await prisma.inscricao.aggregate({
    where: { eventoId: cat.eventoId, numero: { not: null } },
    _max: { numero: true },
  });
  const novoNumero = (maxNumero._max.numero ?? 0) + 1;
  await prisma.inscricao.update({
    where: { id: inscricao.id },
    data: { numero: novoNumero },
  });
  console.log(`Número de peito: #${novoNumero}`);

  // Verificar estado final
  const itens = await prisma.inscricaoItemKit.findMany({
    where: { inscricaoId: inscricao.id },
    include: { itemKit: { select: { nome: true, isOpcional: true } } },
  });
  console.log('\nItens desta inscrição:');
  itens.forEach(i => console.log(`  - ${i.itemKit.nome} (${i.itemKit.isOpcional ? 'opcional' : 'obrigatório'})`));

  // Contagens atuais
  const contagens = await prisma.itemKit.findMany({
    where: { kitId: KIT_ID },
    select: { nome: true, quantidadeUsada: true },
  });
  console.log('\nContagens por item:');
  contagens.forEach(c => console.log(`  ${c.nome}: ${c.quantidadeUsada}`));
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
