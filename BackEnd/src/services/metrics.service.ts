// Ring buffer de 60 slots de 1 minuto cada
export class MetricsCollector {
  private slots: Array<{ requests: number; errors: number; durationSum: number; durations: number[] }>;
  private currentSlot: number;
  private lastRotation: number;
  private readonly SLOT_SIZE_MS = 60_000;
  private readonly SLOTS = 60;

  constructor() {
    this.slots = Array.from({ length: this.SLOTS }, () => ({ requests: 0, errors: 0, durationSum: 0, durations: [] }));
    this.currentSlot = 0;
    this.lastRotation = Date.now();
  }

  private rotate() {
    const now = Date.now();
    const elapsed = now - this.lastRotation;
    const slotsToRotate = Math.min(Math.floor(elapsed / this.SLOT_SIZE_MS), this.SLOTS);
    for (let i = 0; i < slotsToRotate; i++) {
      this.currentSlot = (this.currentSlot + 1) % this.SLOTS;
      this.slots[this.currentSlot] = { requests: 0, errors: 0, durationSum: 0, durations: [] };
    }
    if (slotsToRotate > 0) this.lastRotation = now;
  }

  private readonly MAX_SAMPLES_PER_SLOT = 1000;

  record(durationMs: number, isError: boolean) {
    this.rotate();
    const slot = this.slots[this.currentSlot];
    slot.requests++;
    slot.durationSum += durationMs;
    if (isError) slot.errors++;

    // Reservoir sampling: limita memória mantendo acurácia estatística
    if (slot.durations.length < this.MAX_SAMPLES_PER_SLOT) {
      slot.durations.push(durationMs);
    } else {
      // Substituir aleatoriamente para manter distribuição representativa
      const idx = Math.floor(Math.random() * slot.requests);
      if (idx < this.MAX_SAMPLES_PER_SLOT) {
        slot.durations[idx] = durationMs;
      }
    }
  }

  getSummary(windowMinutes = 5) {
    this.rotate();
    const windowSlots = Math.min(windowMinutes, this.SLOTS);
    let totalRequests = 0, totalErrors = 0, totalDuration = 0;
    const allDurations: number[] = [];

    for (let i = 0; i < windowSlots; i++) {
      const idx = (this.currentSlot - i + this.SLOTS) % this.SLOTS;
      const slot = this.slots[idx];
      totalRequests += slot.requests;
      totalErrors += slot.errors;
      totalDuration += slot.durationSum;
      allDurations.push(...slot.durations);
    }

    allDurations.sort((a, b) => a - b);
    const p = (pct: number) => allDurations.length ? allDurations[Math.floor(allDurations.length * pct)] ?? 0 : 0;

    return {
      windowMinutes,
      totalRequests,
      totalErrors,
      errorRate: totalRequests > 0 ? (totalErrors / totalRequests) : 0,
      avgDurationMs: totalRequests > 0 ? Math.round(totalDuration / totalRequests) : 0,
      p50: p(0.5),
      p95: p(0.95),
      p99: p(0.99),
      reqPerMin: Math.round(totalRequests / windowMinutes),
    };
  }

  getHistory() {
    this.rotate();
    const history = [];
    for (let i = this.SLOTS - 1; i >= 0; i--) {
      const idx = (this.currentSlot - i + this.SLOTS) % this.SLOTS;
      history.push(this.slots[idx]);
    }
    return history;
  }
}

export const metricsCollector = new MetricsCollector();
