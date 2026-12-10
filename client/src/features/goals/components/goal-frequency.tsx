"use client";

import { Fragment, type ReactNode } from "react";
import { format } from "date-fns";
import { ChevronDownIcon } from "lucide-react";
import { Controller, useFormContext } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useGoalStep } from "../hooks/use-goal-step";
import type { Frequency, GoalFormInput } from "../schemas";
import { StepNavigation } from "./step-navigation";

const INDEX = 2;

const FREQUENCY_OPTIONS: { value: Frequency; title: string; description: string }[] = [
  { value: "daily", title: "Daily", description: "You commit to a daily paced schedule" },
  { value: "weekly", title: "Weekly", description: "You work every week to reach your goal" },
  { value: "monthly", title: "Monthly", description: "No pressure, one session per month" },
  { value: "n_days", title: "N days", description: "Set your own pace in days" },
  { value: "irregular", title: "Irregular", description: "Choose your specific day of work" },
];

interface GoalFrequencyCardProps {
  title: string;
  description: string;
  isSelected: boolean;
  onClick: () => void;
}

/** A clickable frequency option, highlighted when selected. */
export function GoalFrequencyCard({ title, description, isSelected, onClick }: GoalFrequencyCardProps) {
  return (
    <Card
      onClick={onClick}
      className={cn(
        "w-full cursor-pointer gap-0 py-3 transition-[border-color,background-color,box-shadow]",
        isSelected
          ? "border-primary bg-primary-soft shadow-[0_0_0_3px_color-mix(in_oklch,var(--primary)_14%,transparent)]"
          : "hover:border-border-strong",
      )}
    >
      <CardHeader className="flex items-center gap-3 px-3.5">
        <span
          className={cn(
            "flex size-4 shrink-0 items-center justify-center rounded-full border-[1.5px]",
            isSelected ? "border-primary" : "border-border-strong"
          )}
          aria-hidden
        >
          {isSelected && <span className="size-2 rounded-full bg-primary" />}
        </span>
        <div className="min-w-0">
          <CardTitle className="text-[13px]">{title}</CardTitle>
          <CardDescription className="text-xs">{description}</CardDescription>
        </div>
      </CardHeader>
    </Card>
  );
}

function FrequencyDetail({ children }: { children: ReactNode }) {
  return <div className="rounded-lg bg-muted/60 p-3 my-1">{children}</div>;
}

function FieldMessage({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-xs font-medium text-destructive">{message}</p>;
}

function EveryNDaysInput() {
  const { control } = useFormContext<GoalFormInput>();
  return (
    <Controller
      name="frequency_value"
      control={control}
      render={({ field, fieldState }) => (
        <div className="space-y-2">
          <Label htmlFor="frequency_value">Every how many days?</Label>
          <Input
            id="frequency_value"
            type="number"
            min={1}
            placeholder="e.g. 3"
            {...field}
            value={field.value ?? ""}
            // An empty box is "no value", not "": a stray "" would fail the
            // number check and block Next even after switching to another rhythm.
            onChange={(e) => field.onChange(Number.isNaN(e.target.valueAsNumber) ? undefined : e.target.valueAsNumber)}
          />
          <FieldMessage message={fieldState.error?.message} />
        </div>
      )}
    />
  );
}

function IrregularDatesPicker() {
  const { control } = useFormContext<GoalFormInput>();
  return (
    <Controller
      name="list_dates"
      control={control}
      render={({ field, fieldState }) => {
        const dates = (field.value ?? []).map((d) => new Date(d as Date | string));
        return (
          <div className="space-y-2">
            <Label>Select specific dates</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="outline" className="w-full justify-between text-left font-normal">
                  {dates.length > 0 ? `${dates.length} date(s) selected` : "Pick dates"}
                  <ChevronDownIcon className="ml-2 h-4 w-4 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar mode="multiple" selected={dates} onSelect={field.onChange} />
              </PopoverContent>
            </Popover>

            {dates.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {dates.map((date, index) => (
                  <span
                    key={index}
                    className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-primary/10 text-primary"
                  >
                    {format(date, "PP")}
                  </span>
                ))}
              </div>
            )}
            <FieldMessage
              message={
                fieldState.error?.message ??
                (Array.isArray(fieldState.error)
                  ? fieldState.error.find((e) => e?.message)?.message
                  : undefined)
              }
            />
          </div>
        );
      }}
    />
  );
}

const FREQUENCY_DETAIL: Partial<Record<Frequency, () => ReactNode>> = {
  n_days: EveryNDaysInput,
  irregular: IrregularDatesPicker,
};

export function GoalFrequency({ setIndex }: { setIndex: (i: number) => void }) {
  const { control } = useFormContext<GoalFormInput>();
  const { goNext, goPrev } = useGoalStep(INDEX, setIndex);

  return (
    <div className="space-y-6">
      <Controller
        name="frequency"
        control={control}
        render={({ field }) => (
          <div className="grid gap-3">
            {FREQUENCY_OPTIONS.map((option) => {
              const isSelected = field.value === option.value;
              const Detail = FREQUENCY_DETAIL[option.value];
              return (
                <Fragment key={option.value}>
                  <GoalFrequencyCard
                    title={option.title}
                    description={option.description}
                    isSelected={isSelected}
                    onClick={() => field.onChange(option.value)}
                  />
                  {isSelected && Detail && (
                    <FrequencyDetail>
                      <Detail />
                    </FrequencyDetail>
                  )}
                </Fragment>
              );
            })}
          </div>
        )}
      />
      <StepNavigation onPrev={goPrev} onNext={goNext} />
    </div>
  );
}
