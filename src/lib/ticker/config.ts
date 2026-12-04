// The market ticker's symbols, in display order. Edit this list to change what the strip shows.
// `name` is the short label shown next to the symbol from 640px up (hidden on phones). The three
// ETFs are labelled as ETFs: their prices are the funds' share prices, not the index levels.
// The API route (src/app/api/market-ticker/route.ts) only ever requests these symbols.

export type TickerSymbol = {
  symbol: string;
  name?: string;
};

export const TICKER_SYMBOLS: readonly TickerSymbol[] = [
  { symbol: "SPY", name: "S&P 500 ETF" },
  { symbol: "QQQ", name: "Nasdaq 100 ETF" },
  { symbol: "DIA", name: "Dow ETF" },
  { symbol: "CAT", name: "Caterpillar" },
  { symbol: "MNDY", name: "monday.com" },
  { symbol: "ARM", name: "Arm" },
  { symbol: "MSFT", name: "Microsoft" },
  { symbol: "NKE", name: "Nike" },
  { symbol: "GXO", name: "GXO" },
  { symbol: "AAPL", name: "Apple" },
  { symbol: "NVDA", name: "Nvidia" },
  { symbol: "JPM", name: "JPMorgan" },
];
