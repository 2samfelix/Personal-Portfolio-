// The ticker's status pill, from the payload's flags and timestamps only. It never says LIVE or
// DELAYED unless the provider documents that latency for the endpoint and plan in use (types.ts).

import type { TickerPayload } from "./types";

/** While the market is open, quotes older than this read as stale. */
export const STALE_AFTER_MS = 20 * 60 * 1000;

export type Status = {
  kind: "live" | "delayed" | "asof" | "closed" | "stale";
  /** Pill text from 640px up. */
  label: string;
  /** Pill text below 640px. */
  short: string;
};

export function formatTime(ms: number, timeZone?: string): string {
  return new Date(ms).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone });
}

export function tickerStatus(p: TickerPayload, now: number, timeZone?: string): Status {
  const time = formatTime(p.asOf, timeZone).toUpperCase();
  const stale = p.stale || (p.market.open ? now - p.asOf > STALE_AFTER_MS : p.asOf < p.market.sessionOpen);
  if (stale) return { kind: "stale", label: `STALE · UPDATED ${time}`, short: "STALE" };
  if (!p.market.open) return { kind: "closed", label: "MARKET CLOSED · LAST CLOSE", short: "CLOSED" };
  if (p.latency === "realtime") return { kind: "live", label: "LIVE", short: "LIVE" };
  if (p.latency === "delayed15") return { kind: "delayed", label: "DELAYED 15 MIN", short: "DELAYED" };
  return { kind: "asof", label: `AS OF ${time}`, short: time };
}
