import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** What a list shows when it has nothing yet: an icon, one line, and maybe an action. */
export function EmptyState({
  icon: Icon,
  title,
  hint,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  hint?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center justify-center gap-2 px-4 py-8 text-center", className)}>
      <span className="mb-1 flex size-10 items-center justify-center rounded-xl border bg-white text-subtle-foreground shadow-[0_1px_2px_oklch(0.2_0.01_260/0.05)]">
        <Icon className="size-[18px]" />
      </span>
      <p className="text-[13px] font-medium">{title}</p>
      {hint && <p className="max-w-xs text-[13px] text-muted-foreground">{hint}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
