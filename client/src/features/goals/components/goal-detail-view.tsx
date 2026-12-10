"use client";

import Link from "next/link";
import { CalendarIcon, ChevronRightIcon, ClockIcon, FlagIcon, InboxIcon } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ReferenceLine, XAxis, YAxis } from "recharts";
import { EmptyState } from "@/components/empty-state";
import { SectionLabel } from "@/components/page-header";
import { ProgressRing } from "@/components/progress-ring";
import { goalStyle } from "@/lib/goal-color";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { formatMinutes, formatShortDay, toDateKey } from "@/lib/dates";
import { useFormatTime, type TimeFormatter } from "@/lib/preferences";
import { paths } from "@/config/local-paths";
import { cn } from "@/lib/utils";
import { useGoalDetail, type GoalDetail, type GoalSession } from "../api/use-goal-detail";

const chartConfig = {
  done: { label: "Done (h)", color: "var(--chart-1)" },
  plan: { label: "Plan (h)", color: "var(--chart-2)" },
} satisfies ChartConfig;

/**
 * Cumulative hours: the plan (every session at its minimum) against what was
 * confirmed, day by day up to today.
 */
function cumulative(goal: GoalDetail) {
  const today = toDateKey(new Date());
  const byDay = new Map<string, { plan: number; done: number }>();
  for (const s of goal.sessions) {
    const day = byDay.get(s.date) ?? { plan: 0, done: 0 };
    day.plan += goal.min_session_duration;
    day.done += s.confirmed_minutes ?? 0;
    byDay.set(s.date, day);
  }
  let plan = 0;
  let done = 0;
  return [...byDay.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, d]) => {
      plan += d.plan;
      done += d.done;
      return {
        key: date,
        label: formatShortDay(date),
        plan: +(plan / 60).toFixed(2),
        done: date <= today ? +(done / 60).toFixed(2) : undefined,
      };
    });
}

function sessionLabel(s: GoalSession, t: TimeFormatter): { text: string; tone: string } {
  if (s.confirmed_minutes !== null) {
    return s.confirmed_minutes > 0
      ? { text: `${formatMinutes(s.confirmed_minutes)} done`, tone: "bg-[color-mix(in_oklch,var(--success)_12%,var(--tint-base))] text-[color-mix(in_oklch,var(--success)_75%,var(--tint-ink))]" }
      : { text: "Skipped", tone: "bg-muted text-muted-foreground" };
  }
  if (s.start_time) {
    return { text: `Booked ${t(s.start_time)}`, tone: "goal-soft" };
  }
  return { text: "In backlog", tone: "border border-dashed border-border-strong text-muted-foreground" };
}

function Property({ icon: Icon, label, children }: { icon: typeof CalendarIcon; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 py-1.5 text-[13px]">
      <span className="flex w-24 shrink-0 items-center gap-2 text-muted-foreground">
        <Icon className="size-3.5" />
        {label}
      </span>
      <span className="min-w-0 truncate">{children}</span>
    </div>
  );
}

export function GoalDetailView({ id }: { id: string }) {
  const { data: goal, isLoading, isError } = useGoalDetail(id);
  const formatTime = useFormatTime();

  if (isLoading) return <div className="flex flex-col gap-4"><div className="h-24 animate-pulse rounded-xl bg-muted" /><div className="h-64 animate-pulse rounded-xl bg-muted" /></div>;
  if (isError || !goal) {
    return (
      <EmptyState
        icon={FlagIcon}
        title="This goal doesn't exist anymore"
        action={<Link className="text-[13px] font-medium text-primary hover:underline" href={paths.goals.getHref()}>Back to goals</Link>}
        className="py-20"
      />
    );
  }

  const today = toDateKey(new Date());
  const rate = Math.round(Math.min(100, goal.success_rate));
  const upcoming = goal.sessions.filter((s) => s.date >= today && s.confirmed_minutes === null).slice(0, 8);
  const milestoneName = new Map(goal.milestones.map((m) => [m.id, m.description]));
  const series = cumulative(goal);
  const todayPoint = [...series].reverse().find((p) => p.key <= today)?.label;
  const behind = (() => {
    const p = [...series].reverse().find((x) => x.key <= today);
    return p && p.done !== undefined ? Math.round((p.plan - p.done) * 60) : 0;
  })();

  return (
    <div className="flex flex-col gap-6" style={goalStyle(goal.id)}>
      <nav className="flex items-center gap-1 text-[13px] text-muted-foreground">
        <Link href={paths.goals.getHref()} className="hover:text-foreground">Goals</Link>
        <ChevronRightIcon className="size-3.5" />
        <span className="truncate text-foreground">{goal.description}</span>
      </nav>

      <header className="flex items-start gap-4">
        <span className="goal-soft flex size-11 shrink-0 items-center justify-center rounded-xl">
          <FlagIcon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-semibold tracking-tight md:text-2xl">{goal.description}</h2>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span className={cn("size-1.5 rounded-full", goal.status === "active" ? "bg-success" : "bg-warning")} />
              <span>{goal.status === "active" ? "In progress" : goal.status === "future" ? "Starts later" : goal.status}</span>
            </span>
            <span className="tabular">{formatShortDay(goal.start_date)} – {formatShortDay(goal.deadline)}</span>
          </p>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="flex min-w-0 flex-col gap-6">
          <section className="rounded-xl border bg-card p-4 md:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <SectionLabel>On track?</SectionLabel>
                <p className="mt-0.5 text-xs text-muted-foreground">Hours added up: the plan against what you confirmed.</p>
              </div>
              <p className={cn("rounded-full px-2.5 py-1 text-xs font-medium", behind > 0 ? "bg-[color-mix(in_oklch,var(--warning)_14%,var(--tint-base))] text-[color-mix(in_oklch,var(--warning)_60%,var(--tint-ink))]" : "bg-[color-mix(in_oklch,var(--success)_12%,var(--tint-base))] text-[color-mix(in_oklch,var(--success)_70%,var(--tint-ink))]")}>
                {behind > 0 ? `${formatMinutes(behind)} behind plan` : "On plan"}
              </p>
            </div>
            <ChartContainer config={chartConfig} className="mt-4 h-60 w-full">
              <AreaChart data={series} margin={{ left: -20, right: 8, top: 18 }}>
                <defs>
                  <linearGradient id="goalDone" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--g)" stopOpacity={0.28} />
                    <stop offset="100%" stopColor="var(--g)" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} fontSize={11} minTickGap={24} />
                <YAxis tickLine={false} axisLine={false} width={40} fontSize={11} tickFormatter={(v: number) => `${+v.toFixed(1)}h`} />
                <ChartTooltip content={<ChartTooltipContent />} />
                {todayPoint && <ReferenceLine x={todayPoint} stroke="var(--border-strong)" strokeDasharray="2 3" label={{ value: "Today", position: "top", fontSize: 10, fill: "var(--muted-foreground)" }} />}
                <Area dataKey="plan" type="monotone" stroke="var(--border-strong)" strokeDasharray="4 4" fill="transparent" strokeWidth={1.5} />
                <Area dataKey="done" type="monotone" stroke="var(--g)" fill="url(#goalDone)" strokeWidth={2} />
              </AreaChart>
            </ChartContainer>
          </section>

          <section className="rounded-xl border bg-card">
            <div className="border-b px-4 py-3 md:px-5">
              <SectionLabel count={upcoming.length || undefined}>Next sessions</SectionLabel>
            </div>
            {upcoming.length === 0 ? (
              <EmptyState icon={InboxIcon} title="No session ahead" />
            ) : (
              <ul className="divide-y">
                {upcoming.map((s) => {
                  const label = sessionLabel(s, formatTime);
                  return (
                    <li key={s.id}>
                      <Link href={paths.tasks.detail.getHref(s.id)} className="flex items-center gap-3 px-4 py-2.5 text-[13px] transition-colors hover:bg-muted/60 md:px-5">
                        <span className="tabular w-24 shrink-0 text-muted-foreground">{formatShortDay(s.date)}</span>
                        <span className="min-w-0 flex-1 truncate">{(s.milestone_id && milestoneName.get(s.milestone_id)) || goal.description}</span>
                        <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium", label.tone)}>{label.text}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <aside className="flex flex-col gap-6">
          <section className="rounded-xl border bg-card p-4">
            <div className="flex items-center gap-4">
              <ProgressRing value={rate} size={64} stroke={5} showLabel />
              <div>
                <p className="tabular text-lg font-semibold">{formatMinutes(goal.confirmed_minutes)}</p>
                <p className="text-xs text-muted-foreground">of {formatMinutes(goal.planned_minutes)} planned</p>
              </div>
            </div>
            <div className="mt-4 border-t pt-3">
              <Property icon={CalendarIcon} label="Deadline">{formatShortDay(goal.deadline)}</Property>
              <Property icon={ClockIcon} label="Sessions">at least {formatMinutes(goal.min_session_duration)}</Property>
              <Property icon={FlagIcon} label="Done">
                <span className="tabular">{goal.sessions_done} of {goal.sessions_total} sessions</span>
              </Property>
            </div>
          </section>

          <section>
            <SectionLabel count={goal.milestones.length || undefined}>Milestones</SectionLabel>
            {goal.milestones.length === 0 ? (
              <p className="mt-2 text-[13px] text-muted-foreground">No milestones: the sessions run up to the deadline.</p>
            ) : (
              <ol className="mt-3 flex flex-col">
                {goal.milestones.map((m, i) => {
                  const focus = m.id === goal.focus_milestone_id;
                  const pct = m.planned_minutes ? Math.min(100, Math.round((100 * m.confirmed_minutes) / m.planned_minutes)) : 0;
                  const done = pct >= 100;
                  return (
                    <li key={m.id} className="relative flex gap-3 pb-4 last:pb-0">
                      {i < goal.milestones.length - 1 && <span className="absolute top-5 bottom-0 left-[7px] w-px bg-border" />}
                      <span className={cn("relative mt-1 flex size-[15px] shrink-0 items-center justify-center rounded-full border-2 bg-card", done ? "border-[var(--g)] bg-[var(--g)]" : focus ? "border-[var(--g)]" : "border-border-strong")}>
                        {focus && !done && <span className="goal-dot size-1.5 rounded-full" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-[13px] font-medium">{m.description}</p>
                          {focus && <span className="goal-soft rounded-full px-1.5 text-[10px] font-semibold">Now</span>}
                        </div>
                        <p className="tabular text-xs text-muted-foreground">
                          by {formatShortDay(m.target_date)} · {m.sessions_done}/{m.sessions_total} sessions · {pct}%
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
