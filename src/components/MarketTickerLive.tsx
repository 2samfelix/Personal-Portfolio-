"use client";

// The market ticker's working part, loaded lazily by MarketTicker.tsx (its own chunk, so it stays
// out of the page's critical JavaScript). See MarketTicker.tsx for the overall behaviour.
//
// - Motion: the list is rendered twice (more on very wide screens) and the track moves by one copy's
//   width, linearly and forever, using transform only; the duration comes from the measured copy
//   width, so the speed is the same on every screen. It pauses on hover, on keyboard focus, on
//   touch-hold and with the pause button. Under reduced motion it doesn't move and the visitor scrolls
//   it instead. Updates are not announced (no live region).

import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { ARROW, direction, formatChange, formatPercent, formatPrice, itemLabel, type Direction } from "@/lib/ticker/format";
import { tickerStatus, type Status } from "@/lib/ticker/status";
import type { TickerItem, TickerPayload } from "@/lib/ticker/types";
import { LABEL, Shell, Skeleton } from "@/components/MarketTickerShell";

/** Scroll speed, px per second. */
const SPEED = 45;
const POLL_OPEN_MS = 60_000;
const POLL_CLOSED_MS = 15 * 60_000;
const DISCLAIMER = "Market data for informational purposes only; not investment advice.";

const DIR_TEXT: Record<Direction, string> = { up: "text-tick-up", down: "text-tick-down", flat: "text-tick-flat" };
const DIR_STROKE: Record<Direction, string> = { up: "stroke-tick-up", down: "stroke-tick-down", flat: "stroke-tick-flat" };
const STATUS_PILL: Record<Status["kind"], string> = {
  live: "border-tick-up/50 text-tick-up",
  delayed: "border-cream/30 text-cream",
  asof: "border-cream/30 text-cream",
  closed: "border-cream/30 text-tick-flat",
  stale: "border-brass-light/60 text-brass-light",
};

export function isRenderable(data: unknown): data is TickerPayload {
  return !!data && typeof data === "object" && Array.isArray((data as TickerPayload).items) && (data as TickerPayload).items.length > 0;
}

/** A small line of real price points; nothing is drawn with fewer than two points. */
export function Sparkline({ points, dir }: { points: number[] | null; dir: Direction }) {
  if (!points || points.length < 2) return null;
  const w = 64;
  const h = 20;
  const min = Math.min(...points);
  const max = Math.max(...points);
  const span = max - min || 1;
  const d = points
    .map((v, i) => `${((i / (points.length - 1)) * (w - 2) + 1).toFixed(1)},${(h - 1 - ((v - min) / span) * (h - 2)).toFixed(1)}`)
    .join(" ");
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" className="shrink-0">
      <polyline points={d} fill="none" strokeWidth={1.25} strokeLinejoin="round" strokeLinecap="round" className={DIR_STROKE[dir]} />
    </svg>
  );
}

function Item({ item }: { item: TickerItem }) {
  const dir = direction(item.change);
  return (
    <li className="flex shrink-0 items-center">
      <span className="sr-only">{itemLabel(item)}</span>
      <span aria-hidden="true" className="flex items-center gap-2 whitespace-nowrap px-4 font-mono text-xs tabular-nums">
        <span className="font-semibold text-cream">{item.symbol}</span>
        {item.name && <span className="hidden text-tick-flat sm:inline">{item.name}</span>}
        <span className="text-cream">{formatPrice(item.price)}</span>
        <span className={`flex items-center gap-1 ${DIR_TEXT[dir]}`}>
          {ARROW[dir] && <span className="text-[0.625rem]">{ARROW[dir]}</span>}
          <span>{formatChange(item.change)}</span>
          <span>({formatPercent(item.percent, dir)})</span>
        </span>
        <Sparkline points={item.spark} dir={dir} />
      </span>
    </li>
  );
}



/** The strip itself, for a payload with at least one item; renders nothing otherwise. */
export function TickerStrip({ data, now, timeZone }: { data: TickerPayload | null; now: number; timeZone?: string }) {
  const tipId = useId();
  const viewportRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLUListElement>(null);
  const [geometry, setGeometry] = useState<{ width: number; copies: number } | null>(null);
  const [paused, setPaused] = useState(false);
  const [held, setHeld] = useState(false);
  const [tipDismissed, setTipDismissed] = useState(false);

  // Measure one copy's content and round it up to whole pixels; every copy gets that width, so the
  // track moves by a whole number of pixels per cycle and the frame at the loop point is identical to
  // the first. Duration = width / speed. Enough copies to cover the viewport, at least two. When the
  // content outgrows the copy (a price gains a digit) the width is re-measured.
  const itemsKey = data?.items.map((i) => `${i.symbol}${i.price}${i.change}${i.percent}`).join("|") ?? "";
  useEffect(() => {
    const copy = copyRef.current;
    const viewport = viewportRef.current;
    if (!copy || !viewport) return;
    const measure = () => {
      const natural = [...copy.children].reduce((sum, li) => sum + li.getBoundingClientRect().width, 0);
      const vw = viewport.getBoundingClientRect().width;
      if (natural <= 0) return;
      const width = Math.ceil(natural);
      const copies = Math.max(2, Math.ceil(vw / width) + 1);
      setGeometry((prev) => (prev && prev.copies === copies && prev.width === width ? prev : { width, copies }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(viewport);
    return () => ro.disconnect();
  }, [itemsKey]);

  if (!data || !isRenderable(data)) return null;

  const status = tickerStatus(data, now, timeZone);
  const updated = new Date(data.asOf).toLocaleString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    month: "short",
    day: "numeric",
    timeZone,
    timeZoneName: "short",
  });
  const detail = `${status.label}. Last updated ${updated}${data.stale ? " (the latest refresh failed; showing the last good data)" : ""}. Data provided by ${data.provider.name} (${data.provider.url.replace(/^https?:\/\//, "")}). ${DISCLAIMER}`;
  const copies = geometry?.copies ?? 2;
  const copyStyle: CSSProperties | undefined = geometry ? { width: geometry.width } : undefined;
  const trackStyle = {
    "--ticker-shift": `${100 / copies}%`,
    // One cycle moves the track by exactly one copy's width, so this is that width / speed.
    animationDuration: geometry ? `${geometry.width / SPEED}s` : undefined,
  } as CSSProperties;

  return (
    <Shell>
      {/* Fixed status label, with its details in a tooltip on hover and focus (Esc dismisses it). */}
      <div
        className="ticker-status group relative flex shrink-0 items-center border-r border-white/10 px-3 sm:px-4"
        onMouseLeave={() => setTipDismissed(false)}
      >
        <span
          tabIndex={0}
          aria-describedby={`${tipId}-sr`}
          onKeyDown={(e) => e.key === "Escape" && setTipDismissed(true)}
          onBlur={() => setTipDismissed(false)}
          className="flex items-center gap-2 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-brass-light"
        >
          <span className={LABEL}>MARKETS</span>
          <span className={`rounded-sm border px-1.5 py-px font-mono text-[0.625rem] font-semibold tracking-wide ${STATUS_PILL[status.kind]}`}>
            <span className="sm:hidden">{status.short}</span>
            <span className="hidden sm:inline">{status.label}</span>
          </span>
        </span>
        <span id={`${tipId}-sr`} className="sr-only">
          {detail}
        </span>
        <div
          aria-hidden="true"
          className={`pointer-events-none invisible absolute left-2 top-full mt-1.5 w-[min(18rem,calc(100vw-2rem))] rounded-md border border-white/10 bg-ink p-3 text-xs leading-5 text-cream opacity-0 shadow-lg transition-opacity ${
            tipDismissed ? "" : "group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100"
          }`}
        >
          <p className="font-semibold">{status.label}</p>
          <p className="mt-1 text-tick-flat">Last updated {updated}</p>
          <p className="mt-1 text-tick-flat">Data provided by {data.provider.name}</p>
          <p className="mt-2 text-tick-flat">{DISCLAIMER}</p>
        </div>
      </div>

      <div
        ref={viewportRef}
        tabIndex={0}
        role="group"
        aria-label="Quotes; scrolls continuously, pauses on hover or focus"
        className="ticker-viewport relative min-w-0 flex-1 overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brass-light"
        onPointerDown={(e) => e.pointerType === "touch" && setHeld(true)}
        onPointerUp={() => setHeld(false)}
        onPointerCancel={() => setHeld(false)}
        onPointerLeave={() => setHeld(false)}
      >
        <div
          className="ticker-track flex h-full w-max items-center"
          data-run={geometry ? "1" : "0"}
          data-paused={paused || held ? "1" : "0"}
          style={trackStyle}
        >
          {Array.from({ length: copies }, (_, i) =>
            i === 0 ? (
              <ul key={i} ref={copyRef} className="flex shrink-0 items-center" style={copyStyle}>
                {data.items.map((item) => (
                  <Item key={item.symbol} item={item} />
                ))}
              </ul>
            ) : (
              <ul key={i} aria-hidden="true" className="ticker-dup flex shrink-0 items-center" style={copyStyle}>
                {data.items.map((item) => (
                  <Item key={item.symbol} item={item} />
                ))}
              </ul>
            ),
          )}
        </div>
      </div>

      <button
        type="button"
        onClick={() => setPaused((p) => !p)}
        aria-label={paused ? "Play ticker" : "Pause ticker"}
        className="ticker-pause flex w-11 shrink-0 items-center justify-center border-l sm:w-9 border-white/10 text-cream outline-none hover:bg-white/5 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brass-light"
      >
        <svg viewBox="0 0 12 12" className="h-3 w-3" aria-hidden="true" fill="currentColor">
          {paused ? <path d="M3 1.5v9l7-4.5z" /> : <path d="M2.5 1.5h2.5v9H2.5zM7 1.5h2.5v9H7z" />}
        </svg>
      </button>
    </Shell>
  );
}


export default function LiveTicker() {
  const [data, setData] = useState<TickerPayload | null | "loading">("loading");
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let ctrl: AbortController | undefined;
    let lastLoad = 0;
    let open = true;

    const schedule = () => {
      clearTimeout(timer);
      if (document.hidden) return;
      timer = setTimeout(load, open ? POLL_OPEN_MS : POLL_CLOSED_MS);
    };
    async function load() {
      ctrl?.abort();
      ctrl = new AbortController();
      lastLoad = Date.now();
      try {
        const res = await fetch("/api/market-ticker", { signal: ctrl.signal });
        const json: unknown = await res.json();
        if (isRenderable(json)) {
          open = json.market.open;
          setData(json);
        } else {
          // No data from the server: keep what is already shown (it ages into STALE), else render nothing.
          setData((prev) => (prev === "loading" ? null : prev));
        }
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setData((prev) => (prev === "loading" ? null : prev));
      }
      setNow(Date.now());
      schedule();
    }
    const onVisibility = () => {
      if (document.hidden) {
        clearTimeout(timer);
        return;
      }
      if (Date.now() - lastLoad >= (open ? POLL_OPEN_MS : POLL_CLOSED_MS)) load();
      else schedule();
    };

    // The first request waits for an idle moment after load, so it never competes with the page's
    // own first paint; the skeleton holds the strip's height meanwhile.
    const idle = typeof window.requestIdleCallback === "function" ? window.requestIdleCallback(() => load(), { timeout: 2000 }) : undefined;
    if (idle === undefined) timer = setTimeout(load, 0);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      if (idle !== undefined) window.cancelIdleCallback(idle);
      clearTimeout(timer);
      ctrl?.abort();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  if (data === "loading") return <Skeleton />;
  return <TickerStrip data={data} now={now} />;
}
