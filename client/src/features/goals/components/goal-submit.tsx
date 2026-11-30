"use client";

import { StepNavigation } from "./step-navigation";

const INDEX = 4;

export function GoalSubmit({
  setIndex,
  isPending,
}: {
  setIndex: (i: number) => void;
  isPending: boolean;
}) {
  return (
    <div className="space-y-6">
      <div>Everything is Ok. Let&apos;s do a summary of your goal</div>
      <div>...Sumary here</div>
      <StepNavigation onPrev={() => setIndex(INDEX - 1)} isPending={isPending} />
    </div>
  );
}
