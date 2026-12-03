// US equity market calendar for the ticker's open/closed state, in Eastern Time.
// Source: NYSE "Holidays & Trading Hours" (https://www.nyse.com/markets/hours-calendars), read
// 2026-12-03: full closures and 1:00 p.m. ET early closes for 2026–2028; core session
// 9:30 a.m. to 4:00 p.m. ET. Add the next years here when NYSE publishes them. Past 2028 the
// calendar falls back to weekdays only (`calendarKnown: false`), so a holiday would read as open
// until it is added.

const HOLIDAYS = new Set([
  // 2026
  "2026-01-01", "2026-01-19", "2026-02-16", "2026-04-03", "2026-05-25", "2026-06-19", "2026-07-03",
  "2026-09-07", "2026-11-26", "2026-12-25",
  // 2027
  "2027-01-01", "2027-01-18", "2027-02-15", "2027-03-26", "2027-05-31", "2027-06-18", "2027-07-05",
  "2027-09-06", "2027-11-25", "2027-12-24",
  // 2028 (no New Year's Day holiday: January 1, 2028 is a Saturday)
  "2028-01-17", "2028-02-21", "2028-04-14", "2028-05-29", "2028-06-19", "2028-07-04", "2028-09-04",
  "2028-11-23", "2028-12-25",
]);

/** Sessions that close at 1:00 p.m. ET. */
const EARLY_CLOSES = new Set(["2026-11-27", "2026-12-24", "2027-11-26", "2028-07-03", "2028-11-24"]);

const FIRST_KNOWN_YEAR = 2026;
const LAST_KNOWN_YEAR = 2028;

const OPEN_MIN = 9 * 60 + 30;
const CLOSE_MIN = 16 * 60;
const EARLY_CLOSE_MIN = 13 * 60;

const ET = "America/New_York";

const partsFmt = new Intl.DateTimeFormat("en-US", {
  timeZone: ET,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

type EtParts = { y: number; m: number; d: number; hh: number; mm: number; ss: number };

function etParts(ms: number): EtParts {
  const p: Record<string, number> = {};
  for (const part of partsFmt.formatToParts(new Date(ms))) {
    if (part.type !== "literal") p[part.type] = Number(part.value);
  }
  return { y: p.year, m: p.month, d: p.day, hh: p.hour, mm: p.minute, ss: p.second };
}

const ymd = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

/** The UTC instant of a wall-clock time in New York (handles daylight saving). */
function etToUtc(y: number, m: number, d: number, minutes: number): number {
  const guess = Date.UTC(y, m - 1, d, Math.floor(minutes / 60), minutes % 60);
  const p = etParts(guess);
  const asUtc = Date.UTC(p.y, p.m - 1, p.d, p.hh, p.mm, p.ss);
  return guess - (asUtc - guess);
}

function isTradingDay(y: number, m: number, d: number): boolean {
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  if (weekday === 0 || weekday === 6) return false;
  return !HOLIDAYS.has(ymd(y, m, d));
}

function addDays(y: number, m: number, d: number, n: number): [number, number, number] {
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return [t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate()];
}

function session(y: number, m: number, d: number) {
  const close = EARLY_CLOSES.has(ymd(y, m, d)) ? EARLY_CLOSE_MIN : CLOSE_MIN;
  return { open: etToUtc(y, m, d, OPEN_MIN), close: etToUtc(y, m, d, close) };
}

export type MarketState = {
  open: boolean;
  /** Start of the current session if open, else of the most recent completed session (ms). */
  sessionOpen: number;
  /** Close of the current session if open, else of the most recent completed session (ms). */
  sessionClose: number;
  /** Start of the next session (ms); when open, the one after today's. */
  nextOpen: number;
  /** False when `now` is outside the years the NYSE calendar above covers. */
  calendarKnown: boolean;
};

export function marketState(now: number): MarketState {
  const p = etParts(now);
  const calendarKnown = p.y >= FIRST_KNOWN_YEAR && p.y <= LAST_KNOWN_YEAR;

  let open = false;
  let current: { open: number; close: number } | null = null;
  if (isTradingDay(p.y, p.m, p.d)) {
    const s = session(p.y, p.m, p.d);
    if (now >= s.open && now < s.close) {
      open = true;
      current = s;
    } else if (now >= s.close) {
      current = s; // today's session is the most recent completed one
    }
  }

  // Most recent completed session, searching back up to two weeks.
  if (!current) {
    for (let i = 1; i <= 14; i++) {
      const [y, m, d] = addDays(p.y, p.m, p.d, -i);
      if (isTradingDay(y, m, d)) {
        current = session(y, m, d);
        break;
      }
    }
  }

  // Next session start.
  let nextOpen = Number.NaN;
  for (let i = 0; i <= 14; i++) {
    const [y, m, d] = addDays(p.y, p.m, p.d, i);
    if (!isTradingDay(y, m, d)) continue;
    const s = session(y, m, d);
    if (s.open > now) {
      nextOpen = s.open;
      break;
    }
  }

  return {
    open,
    sessionOpen: current ? current.open : Number.NaN,
    sessionClose: current ? current.close : Number.NaN,
    nextOpen,
    calendarKnown,
  };
}
