// Finnhub adapter (server only). Docs read 2026-12-03 at https://finnhub.io/docs/api:
// - Auth: "All GET request require a token parameter token=apiKey in the URL or a header
//   X-Finnhub-Token : apiKey". The header is used, so the key never appears in a URL or log line.
// - /quote: "Get real-time quote data for US stocks." Response: c (current price), d (change),
//   dp (percent change), h, l, o, pc (previous close), t (timestamp, Unix seconds).
// - Free plan (https://finnhub.io/pricing): "60 API calls/minute", licence "Personal Use";
//   on top of every plan "a 30 API calls/ second limit". There is no multi-symbol quote, so a
//   refresh is one call per symbol.
// - /stock/candle (OHLC history) is marked "Premium Access Required", so the free plan has no bar
//   data and the ticker shows no sparklines (`spark: null`). Nothing is interpolated or invented.
// - The pricing page does not state the free plan's data delay, so latency is "unspecified".

import type { Latency, TickerItem } from "./types";

export const PROVIDER = { name: "Finnhub", url: "https://finnhub.io" } as const;
export const LATENCY: Latency = "unspecified";
export const ENV_KEY = "FINNHUB_API_KEY";

const BASE = "https://finnhub.io/api/v1";
export const TIMEOUT_MS = 5_000;

type FinnhubQuote = { c?: unknown; d?: unknown; dp?: unknown; pc?: unknown; t?: unknown };

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);

/** A validated quote, or null. Finnhub answers an unknown symbol with zeros, which is rejected here. */
export function parseQuote(symbol: string, name: string | undefined, raw: FinnhubQuote): TickerItem | null {
  const price = num(raw.c);
  const change = num(raw.d);
  const percent = num(raw.dp);
  const t = num(raw.t);
  if (price === null || change === null || percent === null || t === null) return null;
  if (price <= 0 || t <= 0) return null;
  return { symbol, name, price, change, percent, quoteTime: t * 1000, spark: null };
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/**
 * One quote per symbol, all in parallel (12 calls, well under 30 per second). A symbol whose call
 * fails is left out; the route keeps that symbol's last good quote. Throws when every call fails.
 */
export async function fetchQuotes(
  symbols: readonly { symbol: string; name?: string }[],
  apiKey: string,
  fetchImpl: FetchLike = fetch,
): Promise<Map<string, TickerItem>> {
  const results = await Promise.allSettled(
    symbols.map(async ({ symbol, name }) => {
      const res = await fetchImpl(`${BASE}/quote?symbol=${encodeURIComponent(symbol)}`, {
        headers: { "X-Finnhub-Token": apiKey },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`Finnhub /quote ${symbol}: HTTP ${res.status}`);
      const item = parseQuote(symbol, name, (await res.json()) as FinnhubQuote);
      if (!item) throw new Error(`Finnhub /quote ${symbol}: unusable response`);
      return item;
    }),
  );
  const out = new Map<string, TickerItem>();
  const errors: string[] = [];
  for (const r of results) {
    if (r.status === "fulfilled") out.set(r.value.symbol, r.value);
    else errors.push(r.reason instanceof Error ? r.reason.message : "unknown error");
  }
  if (out.size === 0) throw new Error(`All quote calls failed: ${errors.slice(0, 3).join("; ")}`);
  if (errors.length) console.warn(`[market-ticker] ${errors.length} quote call(s) failed: ${errors.slice(0, 3).join("; ")}`);
  return out;
}
