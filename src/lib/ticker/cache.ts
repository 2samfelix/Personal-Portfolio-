// A server-side, in-memory cache for one upstream call, with:
// - a caller-chosen TTL per read (quotes use a short TTL while the market is open, a long one when
//   it is closed);
// - single-flight: concurrent reads while a fetch is running share that one upstream call;
// - last-good fallback: if a refresh fails, the previous data is returned flagged `stale`, and
//   further refreshes are held off for `retryAfterMs` so a failing upstream isn't hammered.
// It lives in module scope, so it is per server instance; the route's Cache-Control header lets
// the CDN share one response across visitors on top of this.

export type CacheRead<T> = { data: T; fetchedAt: number; stale: boolean };

export class LastGoodCache<T> {
  private value: { data: T; at: number } | null = null;
  private inflight: Promise<T> | null = null;
  private lastFailureAt = Number.NEGATIVE_INFINITY;
  private failedFlight: Promise<T> | null = null;

  constructor(
    private readonly fetcher: () => Promise<T>,
    private readonly opts: { now?: () => number; retryAfterMs?: number; onError?: (err: unknown) => void } = {},
  ) {}

  private now(): number {
    return this.opts.now ? this.opts.now() : Date.now();
  }

  /** Fresh data if cached within `ttlMs`, else one shared refresh; on failure the last good data (stale) or null. */
  async read(ttlMs: number): Promise<CacheRead<T> | null> {
    const now = this.now();
    if (this.value && now - this.value.at < ttlMs) {
      return { data: this.value.data, fetchedAt: this.value.at, stale: false };
    }
    const retryAfter = this.opts.retryAfterMs ?? 30_000;
    if (!this.inflight && now - this.lastFailureAt < retryAfter) {
      return this.value ? { data: this.value.data, fetchedAt: this.value.at, stale: true } : null;
    }
    if (!this.inflight) {
      this.inflight = this.fetcher()
        .then((data) => {
          this.value = { data, at: this.now() };
          return data;
        })
        .finally(() => {
          this.inflight = null;
        });
    }
    const flight = this.inflight;
    try {
      await flight;
      return this.value ? { data: this.value.data, fetchedAt: this.value.at, stale: false } : null;
    } catch (err) {
      // Every waiter on the failed flight lands here; record the failure and report it once per flight.
      if (this.failedFlight !== flight) {
        this.failedFlight = flight;
        this.lastFailureAt = this.now();
        this.opts.onError?.(err);
      }
      return this.value ? { data: this.value.data, fetchedAt: this.value.at, stale: true } : null;
    }
  }
}
