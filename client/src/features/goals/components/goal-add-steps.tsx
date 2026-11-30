"use client";

import { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useAddGoal } from "../api/use-add-goal";
import { DEFAULT_GOAL_VALUES, NUM_STEP, STEP_FIELDS, STORAGE_KEY } from "../constants";
import { goalAddSchema, type GoalFormInput, type GoalFormValues } from "../schemas";
import { GoalDescription } from "./goal-description";
import { GoalFrequency } from "./goal-frequency";
import { GoalMilestone } from "./goal-milestone";
import { GoalSubmit } from "./goal-submit";
import { GoalWindow } from "./goal-window";

const getSavedData = (): GoalFormInput | null => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
};

/** The calendar day the user picked, sent as UTC midnight. */
const toUtcDay = (d: Date) => new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));

const toPayload = (values: GoalFormValues): GoalFormValues => ({
  ...values,
  start_date: toUtcDay(values.start_date),
  deadline: toUtcDay(values.deadline),
  list_dates: values.list_dates?.map(toUtcDay),
  milestones: values.milestones?.map((m) => ({ ...m, target_date: toUtcDay(m.target_date) })),
});

export function GoalStepsSetting({ index }: { index: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Read once: later renders must not reset the form to stale saved data.
  const [defaultValues] = useState(() => getSavedData() ?? DEFAULT_GOAL_VALUES);

  const form = useForm<GoalFormInput, unknown, GoalFormValues>({
    resolver: zodResolver(goalAddSchema),
    defaultValues,
    mode: "onChange",
  });

  // Keep the draft in localStorage so a reload resumes where the user was.
  useEffect(() => {
    return form.subscribe({
      formState: { values: true },
      callback: ({ values }) => localStorage.setItem(STORAGE_KEY, JSON.stringify(values)),
    });
  }, [form]);

  const { mutate, isPending } = useAddGoal();

  const setIndex = useCallback(
    (newIndex: number) => {
      const params = new URLSearchParams(searchParams.toString());
      params.set("step", newIndex.toString());
      router.push(`${pathname}?${params.toString()}`);
    },
    [pathname, router, searchParams],
  );

  const onSubmit = async (values: GoalFormValues) => {
    // Send the user back to the first step whose fields are invalid.
    for (let step = 0; step < NUM_STEP; step++) {
      if (!(await form.trigger([...STEP_FIELDS[step]]))) {
        setIndex(step);
        return;
      }
    }
    mutate(toPayload(values));
  };

  const steps = [
    <GoalDescription key="description" setIndex={setIndex} />,
    <GoalWindow key="window" setIndex={setIndex} />,
    <GoalFrequency key="frequency" setIndex={setIndex} />,
    <GoalMilestone key="milestones" setIndex={setIndex} />,
    <GoalSubmit key="submit" setIndex={setIndex} isPending={isPending} />,
  ];

  return (
    <div className="w-full max-w-md">
      <FormProvider {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>{steps[index]}</form>
      </FormProvider>
    </div>
  );
}
