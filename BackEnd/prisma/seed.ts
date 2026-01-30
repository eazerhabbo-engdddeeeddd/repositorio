import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Iniciando seed...');

  // Criar admin padrao (senha: admin123)
  const senhaHash = await bcrypt.hash('admin123', 10);

  const admin = await prisma.usuario.upsert({
    where: { email: 'admin@contapassos.com.br' },
    update: {},
    create: {
      email: 'admin@contapassos.com.br',
      senha: senhaHash,
      nome: 'Administrador',
      cpf: '00000000000',
      telefone: '61999999999',
      tipo: 'ADMIN',
      status: 'ATIVO',
    },
  });

  console.log('✅ Admin criado:', admin.email);

  // Criar configuracao inicial
  const config = await prisma.configuracao.upsert({
    where: { id: 'config_principal' },
    update: {},
    create: {
      id: 'config_principal',
      emailContato: 'contato@contapassos.com.br',
      telefoneContato: '(61) 99999-9999',
      whatsapp: '(61) 99999-9999',
      emailRemetente: 'noreply@contapassos.com.br',
      emailSuporte: 'suporte@contapassos.com.br',
      instagram: '@contapassos',
    },
  });

  console.log('✅ Configuracoes criadas');

  // Criar evento de exemplo
  const evento = await prisma.evento.upsert({
    where: { slug: 'corrida-teste-2026' },
    update: {},
    create: {
      criadoPorId: admin.id,
      titulo: 'Corrida Teste 2026',
      slug: 'corrida-teste-2026',
      descricao: 'Evento de teste para validar a plataforma.',
      regulamento: '1. Todos os atletas devem estar com inscricao confirmada.\n2. Retirar kit no local indicado.',
      dataEvento: new Date('2026-06-15T06:00:00'),
      horarioLargada: '06:00',
      localNome: 'Parque da Cidade',
      endereco: 'Eixo Monumental',
      cidade: 'Brasilia',
      estado: 'DF',
      status: 'INSCRICOES_ABERTAS',
      destaque: true,
      possuiKit: true,
      descricaoKit: 'Camiseta, numero de peito e chip de cronometragem',
      tamanhosDisponiveis: ['PP', 'P', 'M', 'G', 'GG', 'XG'],
    },
  });

  console.log('✅ Evento criado:', evento.titulo);

  // Criar categorias
  const categorias = await Promise.all([
    prisma.categoria.create({
      data: {
        eventoId: evento.id,
        nome: '5km Masculino',
        distancia: '5km',
        genero: 'MASCULINO',
        vagasTotal: 200,
        ordem: 1,
      },
    }),
    prisma.categoria.create({
      data: {
        eventoId: evento.id,
        nome: '5km Feminino',
        distancia: '5km',
        genero: 'FEMININO',
        vagasTotal: 200,
        ordem: 2,
      },
    }),
    prisma.categoria.create({
      data: {
        eventoId: evento.id,
        nome: '10km Geral',
        distancia: '10km',
        genero: 'UNISSEX',
        vagasTotal: 300,
        ordem: 3,
      },
    }),
  ]);

  console.log('✅ Categorias criadas:', categorias.length);

  // Criar lotes
  const lotes = await Promise.all([
    prisma.lote.create({
      data: {
        eventoId: evento.id,
        nome: '1º Lote',
        valor: 8000, // R$ 80,00
        valorPcd: 4000, // R$ 40,00
        dataInicio: new Date('2026-01-01'),
        dataFim: new Date('2026-03-31'),
        quantidadeTotal: 300,
        status: 'ATIVO',
        ordem: 1,
      },
    }),
    prisma.lote.create({
      data: {
        eventoId: evento.id,
        nome: '2º Lote',
        valor: 10000, // R$ 100,00
        valorPcd: 5000, // R$ 50,00
        dataInicio: new Date('2026-04-01'),
        dataFim: new Date('2026-05-31'),
        quantidadeTotal: 300,
        status: 'INATIVO',
        ordem: 2,
      },
    }),
  ]);

  console.log('✅ Lotes criados:', lotes.length);

  console.log('\n🎉 Seed concluido com sucesso!');
}

main()
  .catch((e) => {
    console.error('❌ Erro no seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
