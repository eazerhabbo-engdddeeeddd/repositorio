/**
 * circuit-breaker.service.ts
 *
 * Implementação simples de Circuit Breaker em memória.
 *
 * Estados:
 *   CLOSED   — operação normal, erros são contados
 *   OPEN     — circuito aberto, falhas imediatas sem chamar a função
 *   HALF_OPEN — após resetTimeout, testa uma chamada para checar se o serviço voltou
 *
 * Uso:
 *   const cb = new CircuitBreaker({ threshold: 5, resetTimeout: 30_000 });
 *   const resultado = await cb.execute(() => paymentService.consultarPagamento(id));
 */

export class CircuitOpenError extends Error {
  constructor() {
    super('Circuit breaker ABERTO — serviço externo indisponível');
    this.name = 'CircuitOpenError';
  }
}

type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

interface CircuitBreakerOptions {
  /** Número de falhas consecutivas para abrir o circuito. Default: 5 */
  threshold?: number;
  /** Ms para esperar antes de tentar HALF_OPEN. Default: 30_000 */
  resetTimeout?: number;
  /** Nome para logs */
  name?: string;
}

export class CircuitBreaker {
  private state: CircuitState = 'CLOSED';
  private failureCount = 0;
  private lastOpenedAt = 0;
  private readonly threshold: number;
  private readonly resetTimeout: number;
  private readonly name: string;

  constructor(options: CircuitBreakerOptions = {}) {
    this.threshold = options.threshold ?? 5;
    this.resetTimeout = options.resetTimeout ?? 30_000;
    this.name = options.name ?? 'CircuitBreaker';
  }

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === 'OPEN') {
      const elapsed = Date.now() - this.lastOpenedAt;
      if (elapsed >= this.resetTimeout) {
        this.state = 'HALF_OPEN';
        console.log(`[${this.name}] HALF_OPEN — tentando chamada de teste`);
      } else {
        throw new CircuitOpenError();
      }
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (err) {
      if (err instanceof CircuitOpenError) throw err;
      this.onFailure();
      throw err;
    }
  }

  private onSuccess(): void {
    if (this.state !== 'CLOSED') {
      console.log(`[${this.name}] FECHADO — serviço voltou ao normal`);
    }
    this.failureCount = 0;
    this.state = 'CLOSED';
  }

  private onFailure(): void {
    this.failureCount++;
    if (this.failureCount >= this.threshold || this.state === 'HALF_OPEN') {
      this.state = 'OPEN';
      this.lastOpenedAt = Date.now();
      console.warn(`[${this.name}] ABERTO após ${this.failureCount} falha(s) — bloqueando por ${this.resetTimeout / 1000}s`);
    } else {
      console.warn(`[${this.name}] Falha ${this.failureCount}/${this.threshold}`);
    }
  }

  getState(): CircuitState {
    return this.state;
  }

  getStats() {
    return {
      state: this.state,
      failureCount: this.failureCount,
      lastOpenedAt: this.lastOpenedAt ? new Date(this.lastOpenedAt).toISOString() : null,
    };
  }
}

// Instância singleton para chamadas ao Mercado Pago
export const mpCircuitBreaker = new CircuitBreaker({
  name: 'MercadoPago',
  threshold: 5,
  resetTimeout: 30_000,
});

// Instância singleton para chamadas ao Asaas
export const asaasCircuitBreaker = new CircuitBreaker({
  name: 'Asaas',
  threshold: 5,
  resetTimeout: 30_000,
});
