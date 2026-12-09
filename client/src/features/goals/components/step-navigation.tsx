"use client";

import { createContext, useContext } from "react";
import { Button } from "@/components/ui/button";

/** Cancel leaves the whole form, so the form provides it to every step. */
export const CancelGoalContext = createContext<(() => void) | null>(null);

interface StepNavigationProps {
  onPrev?: () => void;
  /** Omit on the last step: Next becomes the submit button. */
  onNext?: () => void;
  isPending?: boolean;
}

export function StepNavigation({ onPrev, onNext, isPending = false }: StepNavigationProps) {
  const onCancel = useContext(CancelGoalContext);

  return (
    <div className="flex items-center gap-2 pt-2">
      <Button variant="ghost" type="button" onClick={onCancel ?? undefined} disabled={isPending}>
        Cancel
      </Button>
      <div className="ml-auto flex gap-2">
        {onPrev && (
          <Button type="button" variant="outline" onClick={onPrev} disabled={isPending}>
            Back
          </Button>
        )}
        {onNext ? (
          <Button type="button" onClick={onNext}>
            Next
          </Button>
        ) : (
          <Button type="submit" disabled={isPending}>
            {isPending ? "Creating…" : "Create goal"}
          </Button>
        )}
      </div>
    </div>
  );
}
