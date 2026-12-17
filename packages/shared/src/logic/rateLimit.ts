/**
 * Token bucket. Чистая функция: состояние ведра и время передаются явно.
 */
export interface Bucket {
  tokens: number;
  updatedAt: number;
}

export interface TakeResult {
  allowed: boolean;
  bucket: Bucket;
  retryAfterMs: number;
}

export function takeToken(prev: Bucket | undefined, now: number, capacity: number, refillMs: number): TakeResult {
  const base = prev ?? { tokens: capacity, updatedAt: now };
  const refilled = Math.min(capacity, base.tokens + (now - base.updatedAt) / refillMs);
  if (refilled >= 1) {
    return { allowed: true, bucket: { tokens: refilled - 1, updatedAt: now }, retryAfterMs: 0 };
  }
  return {
    allowed: false,
    bucket: { tokens: refilled, updatedAt: now },
    retryAfterMs: Math.ceil((1 - refilled) * refillMs),
  };
}

export class RateLimiter {
  private buckets = new Map<string, Bucket>();

  constructor(
    readonly capacity = 1,
    readonly refillMs = 10_000,
  ) {}

  take(key: string, now = Date.now()): { allowed: boolean; retryAfterMs: number } {
    const r = takeToken(this.buckets.get(key), now, this.capacity, this.refillMs);
    this.buckets.set(key, r.bucket);
    if (this.buckets.size > 10_000) this.cleanup(now);
    return { allowed: r.allowed, retryAfterMs: r.retryAfterMs };
  }

  private cleanup(now: number): void {
    for (const [k, b] of this.buckets) {
      if (now - b.updatedAt > this.refillMs * this.capacity) this.buckets.delete(k);
    }
  }
}
