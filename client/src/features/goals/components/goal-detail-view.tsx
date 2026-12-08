"use client";

import Link from "next/link";
import { ArrowLeftIcon, CalendarIcon, FlagIcon } from "lucide-react";
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { formatMinutes, formatShortDay, toDateKey } from "@/lib/dates";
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
        label: formatShortDay(date),
        plan: +(plan / 60).toFixed(2),
        done: date <= today ? +(done / 60).toFixed(2) : undefined,
      };
    });
}

function sessionLabel(s: GoalSession): { text: string; tone: string } {
  if (s.confirmed_minutes !== null) {
    return s.confirmed_minutes > 0
      ? { text: `${formatMinutes(s.confirmed_minutes)} done`, tone: "bg-emerald-50 text-emerald-700" }
      : { text: "Skipped", tone: "bg-neutral-100 text-neutral-500" };
  }
  if (s.start_time) {
    const t = new Date(s.start_time).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    return { text: `Booked ${t}`, tone: "bg-primary/10 text-primary" };
  }
  return { text: "In backlog", tone: "bg-amber-50 text-amber-700" };
}

export function GoalDetailView({ id }: { id: string }) {
  const { data: goal, isLoading, isError } = useGoalDetail(id);

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (isError || !goal) {
    return (
      <p className="text-sm text-muted-foreground">
        This goal doesn&apos;t exist anymore. <Link className="text-primary hover:underline" href={paths.goals.getHref()}>Back to goals</Link>
      </p>
    );
  }

  const today = toDateKey(new Date());
  const rate = Math.round(Math.min(100, goal.success_rate));
  const upcoming = goal.sessions.filter((s) => s.date >= today && s.confirmed_minutes === null).slice(0, 6);
  const milestoneName = new Map(goal.milestones.map((m) => [m.id, m.description]));

  return (
    <div className="flex flex-col gap-6">
      <Link href={paths.goals.getHref()} className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon className="size-4" /> Goals
      </Link>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center gap-2">
            <CardTitle className="text-xl">{goal.description}</CardTitle>
            <Badge variant="secondary" className="capitalize">{goal.status}</Badge>
          </div>
          <CardDescription className="flex items-center gap-1.5">
            <CalendarIcon className="size-3.5" />
            {formatShortDay(goal.start_date)} – {formatShortDay(goal.deadline)} · sessions of at least {formatMinutes(goal.min_session_duration)}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div className="flex flex-col gap-1.5">
            <span className="text-xs uppercase tracking-wide text-muted-foreground">Progress</span>
            <span className="text-2xl font-semibold tabular-nums">{rate}%</span>
            <Progress value={rate} className="h-1.5" />
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs uppercase tracking-wide text-muted-foreground">Time</span>
            <span className="text-2xl font-semibold tabular-nums">{formatMinutes(goal.confirmed_minutes)}</span>
            <span className="text-xs text-muted-foreground">of {formatMinutes(goal.planned_minutes)} planned</span>
          </div>
          <div className="flex flex-col gap-1">
            <span className="text-xs uppercase tracking-wide text-muted-foreground">Sessions</span>
            <span className="text-2xl font-semibold tabular-nums">
              {goal.sessions_done} <span className="text-base font-normal text-muted-foreground">/ {goal.sessions_total}</span>
            </span>
            <span className="text-xs text-muted-foreground">confirmed</span>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader>
            <CardTitle>On track?</CardTitle>
            <CardDescription>Hours added up: the plan against what you confirmed.</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={chartConfig} className="h-56 w-full">
              <AreaChart data={cumulative(goal)} margin={{ left: -16, right: 4, top: 8 }}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} fontSize={11} minTickGap={24} />
                <YAxis tickLine={false} axisLine={false} width={40} fontSize={11} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Area dataKey="plan" type="monotone" stroke="var(--color-plan)" fill="var(--color-plan)" fillOpacity={0.35} />
                <Area dataKey="done" type="monotone" stroke="var(--color-done)" fill="var(--color-done)" fillOpacity={0.25} strokeWidth={2} />
              </AreaChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Milestones</CardTitle>
            <CardDescription>Each one&apos;s sessions stay inside its own dates.</CardDescription>
          </CardHeader>
          <CardContent>
            {goal.milestones.length === 0 ? (
              <p className="text-sm text-muted-foreground">No milestones: the sessions run up to the deadline.</p>
            ) : (
              <ol className="flex flex-col gap-3">
                {goal.milestones.map((m) => {
                  const focus = m.id === goal.focus_milestone_id;
                  const pct = m.planned_minutes ? Math.min(100, Math.round((100 * m.confirmed_minutes) / m.planned_minutes)) : 0;
                  return (
                    <li key={m.id} className={cn("rounded-lg border p-3", focus && "border-primary/40 bg-primary/5")}>
                      <div className="flex items-center gap-2">
                        <FlagIcon className={cn("size-4", focus ? "text-primary" : "text-muted-foreground")} />
                        <span className="flex-1 truncate font-medium">{m.description}</span>
                        {focus && <Badge>Now</Badge>}
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        by {formatShortDay(m.target_date)} · {m.sessions_done}/{m.sessions_total} sessions
                      </p>
                      <Progress value={pct} className="mt-2 h-1.5" />
                    </li>
                  );
                })}
              </ol>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Next sessions</CardTitle>
          <CardDescription>Book them from the schedule; move them in the backlog.</CardDescription>
        </CardHeader>
        <CardContent>
          {upcoming.length === 0 ? (
            <p className="text-sm text-muted-foreground">No session ahead.</p>
          ) : (
            <ul className="divide-y">
              {upcoming.map((s) => {
                const label = sessionLabel(s);
                return (
                  <li key={s.id} className="flex items-center gap-3 py-2 text-sm">
                    <span className="w-28 shrink-0 text-muted-foreground">{formatShortDay(s.date)}</span>
                    <span className="flex-1 truncate">{(s.milestone_id && milestoneName.get(s.milestone_id)) || goal.description}</span>
                    <span className={cn("rounded-full px-2 py-0.5 text-xs", label.tone)}>{label.text}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
