import { z } from "zod";

/** Midnight of the same local day, as a timestamp. */
const dayOf = (d: Date): number => new Date(d).setHours(0, 0, 0, 0);

const DAY_STEP = { daily: 1, weekly: 7, monthly: 30 } as const;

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
  description: z.string().min(1, "Description is required"),
  target_date: z.coerce.date({ error: "Target date is required" }),
});

const goalFields = z.object({
  description: z.string().min(1, "La description est requise"),
  start_date: z.coerce.date({ error: "start date is required" }),
  deadline: z.coerce.date({ error: "deadline is required" }),
  frequency: z.enum(FREQUENCIES),
  frequency_value: z.number().min(1).optional(),
  list_dates: z.array(z.coerce.date()).optional(),
  min_session_duration: z.number().min(1),
  milestones: z.array(milestoneSchema).optional(),
});

type GoalValues = z.output<typeof goalFields>;

/** Every day (as a midnight timestamp) on which the goal plans a session. */
function workDaysOf(data: GoalValues): Set<number> {
  const days = new Set([dayOf(data.start_date)]);
  if (data.frequency === "irregular") {
    data.list_dates?.forEach((d) => days.add(dayOf(d)));
    return days;
  }
  const step = data.frequency === "n_days" ? data.frequency_value || 1 : DAY_STEP[data.frequency];
  for (const d = new Date(data.start_date); d <= data.deadline; d.setDate(d.getDate() + step)) {
    days.add(dayOf(d));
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
        message: "Date from list dates must be between start date and deadline",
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
    message: "Deadline must be higher or equal to start date",
    path: ["deadline"],
  })
  .refine((data) => data.frequency !== "irregular" || (data.list_dates?.length ?? 0) > 0, {
    message: "List of dates cannot be empty for irregular frequency",
    path: ["list_dates"],
  })
  .refine((data) => data.frequency !== "n_days" || Boolean(data.frequency_value), {
    message: "Frequency value is required for n_days frequency",
    path: ["frequency_value"],
  })
  .superRefine(checkListDates)
  .superRefine(checkMilestones);

export type GoalFormInput = z.input<typeof goalAddSchema>;
export type GoalFormValues = z.output<typeof goalAddSchema>;
export type GoalField = keyof GoalFormInput;
