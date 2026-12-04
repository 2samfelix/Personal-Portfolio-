"use client";

// Market ticker tape, directly below the site header. The header stays sticky; this strip scrolls
// away with the page. Data comes only from /api/market-ticker (src/app/api/market-ticker/route.ts).
//
// - Off unless the server had the API key at build time (MARKET_TICKER_ENABLED, set in
//   next.config.ts from the key's presence; the key itself never reaches the client). Off, it
//   renders nothing, loads no ticker code and makes no request.
// - On, the header renders a skeleton of the strip's exact height at once; the ticker code
//   (MarketTickerLive.tsx) loads in its own chunk and fetches after the page is idle, so it doesn't
//   compete with the page's first paint and nothing shifts when data arrives. If there is no data at
//   all, the strip renders nothing: no empty bar and no placeholder numbers.

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/MarketTickerShell";

const ENABLED = process.env.MARKET_TICKER_ENABLED === "1";

const LiveTicker = dynamic(() => import("@/components/MarketTickerLive"), { ssr: false, loading: () => <Skeleton /> });

export default function MarketTicker() {
  return ENABLED ? <LiveTicker /> : null;
}
