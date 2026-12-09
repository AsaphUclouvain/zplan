"use client";

import { Controller, useFormContext } from "react-hook-form";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { useGoalStep } from "../hooks/use-goal-step";
import type { GoalFormInput } from "../schemas";
import { DatePicker } from "./date-picker";
import { StepNavigation } from "./step-navigation";

const INDEX = 1;

const DATE_FIELDS = [
  { name: "start_date", label: "Start Date", placeholder: "Select start date" },
  { name: "deadline", label: "Deadline", placeholder: "Select deadline" },
] as const;

export function GoalWindow({ setIndex }: { setIndex: (i: number) => void }) {
  const { control } = useFormContext<GoalFormInput>();
  const { goNext, goPrev } = useGoalStep(INDEX, setIndex);

  return (
    <div className="space-y-6">
      {DATE_FIELDS.map(({ name, label, placeholder }) => (
        <Controller
          key={name}
          name={name}
          control={control}
          render={({ field, fieldState }) => (
            <FieldGroup>
              <Field>
                <FieldLabel>{label}</FieldLabel>
                <DatePicker
                  value={field.value as Date | string | undefined}
                  onChange={field.onChange}
                  placeholder={placeholder}
                  className="w-[212px] justify-between"
                />
                {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
              </Field>
            </FieldGroup>
          )}
        />
      ))}
      <StepNavigation onPrev={goPrev} onNext={goNext} />
    </div>
  );
}
