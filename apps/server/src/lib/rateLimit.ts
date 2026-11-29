/** Fixed-window counters kept in memory. One process, so nothing needs to be shared. */
export class RateLimiter {
  private readonly windows = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    /** Hard cap on tracked keys, so the limiter itself cannot be used to exhaust memory. */
    private readonly maxKeys = 50_000,
  ) {}

  /** Counts one hit. False when the key is over its limit. */
  hit(key: string, now = Date.now()): boolean {
    const w = this.windows.get(key);
    if (!w || w.resetAt <= now) {
      if (this.windows.size >= this.maxKeys) this.sweep(now);
      // Still full after a sweep: drop the oldest entry (Map keeps insertion order).
      if (this.windows.size >= this.maxKeys) {
        const oldest = this.windows.keys().next().value;
        if (oldest !== undefined) this.windows.delete(oldest);
      }
      this.windows.delete(key);
      this.windows.set(key, { count: 1, resetAt: now + this.windowMs });
      return this.limit >= 1;
    }
    w.count += 1;
    return w.count <= this.limit;
  }

  /** True when the key has used up its limit, without counting a hit. */
  blocked(key: string, now = Date.now()): boolean {
    const w = this.windows.get(key);
    return !!w && w.resetAt > now && w.count >= this.limit;
  }

  reset(key: string): void {
    this.windows.delete(key);
  }

  sweep(now = Date.now()): void {
    for (const [key, w] of this.windows) if (w.resetAt <= now) this.windows.delete(key);
  }

  get size(): number {
    return this.windows.size;
  }
}

/** Limits are per process and reset on restart. `scale` loosens them all (tests). */
export function createLimits(scale = 1) {
  const n = (limit: number) => Math.max(1, Math.floor(limit * scale));
  const MIN = 60_000;
  return {
    /** Every /api request, per IP. */
    api: new RateLimiter(n(300), MIN),
    /** New guests per IP. Friends behind one Wi-Fi share this. */
    guest: new RateLimiter(n(30), 10 * MIN),
    register: new RateLimiter(n(10), 60 * MIN),
    /** Login attempts per IP. */
    login: new RateLimiter(n(30), 10 * MIN),
    /** Failed passwords per account and IP: one attacker cannot lock the owner out. */
    loginFail: new RateLimiter(n(8), 10 * MIN),
    /** Failed passwords per account over all IPs, against distributed guessing. */
    loginFailAccount: new RateLimiter(n(60), 60 * MIN),
    inviteMiss: new RateLimiter(n(10), 10 * MIN),
    redeemMiss: new RateLimiter(n(10), 10 * MIN),
    connect: new RateLimiter(n(90), MIN),
    /** Socket events per connection. */
    event: new RateLimiter(n(200), 10_000),
    /** Rooms created per user and per IP. */
    roomUser: new RateLimiter(n(20), 10 * MIN),
    roomIp: new RateLimiter(n(40), 10 * MIN),
  };
}

export type Limits = ReturnType<typeof createLimits>;

export function sweepLimits(limits: Limits): void {
  for (const l of Object.values(limits)) l.sweep();
}
