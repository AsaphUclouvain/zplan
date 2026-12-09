import { format } from "date-fns";
import type { Frequency } from "./schemas";

/** 45 → "45 min", 60 → "1 h", 90 → "1 h 30". */
export function formatMinutes(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, "0")}`;
}

export function formatDay(value: unknown): string {
  if (!(value instanceof Date) && typeof value !== "string") return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : format(date, "EEE d MMM yyyy");
}

export function describeFrequency(
  frequency: Frequency,
  frequencyValue?: number,
  listDates?: unknown[],
): string {
  switch (frequency) {
    case "daily":
      return "Every day";
    case "weekly":
      return "Every week";
    case "monthly":
      return "Every month";
    case "n_days":
      return frequencyValue === 1 ? "Every day" : `Every ${frequencyValue ?? "?"} days`;
    case "irregular": {
      const n = listDates?.length ?? 0;
      return `On ${n} chosen ${n === 1 ? "day" : "days"}`;
    }
  }
}
