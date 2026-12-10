import Link from "next/link"
import { CalendarIcon, ChevronRightIcon, FlagIcon } from "lucide-react"
import { paths } from "@/config/local-paths"
import { ProgressRing } from "@/components/progress-ring"
import { goalStyle } from "@/lib/goal-color"
import { cn } from "@/lib/utils"

interface GoalItemType {
  id: string
  description: string
  goal_description?: string | null
  start_date: string
  deadline: string
  status: "active" | "future"
  success_rate: number
}

function daysUntil(dateStr: string): number {
  const target = new Date(dateStr)
  const now = new Date()
  target.setHours(0, 0, 0, 0)
  now.setHours(0, 0, 0, 0)
  return Math.round((target.getTime() - now.getTime()) / 86_400_000)
}

function formatDeadline(dateStr: string): { label: string; urgent: boolean } {
  const days = daysUntil(dateStr)
  if (days < 0) return { label: "Past due", urgent: true }
  if (days === 0) return { label: "Due today", urgent: true }
  if (days === 1) return { label: "Due tomorrow", urgent: true }
  if (days <= 7) return { label: `${days} days left`, urgent: true }
  return {
    label: new Date(dateStr).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    urgent: false,
  }
}

/**
 * One goal as a row: its ring in the goal's own colour, its name, the next
 * milestone when there is one, and when it is due.
 */
export function GoalItem({ goal, dense = false }: { goal: GoalItemType; dense?: boolean }) {
  const deadline = formatDeadline(goal.deadline)
  const title = goal.goal_description ?? goal.description
  const milestone = goal.goal_description && goal.goal_description !== goal.description ? goal.description : null

  return (
    <Link
      href={paths.goals.detail.getHref(goal.id)}
      style={goalStyle(goal.id)}
      className={cn(
        "group flex items-center gap-3 rounded-lg px-2 transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40",
        dense ? "py-2" : "rounded-none px-4 py-3 md:px-5"
      )}
    >
      <ProgressRing value={goal.success_rate} size={dense ? 30 : 34} stroke={3} showLabel={!dense} className={dense ? undefined : "md:hidden"} />
      {!dense && <span className="goal-dot hidden size-2.5 shrink-0 rounded-full md:block" aria-hidden />}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13px] font-medium">{title}</p>
        <p className="flex min-w-0 items-center gap-3 text-xs text-muted-foreground">
          {milestone && (
            <span className="flex min-w-0 items-center gap-1">
              <FlagIcon className="size-3 shrink-0" />
              <span className="truncate">{milestone}</span>
            </span>
          )}
          <span className={cn("flex shrink-0 items-center gap-1", deadline.urgent && "text-destructive")}>
            <CalendarIcon className="size-3" />
            {deadline.label}
          </span>
          {goal.status === "future" && <span className="shrink-0 text-warning">Starts later</span>}
        </p>
      </div>
      {dense ? (
        <span className="tabular text-xs font-medium text-muted-foreground">{Math.round(goal.success_rate)}%</span>
      ) : (
        <span className="hidden w-44 items-center gap-2.5 md:flex">
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-[color-mix(in_oklch,var(--g)_14%,var(--muted))]">
            <span className="block h-full rounded-full bg-[var(--g)]" style={{ width: `${Math.min(100, goal.success_rate)}%` }} />
          </span>
          <span className="tabular w-9 text-right text-xs font-medium text-muted-foreground">{Math.round(goal.success_rate)}%</span>
        </span>
      )}
      <ChevronRightIcon className="size-4 text-subtle-foreground opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100" />
    </Link>
  )
}
