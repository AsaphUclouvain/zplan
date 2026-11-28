export const STORAGE_KEY = "goal_form_progress" as const;
export const STEP_KEY = "most_recent_step" as const;
export const NUM_STEP = 5;

export const steps_wall = {
  0: [],
  1: ["description"],
  2: ["start_date", "deadline"],
  3: ["frequency", "frequency_value", "list_dates"],
  4: ["milestones"]
} as const;
