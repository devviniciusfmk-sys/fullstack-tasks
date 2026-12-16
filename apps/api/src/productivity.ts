/** Per-day completion counts for the productivity chart, plus the streak. */
export interface DayCount {
  /** Calendar date as "YYYY-MM-DD". */
  date: string;
  completed: number;
}

export interface ProductivityStats {
  days: DayCount[];
  /** Consecutive days with at least one completion, ending today (or
   *  yesterday when today has no completion yet). */
  streak: number;
  totalCompleted: number;
}

/** Options for stats(): the client's local "today" and timezone. The
 *  server runs in UTC, so without them a completion at 22:00 in
 *  America/Sao_Paulo (01:00 UTC) would land on the wrong day. */
export interface StatsOptions {
  /** The client's local date as "YYYY-MM-DD". */
  today?: string;
  /** The client's IANA timezone, e.g. "America/Sao_Paulo". */
  timeZone?: string;
}

/** "YYYY-MM-DD" for an ISO timestamp in the given IANA timezone. */
export function localDateInTimeZone(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(iso));
}

/** True when the string names a timezone Intl understands. */
export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

/** "2026-12-10" shifted by n days. Handles month and year rollover. */
export function addDays(date: string, n: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const d = new Date(Date.UTC(year, month - 1, day + n));
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${dd}`;
}

/** The last n calendar dates ending today, oldest first. */
export function lastNDays(n: number, today: string): string[] {
  const days: string[] = [];
  for (let i = n - 1; i >= 0; i--) days.push(addDays(today, -i));
  return days;
}

/**
 * Consecutive days with at least one completion. Counts back from today;
 * when today has no completion yet it counts back from yesterday, so one
 * quiet morning does not reset the streak.
 */
export function computeStreak(completedDates: string[], today: string): number {
  const done = new Set(completedDates);
  let cursor = today;
  if (!done.has(cursor)) cursor = addDays(cursor, -1);
  let streak = 0;
  while (done.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** Fills a per-day count map into a full last-n-days series (zeros included). */
export function buildDaySeries(counts: Map<string, number>, n: number, today: string): DayCount[] {
  return lastNDays(n, today).map((date) => ({ date, completed: counts.get(date) ?? 0 }));
}
