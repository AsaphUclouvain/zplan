import { Button } from "@/components/ui/button";

interface StepNavigationProps {
  onPrev?: () => void;
  /** Omit on the last step: Next becomes the submit button. */
  onNext?: () => void;
  isPending?: boolean;
}

export function StepNavigation({ onPrev, onNext, isPending = false }: StepNavigationProps) {
  return (
    <div className="flex gap-2">
      {onPrev && (
        <Button type="button" variant="outline" onClick={onPrev}>
          Prev
        </Button>
      )}
      {onNext ? (
        <Button type="button" onClick={onNext}>
          Next
        </Button>
      ) : (
        <Button type="submit" disabled={isPending}>
          Finish
        </Button>
      )}
      <Button variant="ghost" type="button">
        Cancel
      </Button>
    </div>
  );
}
