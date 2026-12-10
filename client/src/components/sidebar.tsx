"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PlusIcon, SettingsIcon } from "lucide-react";

import { Navigation } from "./navigation";
import { Logo } from "./logo";
import { useGetListGoal } from "@/features/goals/api/use-get-list-goals";
import { goalStyle } from "@/lib/goal-color";
import { cn } from "@/lib/utils";
import { paths } from "@/config/local-paths";

/** The user's goals, each with its colour: the same dot marks its sessions everywhere. */
function GoalShortcuts({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname() ?? "";
  const { data } = useGetListGoal({ initialPage: 1, limit: 8 });
  const goals = data?.pages.flatMap((p) => p.data) ?? [];
  if (goals.length === 0) return null;

  return (
    <div className="mt-5">
      <p className="mb-1 px-2 text-[11px] font-medium text-subtle-foreground">Goals</p>
      <ul className="flex flex-col gap-px">
        {goals.map((g) => {
          const href = `/goals/${g.id}`;
          const active = pathname === href;
          return (
            <li key={g.id}>
              <Link
                href={href}
                onClick={onNavigate}
                style={goalStyle(g.id)}
                className={cn(
                  "group flex h-8 items-center gap-2.5 rounded-md px-2 text-[13px] text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-foreground",
                  active && "bg-card text-foreground shadow-[0_0_0_1px_var(--border)] hover:bg-card"
                )}
              >
                <span className="goal-dot size-2 shrink-0 rounded-full" aria-hidden />
                <span className="min-w-0 flex-1 truncate">{g.goal_description ?? g.description}</span>
                <span className="tabular text-[11px] text-subtle-foreground">{Math.round(g.success_rate)}%</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The small gear at the foot of the sidebar. */
function SettingsLink({ onNavigate }: { onNavigate?: () => void }) {
  const active = (usePathname() ?? "").startsWith(paths.settings.getHref());
  return (
    <div className="border-t border-sidebar-border pt-2">
      <Link
        href={paths.settings.getHref()}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={cn(
          "flex h-8 items-center gap-2.5 rounded-md px-2 text-[13px] font-medium text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-foreground",
          active && "bg-card text-foreground shadow-[0_0_0_1px_var(--border)] hover:bg-card"
        )}
      >
        <SettingsIcon className={cn("size-4", active ? "text-primary" : "text-subtle-foreground")} />
        Settings
      </Link>
    </div>
  );
}

export const Sidebar = ({ onNavigate }: { onNavigate?: () => void }) => {
  return (
    <aside className="flex h-full w-full flex-col bg-sidebar px-3 pt-4 pb-3">
      <Link href="/" onClick={onNavigate} className="mb-4 flex h-8 items-center px-2" aria-label="Z Plan home">
        <Logo />
      </Link>
      <Link
        href="/add-goal?step=0"
        onClick={onNavigate}
        className="mb-3 flex h-8 items-center gap-2 rounded-md border border-input bg-card px-2 text-[13px] font-medium text-foreground shadow-[0_1px_2px_oklch(0.2_0.01_260/0.05)] transition-colors hover:bg-muted"
      >
        <span className="flex size-4 items-center justify-center rounded bg-primary text-primary-foreground">
          <PlusIcon className="size-3" strokeWidth={2.5} />
        </span>
        New goal
      </Link>
      <Navigation onNavigate={onNavigate} />
      <div className="min-h-0 flex-1 overflow-y-auto">
        <GoalShortcuts onNavigate={onNavigate} />
      </div>
      <p className="px-2 pt-3 pb-2 text-[11px] leading-relaxed text-subtle-foreground">
        Plan around the time you really have. Only confirmed time counts.
      </p>
      <SettingsLink onNavigate={onNavigate} />
    </aside>
  );
};
