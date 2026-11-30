"use client";

import { CalendarIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { Controller, useFieldArray, useFormContext } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useGoalStep } from "../hooks/use-goal-step";
import type { GoalFormInput } from "../schemas";
import { DatePicker } from "./date-picker";
import { StepNavigation } from "./step-navigation";

const INDEX = 3;

function FieldMessage({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-xs font-medium text-destructive">{message}</p>;
}

function MilestoneRow({ index, onRemove }: { index: number; onRemove: () => void }) {
  const { control } = useFormContext<GoalFormInput>();
  return (
    <div className="relative grid gap-4 rounded-lg border p-4 shadow-sm bg-card md:grid-cols-[1fr_200px_auto]">
      <Controller
        name={`milestones.${index}.description`}
        control={control}
        render={({ field, fieldState }) => (
          <div className="space-y-1.5">
            <Label htmlFor={`milestones.${index}.description`}>
              Milestone {index + 1} Description
            </Label>
            <Input
              id={`milestones.${index}.description`}
              placeholder="e.g. Complete chapter 1 review"
              {...field}
            />
            <FieldMessage message={fieldState.error?.message} />
          </div>
        )}
      />

      <Controller
        name={`milestones.${index}.target_date`}
        control={control}
        render={({ field, fieldState }) => (
          <div className="space-y-1.5">
            <Label>Target Date</Label>
            <DatePicker
              value={field.value as Date | string | undefined}
              onChange={field.onChange}
              dateFormat="PP"
              icon={<CalendarIcon className="mr-2 h-4 w-4" />}
              className="w-full justify-start"
            />
            <FieldMessage message={fieldState.error?.message} />
          </div>
        )}
      />

      <div className="flex items-end pb-0.5">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onRemove}
          className="text-muted-foreground hover:text-destructive"
        >
          <Trash2Icon className="h-4 w-4" />
          <span className="sr-only">Remove milestone</span>
        </Button>
      </div>
    </div>
  );
}

export function GoalMilestone({ setIndex }: { setIndex: (i: number) => void }) {
  const { control } = useFormContext<GoalFormInput>();
  const { goNext, goPrev } = useGoalStep(INDEX, setIndex);
  const { fields, append, remove } = useFieldArray({ control, name: "milestones" });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-medium">Goal Milestones</h3>
          <p className="text-sm text-muted-foreground">
            Add milestones to break down your goal into manageable steps.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => append({ description: "", target_date: new Date() })}
          className="flex items-center gap-1.5"
        >
          <PlusIcon className="h-4 w-4" />
          Add Milestone
        </Button>
      </div>

      {fields.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
          No milestones added yet. Click &quot;Add Milestone&quot; to create one.
        </div>
      ) : (
        <div className="space-y-4">
          {fields.map((item, index) => (
            <MilestoneRow key={item.id} index={index} onRemove={() => remove(index)} />
          ))}
        </div>
      )}
      <StepNavigation onPrev={goPrev} onNext={goNext} />
    </div>
  );
}
