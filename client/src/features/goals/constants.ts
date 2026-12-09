import type { GoalField, GoalFormInput } from "./schemas";

export const STORAGE_KEY = "goal_form_progress" as const;
export const STEP_KEY = "most_recent_step" as const;

/** The steps in the order they are shown, with the fields each one validates. */
export const STEPS: readonly { title: string; fields: readonly GoalField[] }[] = [
  { title: "Your goal", fields: ["description"] },
  { title: "Dates", fields: ["start_date", "deadline"] },
  { title: "Rhythm", fields: ["frequency", "frequency_value", "list_dates"] },
  { title: "Milestones", fields: ["milestones"] },
  // After milestones, as in server/flows/add_goals.md.
  { title: "Sessions", fields: ["min_session_duration"] },
  { title: "Summary", fields: [] },
];

/** Fields each step validates, in the order the steps are shown. */
export const STEP_FIELDS: readonly (readonly GoalField[])[] = STEPS.map((s) => s.fields);

export const NUM_STEP = STEPS.length;

/** Shortest and longest session a goal may ask for, in minutes. */
export const MIN_SESSION_MINUTES = 5;
export const MAX_SESSION_MINUTES = 8 * 60;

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
