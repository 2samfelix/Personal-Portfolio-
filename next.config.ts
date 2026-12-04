import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The market ticker renders only when the server has its API key. Only this on/off flag is
  // inlined into the client bundle, never the key (src/components/MarketTicker.tsx).
  env: { MARKET_TICKER_ENABLED: process.env.FINNHUB_API_KEY ? "1" : "" },
  // The scored-results test fixture (npm run build:monday-results-fixture) builds into its
  // own folder, so the production build in .next never holds fixture numbers.
  distDir: process.env.MONDAY_RESULTS_FIXTURE === "1" ? ".next-fixture" : ".next",
  // Production builds never read the fixture; keep it out of every route's file trace.
  outputFileTracingExcludes: process.env.MONDAY_RESULTS_FIXTURE === "1" ? {} : { "/*": ["./monday-operating-plan/fixtures/**/*"] },
  async headers() {
    return [
      {
        // The locked monday.com plan workbook, hosted as a download (its SHA-256 is
        // checked against the locked release at build time, src/lib/mondayPlan.ts).
        source: "/monday-operating-plan/monday_plan.xlsx",
        headers: [
          { key: "Content-Type", value: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
          { key: "Content-Disposition", value: 'attachment; filename="monday_plan.xlsx"' },
        ],
      },
      {
        // The one-page management memo, derived from the locked plan workbook (its
        // SHA-256 is pinned at build time, src/lib/mondayPlan.ts).
        source: "/downloads/monday-operating-plan-memo.pdf",
        headers: [
          { key: "Content-Type", value: "application/pdf" },
          { key: "Content-Disposition", value: 'attachment; filename="monday-operating-plan-memo.pdf"' },
        ],
      },
      {
        // The original memo, as published before the Q3 results (pinned too).
        source: "/downloads/monday-operating-plan-memo-pre-results.pdf",
        headers: [
          { key: "Content-Type", value: "application/pdf" },
          { key: "Content-Disposition", value: 'attachment; filename="monday-operating-plan-memo-pre-results.pdf"' },
        ],
      },
    ];
  },
};

export default nextConfig;
