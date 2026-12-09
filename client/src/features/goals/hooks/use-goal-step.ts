"use client";

import { useCallback, useEffect } from "react";
import { useFormContext } from "react-hook-form";
import { getCookie, setCookie } from "@/lib/cookie";
import { STEP_FIELDS, STEP_KEY } from "../constants";
import { goalAddSchema, type GoalField, type GoalFormInput } from "../schemas";

/** True when the schema finds no problem in any of `fields`. Shows nothing. */
export function fieldsAreValid(values: GoalFormInput, fields: readonly GoalField[]): boolean {
  const result = goalAddSchema.safeParse(values);
  if (result.success) return true;
  return !result.error.issues.some((issue) => fields.includes(issue.path[0] as GoalField));
}

/** The furthest step the page lets the user open (the cookie it reads). */
const furthestStep = () => parseInt(getCookie(STEP_KEY) || "0", 10) || 0;

/**
 * Validation and navigation shared by every step of the add-goal form.
 *
 * While the step's fields are valid, the furthest reachable step (cookie
 * read by the page) is at least the next one; when they are not, it falls
 * back to this step. This check is silent: errors only show once the user
 * presses Next, not as soon as an empty step opens.
 */
export function useGoalStep(index: number, setIndex: (i: number) => void) {
  const { trigger, subscribe, getValues } = useFormContext<GoalFormInput>();
  const fields = STEP_FIELDS[index];

  useEffect(() => {
    if (fields.length === 0) return;

    const recordProgress = () => {
      const isValid = fieldsAreValid(getValues(), fields);
      setCookie(STEP_KEY, String(isValid ? Math.max(index + 1, furthestStep()) : index));
    };

    recordProgress();
    return subscribe({
      formState: { values: true },
      callback: recordProgress,
    });
  }, [fields, index, getValues, subscribe]);

  const goNext = useCallback(async () => {
    if (!(await trigger([...fields]))) return;
    // Record the progress before navigating: the page sends anyone who asks
    // for a step past the cookie back to it, so it must already allow this one.
    setCookie(STEP_KEY, String(Math.max(index + 1, furthestStep())));
    setIndex(index + 1);
  }, [fields, index, setIndex, trigger]);

  const goPrev = useCallback(() => setIndex(index - 1), [index, setIndex]);

  return { goNext, goPrev };
}
