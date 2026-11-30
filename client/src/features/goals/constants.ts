import type { GoalField, GoalFormInput } from "./schemas";

export const STORAGE_KEY = "goal_form_progress" as const;
export const STEP_KEY = "most_recent_step" as const;

/** Fields each step validates, in the order the steps are shown. */
export const STEP_FIELDS: readonly (readonly GoalField[])[] = [
  ["description"],
  ["start_date", "deadline"],
  ["frequency", "frequency_value", "list_dates"],
  ["milestones"],
  [], // summary
];

export const NUM_STEP = STEP_FIELDS.length;

export const DEFAULT_GOAL_VALUES: GoalFormInput = {
  description: "",
  start_date: new Date(),
  deadline: new Date(),
  frequency: "daily",
  frequency_value: undefined,
  list_dates: [],
  min_session_duration: 30,
  milestones: [],
};
