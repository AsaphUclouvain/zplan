"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { FormProvider, useForm, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { setCookie } from "@/lib/cookie";
import { cn } from "@/lib/utils";
import { useAddGoal } from "../api/use-add-goal";
import { DEFAULT_GOAL_VALUES, NUM_STEP, STEP_FIELDS, STEP_KEY, STEPS, STORAGE_KEY } from "../constants";
import { goalAddSchema, type GoalField, type GoalFormInput, type GoalFormValues } from "../schemas";
import { CancelGoalDialog } from "./cancel-goal-dialog";
import { GoalDescription } from "./goal-description";
import { GoalFrequency } from "./goal-frequency";
import { GoalMilestone } from "./goal-milestone";
import { GoalSession } from "./goal-session";
import { GoalSubmit } from "./goal-submit";
import { GoalWindow } from "./goal-window";
import { CancelGoalContext } from "./step-navigation";

/** The saved draft over the defaults, so a draft saved before a field existed still has it. */
const getSavedData = (): GoalFormInput => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? { ...DEFAULT_GOAL_VALUES, ...JSON.parse(saved) } : DEFAULT_GOAL_VALUES;
  } catch {
    return DEFAULT_GOAL_VALUES;
  }
};

/** Throws the draft away: the saved values and how far the user got. */
export const clearGoalDraft = () => {
  localStorage.removeItem(STORAGE_KEY);
  setCookie(STEP_KEY, "0");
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

// False on the server and during hydration, true afterwards. The draft lives
// in localStorage, which the server can't read, so the form waits for the
// browser rather than rendering defaults and then swapping in the draft.
const noop = () => () => {};
const useIsClient = () => useSyncExternalStore(noop, () => true, () => false);

function StepHeader({ index }: { index: number }) {
  return (
    <div className="mb-6 space-y-3">
      <div className="flex items-baseline justify-between">
        <h1 className="text-xl font-semibold">{STEPS[index].title}</h1>
        <span className="text-xs text-muted-foreground">
          Step {index + 1} of {NUM_STEP}
        </span>
      </div>
      <div className="flex gap-1.5" aria-hidden>
        {STEPS.map((step, i) => (
          <span
            key={step.title}
            className={cn("h-1.5 flex-1 rounded-full", i <= index ? "bg-primary" : "bg-muted")}
          />
        ))}
      </div>
    </div>
  );
}

function GoalForm({ index }: { index: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [cancelOpen, setCancelOpen] = useState(false);

  // Read once: later renders must not reset the form to stale saved data.
  const [defaultValues] = useState(getSavedData);

  const form = useForm<GoalFormInput, unknown, GoalFormValues>({
    resolver: zodResolver(goalAddSchema),
    defaultValues,
    // A field is checked as the user edits it; an untouched empty step shows
    // nothing until Next (useGoalStep's progress check is silent).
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

  const onSubmit = (values: GoalFormValues) =>
    mutate(toPayload(values), { onSuccess: clearGoalDraft });

  // handleSubmit only calls onSubmit when the whole form is valid. Otherwise
  // open the first step with a problem, where its message shows.
  const onInvalid = (errors: FieldErrors<GoalFormInput>) => {
    const bad = Object.keys(errors) as GoalField[];
    const step = STEP_FIELDS.findIndex((fields) => fields.some((f) => bad.includes(f)));
    if (step >= 0 && step !== index) setIndex(step);
  };

  const onCancel = () => {
    clearGoalDraft();
    setCancelOpen(false);
    router.push("/goals");
  };

  const steps = [
    <GoalDescription key="description" setIndex={setIndex} />,
    <GoalWindow key="window" setIndex={setIndex} />,
    <GoalFrequency key="frequency" setIndex={setIndex} />,
    <GoalMilestone key="milestones" setIndex={setIndex} />,
    <GoalSession key="session" setIndex={setIndex} />,
    <GoalSubmit key="submit" setIndex={setIndex} isPending={isPending} />,
  ];

  return (
    <CancelGoalContext.Provider value={() => setCancelOpen(true)}>
      <StepHeader index={index} />
      <FormProvider {...form}>
        <form
          noValidate
          onSubmit={(e) => {
            // Enter in a field of an earlier step must not create the goal.
            if (index !== NUM_STEP - 1) return e.preventDefault();
            return form.handleSubmit(onSubmit, onInvalid)(e);
          }}
        >
          {steps[index]}
        </form>
      </FormProvider>
      <CancelGoalDialog open={cancelOpen} onOpenChange={setCancelOpen} onConfirm={onCancel} />
    </CancelGoalContext.Provider>
  );
}

export function GoalStepsSetting({ index }: { index: number }) {
  const isClient = useIsClient();
  return <div className="w-full max-w-md px-4 sm:px-0">{isClient && <GoalForm index={index} />}</div>;
}
