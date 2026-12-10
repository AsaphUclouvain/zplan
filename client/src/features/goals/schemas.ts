import { z } from "zod";
import { addDays, addMonths } from "@/lib/dates";
import { MAX_SESSION_MINUTES, MIN_SESSION_MINUTES } from "./constants";

/** Midnight of the same local day, as a timestamp. */
const dayOf = (d: Date): number => new Date(d).setHours(0, 0, 0, 0);

const DAY_STEP = { daily: 1, weekly: 7 } as const;

export const FREQUENCIES = ["daily", "weekly", "monthly", "n_days", "irregular"] as const;
export type Frequency = (typeof FREQUENCIES)[number];

/** True when some work day d satisfies day(from) <= d < day(to). */
export function hasAtLeastOneWorkDayBetween(from: Date, to: Date, workDays: Set<number>): boolean {
  const end = dayOf(to);
  for (const day = new Date(dayOf(from)); day.getTime() < end; day.setDate(day.getDate() + 1)) {
    if (workDays.has(day.getTime())) return true;
  }
  return false;
}

export const milestoneSchema = z.object({
  description: z.string().trim().min(1, "Describe this milestone").max(500, "Keep it under 500 characters"),
  target_date: z.coerce.date({ error: "Pick a target date" }),
});

const goalFields = z.object({
  description: z
    .string()
    .trim()
    .min(1, "Describe your goal")
    .max(500, "Keep it under 500 characters"),
  start_date: z.coerce.date({ error: "Pick a start date" }),
  deadline: z.coerce.date({ error: "Pick a deadline" }),
  frequency: z.enum(FREQUENCIES, { error: "Pick a rhythm" }),
  frequency_value: z
    .number({ error: "Enter a number of days" })
    .int("Use a whole number of days")
    .min(1, "At least every 1 day")
    .optional(),
  list_dates: z.array(z.coerce.date()).optional(),
  min_session_duration: z
    .number({ error: "Choose how long a session lasts" })
    .int("Use whole minutes")
    .min(MIN_SESSION_MINUTES, `A session lasts at least ${MIN_SESSION_MINUTES} minutes`)
    .max(MAX_SESSION_MINUTES, `A session lasts at most ${MAX_SESSION_MINUTES / 60} hours`),
  milestones: z.array(milestoneSchema).optional(),
});

type GoalValues = z.output<typeof goalFields>;

/**
 * Every day (as a midnight timestamp) on which the goal plans a session.
 * Mirrors server/app/services/recurrence.py: the n-th day is counted from
 * the start date, never from the previous one (D30).
 */
function workDaysOf(data: GoalValues): Set<number> {
  const start = new Date(dayOf(data.start_date));
  const days = new Set([start.getTime()]);
  if (data.frequency === "irregular") {
    data.list_dates?.forEach((d) => days.add(dayOf(d)));
    return days;
  }
  const frequency = data.frequency;
  const nth =
    frequency === "monthly"
      ? (n: number) => addMonths(start, n)
      : (n: number) => addDays(start, n * (frequency === "n_days" ? data.frequency_value || 1 : DAY_STEP[frequency]));
  const end = dayOf(data.deadline);
  for (let n = 1, d = nth(1); d.getTime() <= end; n += 1, d = nth(n)) {
    days.add(d.getTime());
  }
  return days;
}

function checkListDates(data: GoalValues, ctx: z.RefinementCtx) {
  if (data.frequency !== "irregular" || !data.list_dates) return;
  const start = dayOf(data.start_date);
  const end = dayOf(data.deadline);
  data.list_dates.forEach((date, index) => {
    const day = dayOf(date);
    if (day < start || day > end) {
      ctx.addIssue({
        code: "custom",
        message: "Every day must be between the start date and the deadline",
        path: ["list_dates", index],
      });
    }
  });
}

function checkMilestones(data: GoalValues, ctx: z.RefinementCtx) {
  if (!data.milestones?.length) return;

  const start = dayOf(data.start_date);
  const end = dayOf(data.deadline);
  const workDays = workDaysOf(data);

  // The start date heads the timeline (index -1), then milestones by date.
  const timeline = [
    { target_date: data.start_date, index: -1 },
    ...data.milestones.map((m, index) => ({ target_date: m.target_date, index })),
  ].sort((a, b) => a.target_date.getTime() - b.target_date.getTime());

  timeline.forEach((point, i) => {
    const next = timeline[i + 1];
    if (next && !hasAtLeastOneWorkDayBetween(point.target_date, next.target_date, workDays)) {
      ctx.addIssue({
        code: "custom",
        message:
          point.index === -1
            ? "Must have at least 1 work day after the Start Date"
            : "Must have at least 1 work day between milestones",
        path: ["milestones", next.index, "target_date"],
      });
    }

    const time = point.target_date.getTime();
    if (point.index !== -1 && (time < start || time > end)) {
      ctx.addIssue({
        code: "custom",
        message: "Must be between the start date and the deadline",
        path: ["milestones", point.index, "target_date"],
      });
    }
  });
}

export const goalAddSchema = goalFields
  .refine((data) => dayOf(data.start_date) >= dayOf(new Date()), {
    message: "Start date can't be in the past",
    path: ["start_date"],
  })
  .refine((data) => data.start_date <= data.deadline, {
    message: "The deadline can't be before the start date",
    path: ["deadline"],
  })
  .refine((data) => data.frequency !== "irregular" || (data.list_dates?.length ?? 0) > 0, {
    message: "Pick at least one day",
    path: ["list_dates"],
  })
  .refine((data) => data.frequency !== "n_days" || Boolean(data.frequency_value), {
    message: "Enter a number of days",
    path: ["frequency_value"],
  })
  .superRefine(checkListDates)
  .superRefine(checkMilestones);

export type GoalFormInput = z.input<typeof goalAddSchema>;
export type GoalFormValues = z.output<typeof goalAddSchema>;
export type GoalField = keyof GoalFormInput;
