// Rendering tests for the ticker strip (server-rendered markup; effects don't run here).
import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import MarketTicker from "@/components/MarketTicker";
import { TickerStrip } from "@/components/MarketTickerLive";
import type { TickerPayload } from "@/lib/ticker/types";

const at = Date.parse("2026-12-03T14:41:00-05:00");
const data: TickerPayload = {
  provider: { name: "Finnhub", url: "https://finnhub.io" },
  latency: "unspecified",
  market: { open: true, sessionOpen: Date.parse("2026-12-03T09:30:00-05:00"), sessionClose: Date.parse("2026-12-03T16:00:00-05:00"), calendarKnown: true },
  stale: false,
  asOf: at,
  items: [
    { symbol: "SPY", name: "S&P 500 ETF", price: 512.34, change: 1.22, percent: 0.24, quoteTime: at, spark: null },
    { symbol: "NKE", name: "Nike", price: 60.1, change: -0.5, percent: -0.82, quoteTime: at, spark: [61, 60.8, 60.1] },
  ],
};

test("no data renders nothing", () => {
  assert.equal(renderToStaticMarkup(<TickerStrip data={null} now={at} />), "");
  assert.equal(renderToStaticMarkup(<TickerStrip data={{ ...data, items: [] }} now={at} />), "");
});

test("without the API key at build time the ticker renders nothing", () => {
  assert.equal(renderToStaticMarkup(<MarketTicker />), "");
});

test("strip: labelled items, duplicate copy hidden, signs and arrows, status pill", () => {
  const html = renderToStaticMarkup(<TickerStrip data={data} now={at + 60_000} timeZone="America/Chicago" />);
  assert.match(html, /SPY, S&amp;P 500 ETF, 512\.34 dollars, up 1\.22 dollars, up 0\.24 percent/);
  assert.match(html, /<ul aria-hidden="true" class="ticker-dup/);
  assert.equal((html.match(/<span class="sr-only">SPY,/g) ?? []).length, 2); // one per copy; the second copy is aria-hidden
  assert.match(html, /▲/);
  assert.match(html, /▼/);
  assert.match(html, /−0\.50/); // true minus sign
  assert.match(html, /AS OF 1:41 PM/);
  assert.match(html, /Data provided by Finnhub/);
  assert.match(html, /not investment advice/);
  assert.doesNotMatch(html, /LIVE|DELAYED/);
  assert.match(html, /<polyline/); // a sparkline only where real points exist
  assert.equal((html.match(/<polyline/g) ?? []).length, 2); // NKE in each copy, none for SPY
});
