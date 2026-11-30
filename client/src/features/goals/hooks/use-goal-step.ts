"use client";

import { useCallback, useEffect } from "react";
import { useFormContext } from "react-hook-form";
import { getCookie, setCookie } from "@/lib/cookie";
import { STEP_FIELDS, STEP_KEY } from "../constants";
import type { GoalFormInput } from "../schemas";

/**
 * Validation and navigation shared by every step of the add-goal form.
 *
 * While the step's fields are valid, the furthest reachable step (cookie
 * read by the page) is at least the next one; when they are not, it falls
 * back to this step.
 */
export function useGoalStep(index: number, setIndex: (i: number) => void) {
  const { trigger, subscribe } = useFormContext<GoalFormInput>();
  const fields = STEP_FIELDS[index];

  useEffect(() => {
    if (fields.length === 0) return;

    const recordProgress = async () => {
      const isValid = await trigger([...fields]);
      const lastStep = parseInt(getCookie(STEP_KEY) || "0") || 0;
      setCookie(STEP_KEY, String(isValid ? Math.max(index + 1, lastStep) : index));
    };

    recordProgress();
    return subscribe({
      name: [...fields],
      formState: { values: true },
      callback: recordProgress,
    });
  }, [fields, index, trigger, subscribe]);

  const goNext = useCallback(async () => {
    if (await trigger([...fields])) setIndex(index + 1);
  }, [fields, index, setIndex, trigger]);

  const goPrev = useCallback(() => setIndex(index - 1), [index, setIndex]);

  return { goNext, goPrev };
}
