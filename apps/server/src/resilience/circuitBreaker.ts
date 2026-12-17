import type { BreakerState } from "@status-light/shared";

export interface BreakerConfig {
  /** Открыть после N ошибок подряд. */
  consecutiveToOpen: number;
  /** Размер окна последних вызовов. */
  windowSize: number;
  /** Открыть при доле ошибок ≥ этой в окне. */
  failureRateToOpen: number;
  /** Минимум вызовов в окне, чтобы считать долю. */
  minCalls: number;
  /** Сколько держать open перед half-open. */
  openMs: number;
}

export const DEFAULT_BREAKER: BreakerConfig = {
  consecutiveToOpen: 5,
  windowSize: 20,
  failureRateToOpen: 0.5,
  minCalls: 10,
  openMs: 8000,
};

/**
 * Circuit breaker closed → open → half-open.
 * Без сети и таймеров: время передаётся через `now`, поэтому легко тестировать.
 */
export class CircuitBreaker {
  state: BreakerState = "closed";
  private results: boolean[] = [];
  private consecutiveFailures = 0;
  private openedAt = 0;
  private trialInFlight = false;

  constructor(
    private cfg: BreakerConfig = DEFAULT_BREAKER,
    private now: () => number = Date.now,
    private onChange: (state: BreakerState) => void = () => {},
  ) {}

  canRequest(): boolean {
    if (this.state === "open" && this.now() - this.openedAt >= this.cfg.openMs) {
      this.transition("half-open");
      this.trialInFlight = false;
    }
    if (this.state === "closed") return true;
    if (this.state === "half-open" && !this.trialInFlight) {
      this.trialInFlight = true; // пропускаем ровно 1 пробный запрос
      return true;
    }
    return false;
  }

  onSuccess(): void {
    if (this.state === "half-open") {
      this.reset();
      this.transition("closed");
      return;
    }
    this.record(true);
  }

  onFailure(): void {
    if (this.state === "half-open") {
      this.open();
      return;
    }
    if (this.state === "open") return;
    this.record(false);
    const failures = this.results.filter((r) => !r).length;
    const rateTrip = this.results.length >= this.cfg.minCalls && failures / this.results.length >= this.cfg.failureRateToOpen;
    if (this.consecutiveFailures >= this.cfg.consecutiveToOpen || rateTrip) this.open();
  }

  private record(ok: boolean): void {
    this.results.push(ok);
    if (this.results.length > this.cfg.windowSize) this.results.shift();
    this.consecutiveFailures = ok ? 0 : this.consecutiveFailures + 1;
  }

  private open(): void {
    this.openedAt = this.now();
    this.trialInFlight = false;
    this.reset();
    this.transition("open");
  }

  private reset(): void {
    this.results = [];
    this.consecutiveFailures = 0;
  }

  private transition(to: BreakerState): void {
    if (this.state === to) return;
    this.state = to;
    this.onChange(to);
  }
}
