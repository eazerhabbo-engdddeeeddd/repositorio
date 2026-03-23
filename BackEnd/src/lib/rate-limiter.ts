/**
 * Token Bucket Rate Limiter — controla taxa de requisicoes a APIs externas.
 *
 * Funcionamento:
 *   - O bucket comeca cheio com `burstSize` tokens
 *   - Tokens sao repostos a taxa constante: `requestsPerMinute / 60.000` por ms
 *   - Cada chamada a `waitForToken()` consome 1 token
 *   - Se nao ha token, aguarda o tempo necessario para o proximo reabastecimento
 *
 * Garantia: em qualquer janela de 60s, no maximo `requestsPerMinute + burstSize` tokens sao consumidos.
 * Com burstSize pequeno (3-5), a taxa efetiva converge para requestsPerMinute.
 */
export class TokenBucketRateLimiter {
  private tokens: number;
  private lastRefillTime: number;
  private readonly refillRatePerMs: number;

  /**
   * Fila de promessas que serializa acessos concorrentes a `waitForToken()`.
   *
   * Problema resolvido: em Node.js, multiplos `await waitForToken()` de workers
   * diferentes podem dormir simultaneamente e acordar no mesmo tick. Sem
   * serializacao, todos consumiriam o mesmo token recem-reposto, violando
   * a garantia de taxa.
   *
   * Solucao: cada chamada encadeia na fila anterior. Apenas uma executa por vez.
   */
  private _queue: Promise<void> = Promise.resolve();

  constructor(
    private readonly burstSize: number,
    private readonly requestsPerMinute: number,
  ) {
    if (requestsPerMinute <= 0) throw new Error('requestsPerMinute must be positive');
    if (burstSize <= 0) throw new Error('burstSize must be positive');

    this.tokens = burstSize;
    this.lastRefillTime = Date.now();
    this.refillRatePerMs = requestsPerMinute / 60_000;
  }

  /**
   * Aguarda ate um token estar disponivel e o consome.
   * Serializado via promise chain — seguro para chamadas concorrentes.
   * Retorna o tempo (ms) que ficou aguardando (0 se imediato).
   */
  async waitForToken(): Promise<number> {
    return new Promise<number>((resolve) => {
      this._queue = this._queue.then(async () => {
        const waitMs = this.msUntilNextToken();
        if (waitMs > 0) {
          await new Promise((r) => setTimeout(r, waitMs));
        }
        this.refill();
        this.tokens -= 1;
        resolve(waitMs);
      });
    });
  }

  /**
   * Tenta consumir um token imediatamente.
   * Retorna true se consumiu, false se nao ha tokens disponiveis.
   */
  tryConsume(): boolean {
    this.refill();
    if (this.tokens >= 1) {
      this.tokens -= 1;
      return true;
    }
    return false;
  }

  /**
   * Retorna quantos ms faltam ate o proximo token estar disponivel.
   * Retorna 0 se ja ha token disponivel.
   */
  msUntilNextToken(): number {
    this.refill();
    if (this.tokens >= 1) return 0;
    return Math.ceil((1 - this.tokens) / this.refillRatePerMs);
  }

  /** Retorna quantos tokens estao disponiveis agora (para logging/debug). */
  get availableTokens(): number {
    this.refill();
    return Math.floor(this.tokens);
  }

  /** Retorna o rate limit configurado (para logging). */
  get configuredRate(): number {
    return this.requestsPerMinute;
  }

  private refill(): void {
    const now = Date.now();
    const elapsed = now - this.lastRefillTime;
    this.tokens = Math.min(this.burstSize, this.tokens + elapsed * this.refillRatePerMs);
    this.lastRefillTime = now;
  }
}
