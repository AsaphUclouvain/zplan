import Link from "next/link"
import { CalendarIcon, ChevronRightIcon } from "lucide-react"
import { paths } from "@/config/local-paths"
import { Badge } from "@/components/ui/badge"
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item"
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

const STATUS_CONFIG = {
  active: {
    label: "In progress",
    dot: "bg-emerald-500",
    badge: "border-emerald-500/30 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
    ring: "stroke-emerald-500",
  },
  future: {
    label: "Upcoming",
    dot: "bg-amber-500",
    badge: "border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400",
    ring: "stroke-amber-500",
  },
} as const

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
    label: new Date(dateStr).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
    }),
    urgent: false,
  }
}

function ProgressRing({ value, className }: { value: number; className?: string }) {
  const clamped = Math.min(100, Math.max(0, value))
  const radius = 16
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - clamped / 100)

  return (
    <div className="relative flex size-11 shrink-0 items-center justify-center">
      <svg viewBox="0 0 40 40" className="size-11 -rotate-90">
        <circle cx="20" cy="20" r={radius} fill="none" strokeWidth="3" className="stroke-muted" />
        <circle
          cx="20"
          cy="20"
          r={radius}
          fill="none"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className={cn("transition-[stroke-dashoffset] duration-500 ease-out", className)}
        />
      </svg>
      <span className="absolute text-[10px] font-semibold tabular-nums text-foreground">
        {Math.round(clamped)}%
      </span>
    </div>
  )
}

export function GoalItem({ goal }: { goal: GoalItemType }) {
  const config = STATUS_CONFIG[goal.status]
  const deadline = formatDeadline(goal.deadline)

  return (
    <Item
      asChild
      className="group cursor-pointer bg-white transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Link href={paths.goals.detail.getHref(goal.id)}>
      <ItemMedia>
        <ProgressRing value={goal.success_rate} className={config.ring} />
      </ItemMedia>

      <ItemContent>
        <ItemTitle className="line-clamp-1">{goal.goal_description ?? goal.description}</ItemTitle>
        {goal.goal_description && goal.goal_description !== goal.description && (
          <ItemDescription className="line-clamp-1">Next milestone: {goal.description}</ItemDescription>
        )}
        <ItemDescription
          className={cn(
            "flex items-center gap-1.5",
            deadline.urgent && "font-medium text-destructive"
          )}
        >
          <CalendarIcon className="size-3.5" />
          {deadline.label}
          {goal.goal_description && goal.goal_description !== goal.description && " for this milestone"}
        </ItemDescription>
      </ItemContent>

      <ItemActions className="flex items-center gap-3">
        <Badge variant="outline" className={cn("gap-1.5 font-normal", config.badge)}>
          <span className={cn("size-1.5 rounded-full", config.dot)} />
          {config.label}
        </Badge>
        <ChevronRightIcon className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
      </ItemActions>
      </Link>
    </Item>
  )
}
