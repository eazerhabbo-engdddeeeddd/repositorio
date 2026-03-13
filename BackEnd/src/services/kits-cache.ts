import { cacheService } from './cache.service.js';

const RELATORIO_PREFIX = 'kits:relatorio:';

/**
 * Invalida o cache do relatório de kits para um evento.
 * Extraído de kits.routes.ts para evitar acoplamento entre camadas.
 */
export function invalidarCacheRelatorio(eventoId: string) {
  cacheService.del(`${RELATORIO_PREFIX}${eventoId}`).catch(() => {});
}
