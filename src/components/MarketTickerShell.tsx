// The market ticker's frame and loading skeleton: tiny, so the header can render them at once and
// hold the strip's exact height while the ticker code and its first data load.

/** Strip height in px (about 34px; the skeleton reserves the same). */
export const TICKER_HEIGHT = 34;

export const LABEL = "font-mono text-[0.6875rem] font-semibold tracking-[0.14em] text-cream";

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div
      role="region"
      aria-label="Market ticker"
      className="market-ticker relative z-40 flex w-full items-stretch border-b border-black/40 bg-ink text-cream"
      style={{ height: TICKER_HEIGHT }}
    >
      {children}
    </div>
  );
}

/** Same height as the strip, no numbers: shown only while the first response loads. */
export function Skeleton() {
  return (
    <Shell>
      <div className="flex shrink-0 items-center border-r border-white/10 px-3 sm:px-4">
        <span className={LABEL}>MARKETS</span>
      </div>
      <div aria-hidden="true" className="flex flex-1 items-center gap-6 px-4">
        <span className="h-2 w-40 rounded-full bg-white/10" />
        <span className="hidden h-2 w-40 rounded-full bg-white/10 sm:block" />
      </div>
    </Shell>
  );
}
