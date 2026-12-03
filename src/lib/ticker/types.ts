// The JSON the ticker route returns and the client renders. No numbers here are ever made up:
// every price and change comes from the provider's response.

/**
 * What the provider documents about the data's delay for the endpoint and plan in use.
 * - "realtime": documented as real-time for this endpoint on this plan (the label may say LIVE).
 * - "delayed15": documented as 15-minute delayed (DELAYED 15 MIN).
 * - "unspecified": not documented for this plan; the label shows the data's own timestamp only.
 */
export type Latency = "realtime" | "delayed15" | "unspecified";

export type TickerItem = {
  symbol: string;
  name?: string;
  price: number;
  change: number;
  percent: number;
  /** The provider's timestamp for this quote (ms since epoch). */
  quoteTime: number;
  /** Real price points for the sparkline, oldest first; null when none are available. */
  spark: number[] | null;
};

export type TickerPayload = {
  provider: { name: string; url: string };
  latency: Latency;
  market: {
    open: boolean;
    /** Start and close of the current (or most recent) session, ms. */
    sessionOpen: number;
    sessionClose: number;
    calendarKnown: boolean;
  };
  /** True when the upstream refresh failed and this is the last good data. */
  stale: boolean;
  /** Newest quote timestamp across the items (ms). */
  asOf: number;
  items: TickerItem[];
};
