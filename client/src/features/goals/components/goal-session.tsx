"use client";

import { Controller, useFormContext } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { MAX_SESSION_MINUTES, MIN_SESSION_MINUTES } from "../constants";
import { useGoalStep } from "../hooks/use-goal-step";
import type { GoalFormInput } from "../schemas";
import { formatMinutes } from "../format";
import { StepNavigation } from "./step-navigation";

const INDEX = 4;

/** Common session lengths, in minutes. */
const PRESETS = [15, 25, 30, 45, 60, 90, 120];

/** Step: the shortest session worth booking for this goal. */
export function GoalSession({ setIndex }: { setIndex: (i: number) => void }) {
  const { control } = useFormContext<GoalFormInput>();
  const { goNext, goPrev } = useGoalStep(INDEX, setIndex);

  return (
    <div className="space-y-6">
      <Controller
        name="min_session_duration"
        control={control}
        render={({ field, fieldState }) => (
          <Field data-invalid={fieldState.invalid}>
            <FieldLabel htmlFor="min-session-duration">How long is one work session, at least?</FieldLabel>
            <FieldDescription>
              Z Plan won&apos;t book a session for this goal shorter than this.
            </FieldDescription>

            <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Session length">
              {PRESETS.map((minutes) => {
                const selected = field.value === minutes;
                return (
                  <Button
                    key={minutes}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    variant={selected ? "primary" : "outline"}
                    className={cn("h-10", !selected && "text-muted-foreground")}
                    onClick={() => field.onChange(minutes)}
                  >
                    {formatMinutes(minutes)}
                  </Button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 pt-2">
              <Input
                id="min-session-duration"
                type="number"
                inputMode="numeric"
                min={MIN_SESSION_MINUTES}
                max={MAX_SESSION_MINUTES}
                step={5}
                className="w-28"
                name={field.name}
                ref={field.ref}
                onBlur={field.onBlur}
                value={field.value ?? ""}
                aria-invalid={fieldState.invalid}
                onChange={(e) =>
                  field.onChange(Number.isNaN(e.target.valueAsNumber) ? undefined : e.target.valueAsNumber)
                }
              />
              <span className="text-sm text-muted-foreground">minutes</span>
            </div>
            {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
          </Field>
        )}
      />

      <StepNavigation onPrev={goPrev} onNext={goNext} />
    </div>
  );
}
