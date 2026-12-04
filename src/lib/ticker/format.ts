// Number formatting for the market ticker: two decimals, thousands separators, a "+" or a true
// minus sign (U+2212), and an arrow, so direction never rests on colour alone.

export type Direction = "up" | "down" | "flat";

const MINUS = "−";

const NUM = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Rounded to the two decimals shown, so a change that displays as 0.00 counts as flat. */
function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function direction(change: number): Direction {
  const r = round2(change);
  if (r > 0) return "up";
  if (r < 0) return "down";
  return "flat";
}

/** 1234.5 -> "1,234.50". Negative zero prints as "0.00". */
export function formatPrice(n: number): string {
  return NUM.format(Math.abs(round2(n)) === 0 ? 0 : n);
}

function signed(n: number, dir: Direction): string {
  const abs = NUM.format(Math.abs(n));
  if (dir === "up") return `+${abs}`;
  if (dir === "down") return `${MINUS}${abs}`;
  return NUM.format(0);
}

/** Daily dollar change: "+1.22", "−0.48" (true minus) or "0.00". The direction comes from the dollar change. */
export function formatChange(change: number): string {
  return signed(change, direction(change));
}

/** Daily percent change, signed by the same direction as the dollar change: "+0.24%", "−1.05%", "0.00%". */
export function formatPercent(percent: number, dir: Direction): string {
  if (dir === "flat") return "0.00%";
  return `${signed(percent, dir)}%`;
}

export const ARROW: Record<Direction, string> = { up: "▲", down: "▼", flat: "" };

/** Screen-reader label, e.g. "SPY, S&P 500 ETF, 512.34 dollars, up 1.22 dollars, up 0.24 percent". */
export function itemLabel(item: { symbol: string; name?: string; price: number; change: number; percent: number }): string {
  const dir = direction(item.change);
  const parts = [item.symbol];
  if (item.name) parts.push(item.name);
  parts.push(`${formatPrice(item.price)} dollars`);
  if (dir === "flat") {
    parts.push("unchanged");
  } else {
    const word = dir === "up" ? "up" : "down";
    parts.push(`${word} ${NUM.format(Math.abs(item.change))} dollars`);
    parts.push(`${word} ${NUM.format(Math.abs(item.percent))} percent`);
  }
  return parts.join(", ");
}
