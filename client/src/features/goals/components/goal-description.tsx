"use client";

import { Controller, useFormContext } from "react-hook-form";
import { Field, FieldError, FieldGroup, FieldLabel, FieldSet } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { useGoalStep } from "../hooks/use-goal-step";
import type { GoalFormInput } from "../schemas";
import { StepNavigation } from "./step-navigation";

const INDEX = 0;

export function GoalDescription({ setIndex }: { setIndex: (i: number) => void }) {
  const { control } = useFormContext<GoalFormInput>();
  const { goNext } = useGoalStep(INDEX, setIndex);

  return (
    <div className="space-y-4">
      <Controller
        name="description"
        control={control}
        render={({ field, fieldState }) => (
          <FieldGroup>
            <FieldSet>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="goal-description">Describe your goal in a few words</FieldLabel>
                  <Textarea
                    {...field}
                    id="goal-description"
                    placeholder="e.g. Finish the NeetCode 150 list"
                    aria-invalid={fieldState.invalid}
                    className="resize-none"
                  />
                  {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
                </Field>
              </FieldGroup>
            </FieldSet>
          </FieldGroup>
        )}
      />
      <StepNavigation onNext={goNext} />
    </div>
  );
}
