import { z } from "zod";

export function hasAtLeastOneWorkDayBetween(d1: Date, d2: Date, work_days: Set<string>): boolean {
  const start = new Date(d1);
  const end = new Date(d2);

  start.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);

  if (end < start) return false;
  const current = new Date(start);
  current.setHours(0,0,0,0);

  while (current < end) {
    if (work_days.has(current.getTime().toString()))
      return true;
    current.setDate(current.getDate() + 1);
  }

  return false;
}

export const milestoneSchema = z.object({
  description: z.string().min(1, "Description is required"),
  target_date: z.coerce.date({ error: "Target date is required" }),
});

export const goalAddSchema = z
  .object({
    description: z.string().min(1, "La description est requise"),
    start_date: z.coerce.date({ error: "start date is required" }),
    deadline: z.coerce.date({ error: "deadline is required" }),
    frequency: z.enum(["daily", "weekly", "monthly", "n_days", "irregular"]),
    frequency_value: z.number().min(1).optional(),
    list_dates: z.array(z.coerce.date()).optional(),
    min_session_duration: z.number().min(1),
    milestones: z.array(milestoneSchema).optional(),
  })
  .refine((data)=> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const start = new Date(data.start_date);
    start.setHours(0, 0, 0, 0);
    return start >= today;
  }, {
    message: "Start date can't be in the past",
    path: ["start_date"],
  })
  .refine((data) => data.start_date <= data.deadline, {
    message: "Deadline must be higher or equal to start date",
    path: ["deadline"],
  })
  .refine((data) => data.frequency === "irregular" ? (data.list_dates?.length || 0) > 0: true, {
    message: "List of dates cannot be empty for irregular frequency",
    path: ["list_dates"],
  })
  .refine((data) => data.frequency === "n_days" ? Boolean(data.frequency_value) : true, {
      message: "Frequency value is required for n_days frequency",
      path: ["frequency_value"],
  })
  .superRefine((data, ctx)=>{
    if (!data.start_date || !data.deadline || data.frequency !== "irregular" || !data.list_dates)
      return ;
    const start = new Date(data.start_date);
    const end = new Date(data.deadline);

    start.setHours(0, 0, 0, 0);
    end.setHours(0, 0, 0, 0);

    data.list_dates.forEach((day, index) => {
      const day_norm = new Date(day);
      day_norm.setHours(0, 0, 0, 0);
      if (day_norm < start || day_norm > end) {
        ctx.addIssue({
          code: "custom",
          message: "Date from list dates must be between start date and deadline",
          path: ["list_dates", index],
        });
      }
    });
  })
  .superRefine((data, ctx) => {
    if (!data.start_date || !data.milestones || data.milestones.length === 0)
      return;

    const timeline = [
      {
        description: "Start Date",
        target_date: data.start_date,
        isStartDate: true,
        originalIndex: -1,
      },
      ...data.milestones.map((m, index) => ({
        ...m,
        isStartDate: false,
        originalIndex: index,
      })),
    ].sort((a, b) => a.target_date.getTime() - b.target_date.getTime());

    const freq_days = {
      "daily": 1,
      "weekly": 7,
      "monthly": 30,
      "n_days": data.frequency_value || 1,
    }

    const start = new Date(data.start_date);
    const end = new Date(data.deadline);

    start.setHours(0, 0, 0, 0);
    end.setHours(0, 0, 0, 0);

    const work_days = new Set<string>();
    work_days.add(start.getTime().toString());
    if (data.frequency === "irregular"){
      data.list_dates?.forEach((d)=>{
        work_days.add(new Date(d).setHours(0,0,0,0).toString())
      });
    }else{
      let current = new Date(data.start_date);
      while (current <= data.deadline){
        work_days.add(new Date(current).setHours(0, 0, 0, 0).toString());
        current.setDate(current.getDate() + freq_days[data.frequency]);
      }
    }

    for (let i = 0; i < timeline.length; i++) {
      if (i < timeline.length - 1 && 
          !hasAtLeastOneWorkDayBetween(
            timeline[i].target_date,
            timeline[i + 1].target_date,
            work_days)) {
        const errorMessage = timeline[i].isStartDate
          ? "Must have at least 1 work day after the Start Date"
          : "Must have at least 1 work day between milestones";

        ctx.addIssue({
          code: "custom",
          message: errorMessage,
          path: ["milestones", timeline[i + 1].originalIndex, "target_date"]
        });
      }

      if (!timeline[i].isStartDate &&
          (timeline[i].target_date < start ||
           timeline[i].target_date > end)){
        const errorMessage = "Must be betwwen the start date and the deadline";
        ctx.addIssue({
          code: "custom",
          message: errorMessage,
          path: ["milestones", timeline[i].originalIndex, "target_date"],
        });
      }
    }
  });