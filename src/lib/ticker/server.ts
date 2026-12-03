// Server side of the market ticker: the fixed symbol list, the shared quote cache and the payload
// the API route returns. Never imported by client code; the API key is read here only.

import { TICKER_SYMBOLS } from "./config";
import { LastGoodCache } from "./cache";
import { ENV_KEY, LATENCY, PROVIDER, fetchQuotes as finnhubQuotes } from "./finnhub";
import { marketState, type MarketState } from "./marketHours";
import type { TickerItem, TickerPayload } from "./types";

/** Quote TTL while the market is open (shared by every visitor). */
export const OPEN_TTL_MS = 90_000;
/** While closed: until the next open, capped at an hour, at least a minute. */
export const MAX_CLOSED_TTL_MS = 60 * 60_000;
const MIN_TTL_MS = 60_000;

export function quoteTtlMs(m: MarketState, now: number): number {
  if (m.open) return OPEN_TTL_MS;
  const untilOpen = Number.isFinite(m.nextOpen) ? m.nextOpen - now : MAX_CLOSED_TTL_MS;
  return Math.max(MIN_TTL_MS, Math.min(MAX_CLOSED_TTL_MS, untilOpen));
}

type QuoteFetcher = typeof finnhubQuotes;

/** Builds the payload service; the route uses one module-level instance. Tests pass their own fetcher and clock. */
export function createTickerService(deps: { apiKey: () => string | undefined; fetchQuotes?: QuoteFetcher; now?: () => number }) {
  const now = deps.now ?? Date.now;
  const fetcher = deps.fetchQuotes ?? finnhubQuotes;
  // Each symbol's last good quote: a symbol whose call fails keeps its previous real quote.
  const lastGood = new Map<string, TickerItem>();

  const cache = new LastGoodCache<TickerItem[]>(
    async () => {
      const key = deps.apiKey();
      if (!key) throw new Error("missing API key");
      const fresh = await fetcher(TICKER_SYMBOLS, key);
      for (const [symbol, item] of fresh) lastGood.set(symbol, item);
      return TICKER_SYMBOLS.map((s) => lastGood.get(s.symbol)).filter((i): i is TickerItem => !!i);
    },
    {
      now,
      // Logs the message only: requests carry the key in a header, so it is never in an error string.
      onError: (err) => console.error(`[market-ticker] upstream refresh failed: ${err instanceof Error ? err.message : String(err)}`),
    },
  );

  return async function getPayload(): Promise<{ payload: TickerPayload | null; ttlMs: number }> {
    const t = now();
    const m = marketState(t);
    const ttlMs = quoteTtlMs(m, t);
    if (!deps.apiKey()) return { payload: null, ttlMs };
    const read = await cache.read(ttlMs);
    if (!read || read.data.length === 0) return { payload: null, ttlMs };
    return {
      ttlMs,
      payload: {
        provider: { ...PROVIDER },
        latency: LATENCY,
        market: { open: m.open, sessionOpen: m.sessionOpen, sessionClose: m.sessionClose, calendarKnown: m.calendarKnown },
        stale: read.stale,
        asOf: Math.max(...read.data.map((i) => i.quoteTime)),
        items: read.data,
      },
    };
  };
}

export { ENV_KEY };
