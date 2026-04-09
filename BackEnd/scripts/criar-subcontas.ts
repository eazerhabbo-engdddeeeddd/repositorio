/**
 * Script one-off para criar subcontas Asaas para eventos existentes.
 * Rodar: npx tsx scripts/criar-subcontas.ts
 */

import 'dotenv/config';
import { subcontaService } from '../src/services/asaas-subconta.service.js';

const EVENTOS = [
  { id: 'cmma0aboj0001ma2vw6tndoii', nome: 'Corrida da Páscoa' },
  { id: 'cmmth64qk007w99augdld53uy', nome: 'Corrida Cooperforte' },
];

async function main() {
  console.log('🚀 Criando subcontas Asaas para eventos existentes...\n');

  for (const evento of EVENTOS) {
    try {
      console.log(`⏳ [${evento.nome}] Criando subconta...`);
      const result = await subcontaService.criarSubconta(evento.id);

      if (result.isNew) {
        console.log(`✅ [${evento.nome}] Subconta CRIADA — walletId: ${result.walletId}\n`);
      } else {
        console.log(`ℹ️  [${evento.nome}] Subconta JÁ EXISTIA — walletId: ${result.walletId}\n`);
      }
    } catch (err: any) {
      console.error(`❌ [${evento.nome}] ERRO: ${err.message}\n`);
    }
  }

  console.log('✅ Concluído!');
  process.exit(0);
}

main();
