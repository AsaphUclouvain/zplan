"use client";

import { useWatch } from "react-hook-form";
import type { GoalFormInput } from "../schemas";
import { describeFrequency, formatDay, formatMinutes } from "../format";
import { STEPS } from "../constants";
import { StepNavigation } from "./step-navigation";

const INDEX = 5;

function Row({ label, children, onEdit }: { label: string; children: React.ReactNode; onEdit: () => void }) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div className="min-w-0">
        <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</dt>
        <dd className="mt-1 text-sm break-words">{children}</dd>
      </div>
      <button
        type="button"
        onClick={onEdit}
        className="shrink-0 text-xs font-medium text-primary underline-offset-4 hover:underline"
      >
        Edit
      </button>
    </div>
  );
}

/** Last step: everything the user entered, each part one tap away from its step. */
export function GoalSubmit({
  setIndex,
  isPending,
}: {
  setIndex: (i: number) => void;
  isPending: boolean;
}) {
  const values = useWatch<GoalFormInput>() as GoalFormInput;
  const stepOf = (title: string) => STEPS.findIndex((s) => s.title === title);
  const milestones = values.milestones ?? [];

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">Check your goal, then create it.</p>

      <dl className="divide-y rounded-lg border bg-card px-4">
        <Row label="Goal" onEdit={() => setIndex(stepOf("Your goal"))}>
          {values.description?.trim() || "—"}
        </Row>
        <Row label="Dates" onEdit={() => setIndex(stepOf("Dates"))}>
          {formatDay(values.start_date)} to {formatDay(values.deadline)}
        </Row>
        <Row label="Rhythm" onEdit={() => setIndex(stepOf("Rhythm"))}>
          {describeFrequency(values.frequency, values.frequency_value, values.list_dates)}
        </Row>
        <Row label="Milestones" onEdit={() => setIndex(stepOf("Milestones"))}>
          {milestones.length === 0 ? (
            "None"
          ) : (
            <ul className="space-y-1">
              {milestones.map((m, i) => (
                <li key={i}>
                  {m.description || "—"} <span className="text-muted-foreground">· {formatDay(m.target_date)}</span>
                </li>
              ))}
            </ul>
          )}
        </Row>
        <Row label="Shortest session" onEdit={() => setIndex(stepOf("Sessions"))}>
          {typeof values.min_session_duration === "number" ? formatMinutes(values.min_session_duration) : "—"}
        </Row>
      </dl>

      <StepNavigation onPrev={() => setIndex(INDEX - 1)} isPending={isPending} />
    </div>
  );
}
