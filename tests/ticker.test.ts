// Unit tests for the market ticker. The provider is always mocked: global fetch is replaced with a
// function that fails the test, so nothing here can reach the real API.
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { direction, formatChange, formatPercent, formatPrice, itemLabel } from "@/lib/ticker/format";
import { LastGoodCache } from "@/lib/ticker/cache";
import { marketState } from "@/lib/ticker/marketHours";
import { tickerStatus } from "@/lib/ticker/status";
import { createTickerService, quoteTtlMs } from "@/lib/ticker/server";
import { fetchQuotes, parseQuote } from "@/lib/ticker/finnhub";
import type { TickerItem, TickerPayload } from "@/lib/ticker/types";

beforeEach(() => {
  globalThis.fetch = (() => {
    throw new Error("Tests must not call the network");
  }) as typeof fetch;
});

const MINUS = "−";
const et = (iso: string) => Date.parse(iso); // ISO strings with an explicit offset

// ---- formatting ----

test("price: two decimals and thousands separators", () => {
  assert.equal(formatPrice(512.3), "512.30");
  assert.equal(formatPrice(1234.5), "1,234.50");
  assert.equal(formatPrice(0.004), "0.00");
});

test("change and percent: plus sign, true minus sign, zero", () => {
  assert.equal(formatChange(1.224), "+1.22");
  assert.equal(formatChange(-0.48), `${MINUS}0.48`);
  assert.equal(formatChange(0), "0.00");
  assert.equal(formatPercent(0.2391, "up"), "+0.24%");
  assert.equal(formatPercent(-1.05, "down"), `${MINUS}1.05%`);
  assert.equal(formatPercent(0, "flat"), "0.00%");
});

test("a change that rounds to 0.00 is flat, not negative", () => {
  assert.equal(direction(-0.004), "flat");
  assert.equal(formatChange(-0.004), "0.00");
  assert.equal(direction(0.006), "up");
  assert.equal(direction(-0.006), "down");
});

test("screen-reader label", () => {
  assert.equal(
    itemLabel({ symbol: "SPY", name: "S&P 500 ETF", price: 512.34, change: 1.22, percent: 0.24 }),
    "SPY, S&P 500 ETF, 512.34 dollars, up 1.22 dollars, up 0.24 percent",
  );
  assert.equal(itemLabel({ symbol: "CAT", price: 1000, change: -2.5, percent: -0.25 }), "CAT, 1,000.00 dollars, down 2.50 dollars, down 0.25 percent");
  assert.equal(itemLabel({ symbol: "GXO", price: 50, change: 0, percent: 0 }), "GXO, 50.00 dollars, unchanged");
});

// ---- market calendar (NYSE) ----

test("market calendar: regular session, holiday, early close, weekend", () => {
  assert.equal(marketState(et("2026-12-03T10:00:00-05:00")).open, true);
  assert.equal(marketState(et("2026-12-03T16:00:00-05:00")).open, false);
  assert.equal(marketState(et("2026-12-03T09:29:00-05:00")).open, false);
  assert.equal(marketState(et("2026-12-25T11:00:00-05:00")).open, false); // Christmas
  assert.equal(marketState(et("2026-11-27T12:59:00-05:00")).open, true); // early close day
  assert.equal(marketState(et("2026-11-27T13:00:00-05:00")).open, false);
  assert.equal(marketState(et("2026-12-05T11:00:00-05:00")).open, false); // Saturday
  assert.equal(marketState(et("2026-07-06T10:00:00-04:00")).open, true); // daylight time
});

test("market calendar: last session and next open", () => {
  const sat = marketState(et("2026-12-05T11:00:00-05:00"));
  assert.equal(sat.sessionClose, et("2026-12-04T16:00:00-05:00"));
  assert.equal(sat.nextOpen, et("2026-12-07T09:30:00-05:00"));
  const xmasEve = marketState(et("2026-12-24T14:00:00-05:00"));
  assert.equal(xmasEve.sessionClose, et("2026-12-24T13:00:00-05:00"));
  assert.equal(xmasEve.nextOpen, et("2026-12-28T09:30:00-05:00")); // skips Christmas and the weekend
});

test("quote TTL: 90 s while open; until the next open, capped at 1 h, while closed", () => {
  const open = et("2026-12-03T10:00:00-05:00");
  assert.equal(quoteTtlMs(marketState(open), open), 90_000);
  const weekend = et("2026-12-05T11:00:00-05:00");
  assert.equal(quoteTtlMs(marketState(weekend), weekend), 3_600_000);
  const preOpen = et("2026-12-03T09:20:00-05:00");
  assert.equal(quoteTtlMs(marketState(preOpen), preOpen), 10 * 60_000);
});

// ---- status label ----

function payload(over: Partial<TickerPayload> & { open?: boolean } = {}): TickerPayload {
  const { open = true, ...rest } = over;
  return {
    provider: { name: "Finnhub", url: "https://finnhub.io" },
    latency: "unspecified",
    market: { open, sessionOpen: et("2026-12-03T09:30:00-05:00"), sessionClose: et("2026-12-03T16:00:00-05:00"), calendarKnown: true },
    stale: false,
    asOf: et("2026-12-03T14:41:00-05:00"),
    items: [{ symbol: "SPY", name: "S&P 500 ETF", price: 512.34, change: 1.22, percent: 0.24, quoteTime: et("2026-12-03T14:41:00-05:00"), spark: null }],
    ...rest,
  };
}

test("status: never LIVE or DELAYED unless documented", () => {
  const now = et("2026-12-03T14:45:00-05:00");
  const tz = "America/Chicago";
  assert.deepEqual(tickerStatus(payload(), now, tz), { kind: "asof", label: "AS OF 1:41 PM", short: "1:41 PM" });
  assert.equal(tickerStatus(payload({ latency: "realtime" }), now, tz).label, "LIVE");
  assert.equal(tickerStatus(payload({ latency: "delayed15" }), now, tz).label, "DELAYED 15 MIN");
});

test("status: closed, stale flag and old data", () => {
  const tz = "America/Chicago";
  assert.equal(tickerStatus(payload({ open: false }), et("2026-12-03T18:00:00-05:00"), tz).label, "MARKET CLOSED · LAST CLOSE");
  assert.equal(tickerStatus(payload({ stale: true }), et("2026-12-03T14:45:00-05:00"), tz).label, "STALE · UPDATED 1:41 PM");
  assert.equal(tickerStatus(payload(), et("2026-12-03T15:10:00-05:00"), tz).kind, "stale"); // 29 min old while open
  // Closed, but the newest quote predates the last session: stale, not "last close".
  assert.equal(tickerStatus(payload({ open: false, asOf: et("2026-12-02T15:59:00-05:00") }), et("2026-12-03T18:00:00-05:00"), tz).kind, "stale");
});

// ---- cache ----

test("cache: concurrent reads share one upstream call", async () => {
  let calls = 0;
  const cache = new LastGoodCache(async () => {
    calls++;
    await new Promise((r) => setTimeout(r, 10));
    return [1, 2, 3];
  });
  const [a, b, c] = await Promise.all([cache.read(1000), cache.read(1000), cache.read(1000)]);
  assert.equal(calls, 1);
  assert.deepEqual([a?.data, b?.data, c?.data], [[1, 2, 3], [1, 2, 3], [1, 2, 3]]);
  await cache.read(1000);
  assert.equal(calls, 1); // still fresh
});

test("cache: a failed refresh falls back to the last good data, flagged stale", async () => {
  let t = 0;
  let fail = false;
  const errors: unknown[] = [];
  const cache = new LastGoodCache(
    async () => {
      if (fail) throw new Error("upstream down");
      return "good";
    },
    { now: () => t, onError: (e) => errors.push(e) },
  );
  assert.deepEqual(await cache.read(100), { data: "good", fetchedAt: 0, stale: false });
  fail = true;
  t = 500;
  assert.deepEqual(await cache.read(100), { data: "good", fetchedAt: 0, stale: true });
  assert.equal(errors.length, 1);
});

test("cache: no data at all returns null", async () => {
  const cache = new LastGoodCache(async () => {
    throw new Error("down");
  });
  assert.equal(await cache.read(100), null);
});

// ---- provider adapter (mocked) ----

test("Finnhub quote parsing rejects an unknown symbol's zeros", () => {
  assert.equal(parseQuote("ZZZZ", undefined, { c: 0, d: null, dp: null, pc: 0, t: 0 }), null);
  assert.deepEqual(parseQuote("SPY", "S&P 500 ETF", { c: 512.34, d: 1.22, dp: 0.2387, pc: 511.12, t: 1_765_000_000 }), {
    symbol: "SPY",
    name: "S&P 500 ETF",
    price: 512.34,
    change: 1.22,
    percent: 0.2387,
    quoteTime: 1_765_000_000_000,
    spark: null,
  });
});

test("Finnhub requests send the key in a header, never in the URL", async () => {
  const seen: { url: string; key: string | null }[] = [];
  const mock = async (url: string, init?: RequestInit) => {
    seen.push({ url, key: new Headers(init?.headers).get("X-Finnhub-Token") });
    return Response.json({ c: 10, d: 0.5, dp: 5, pc: 9.5, t: 1_765_000_000 });
  };
  const out = await fetchQuotes([{ symbol: "SPY" }, { symbol: "CAT" }], "secret-key", mock);
  assert.equal(out.size, 2);
  assert.ok(seen.every((s) => s.key === "secret-key" && !s.url.includes("secret-key")));
});

// ---- route service ----

const item = (symbol: string, price: number): TickerItem => ({ symbol, price, change: 1, percent: 1, quoteTime: et("2026-12-03T14:41:00-05:00"), spark: null });

test("service: no API key renders nothing and makes no call", async () => {
  let calls = 0;
  const get = createTickerService({
    apiKey: () => undefined,
    fetchQuotes: async () => {
      calls++;
      return new Map();
    },
  });
  assert.equal((await get()).payload, null);
  assert.equal(calls, 0);
});

test("service: upstream failure with no earlier data renders nothing", async () => {
  const get = createTickerService({
    apiKey: () => "k",
    fetchQuotes: async () => {
      throw new Error("down");
    },
  });
  const orig = console.error;
  console.error = () => {};
  try {
    assert.equal((await get()).payload, null);
  } finally {
    console.error = orig;
  }
});

test("service: a symbol whose call fails keeps its last real quote; order follows the config", async () => {
  let t = et("2026-12-03T14:42:00-05:00");
  let round = 0;
  const get = createTickerService({
    apiKey: () => "k",
    now: () => t,
    fetchQuotes: async () => {
      round++;
      return round === 1 ? new Map([["CAT", item("CAT", 700)], ["SPY", item("SPY", 500)]]) : new Map([["SPY", item("SPY", 501)]]);
    },
  });
  const first = (await get()).payload;
  assert.deepEqual(first?.items.map((i) => [i.symbol, i.price]), [["SPY", 500], ["CAT", 700]]);
  t += 91_000;
  const second = (await get()).payload;
  assert.deepEqual(second?.items.map((i) => [i.symbol, i.price]), [["SPY", 501], ["CAT", 700]]);
  assert.equal(second?.stale, false);
});
