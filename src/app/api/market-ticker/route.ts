// GET /api/market-ticker: quotes for the fixed symbol list in src/lib/ticker/config.ts.
// It takes no parameters (query strings are ignored), so it can't be used to fetch anything else.
// Runs per request, never at build time; the in-memory cache (single-flight, last good data) and
// the Cache-Control header below mean visitors share upstream calls.

import { ENV_KEY, createTickerService } from "@/lib/ticker/server";

export const dynamic = "force-dynamic";

let warned = false;
const getPayload = createTickerService({
  apiKey: () => {
    const key = process.env[ENV_KEY];
    if (!key && !warned && process.env.NODE_ENV !== "production") {
      warned = true;
      console.warn(`[market-ticker] ${ENV_KEY} is not set; the ticker will not render.`);
    }
    return key || undefined;
  },
});

export async function GET() {
  try {
    const { payload, ttlMs } = await getPayload();
    const ttl = Math.round(ttlMs / 1000);
    if (!payload) {
      return Response.json({ items: [] }, { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=60" } });
    }
    return Response.json(payload, {
      headers: { "Cache-Control": `public, s-maxage=${ttl}, stale-while-revalidate=${ttl}` },
    });
  } catch (err) {
    console.error(`[market-ticker] route error: ${err instanceof Error ? err.message : String(err)}`);
    return Response.json({ items: [] }, { status: 200, headers: { "Cache-Control": "no-store" } });
  }
}
