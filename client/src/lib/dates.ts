/** Local calendar day as YYYY-MM-DD (never toISOString: that is the UTC day). */
export function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addDays(d: Date, n: number): Date {
  const copy = new Date(d);
  copy.setDate(copy.getDate() + n);
  return copy;
}

/**
 * `start` moved `n` calendar months on, at local midnight, clamped to the
 * month's last day: Jan 31 + 1 → Feb 28, Jan 31 + 2 → Mar 31 (D30).
 * Always count from the original start, never from a clamped date.
 */
export function addMonths(start: Date, n: number): Date {
  const year = start.getFullYear();
  const month = start.getMonth() + n;
  const lastDay = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(start.getDate(), lastDay));
}

/** A YYYY-MM-DD key read as that local day at midnight. */
export function fromDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** True when the day key lies in [start, end]; a null end has no limit. */
export function inWindow(day: string, start?: string | null, end?: string | null): boolean {
  if (start && day < start) return false;
  if (end && day > end) return false;
  return true;
}

export function formatShortDay(key: string): string {
  return fromDateKey(key).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `${h} h ${m}` : `${h} h`;
}

export function windowLabel(start?: string | null, end?: string | null): string {
  if (!start) return "";
  return end ? `${formatShortDay(start)} – ${formatShortDay(end)}` : `from ${formatShortDay(start)}`;
}
