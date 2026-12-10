import { addDays, addMonths } from "../../lib/dates";

/**
 * Which days a goal plans a session on, from its start date and its rhythm.
 * The client twin of server/app/services/recurrence.py (D30): the n-th day is
 * counted from the start date, never from the previous day. Both sides are
 * checked against shared/recurrence-cases.json (`npm run test:recurrence`).
 */

export type RepeatingFrequency = "daily" | "weekly" | "monthly" | "n_days";

const DAY_STEP = { daily: 1, weekly: 7 } as const;

/**
 * Every planned day d with day(start) <= d <= day(deadline), in order, at local midnight.
 * Pre: frequencyValue >= 1 when frequency is n_days (the form checks it; without one, only the start is planned).
 */
export function occurrenceDates(
  start: Date,
  deadline: Date,
  frequency: RepeatingFrequency,
  frequencyValue?: number
): Date[] {
  const first = new Date(start);
  first.setHours(0, 0, 0, 0);
  const end = new Date(deadline).setHours(0, 0, 0, 0);

  let nth: (n: number) => Date;
  if (frequency === "monthly") {
    nth = (n) => addMonths(first, n);
  } else {
    const step = frequency === "n_days" ? frequencyValue : DAY_STEP[frequency];
    if (!step || step < 1) return first.getTime() <= end ? [first] : [];
    nth = (n) => addDays(first, step * n);
  }

  const days: Date[] = [];
  for (let n = 0, day = nth(0); day.getTime() <= end; n += 1, day = nth(n)) {
    days.push(day);
  }
  return days;
}
