"use client";

import Link from "next/link";
import { useMemo } from "react";
import { CalendarPlusIcon, ListTodoIcon, PlusIcon } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { addDays, formatMinutes, toDateKey } from "@/lib/dates";
import { paths } from "@/config/local-paths";
import { useGetListGoal } from "@/features/goals/api/use-get-list-goals";
import { GoalItem } from "@/features/goals/components/goal-item";
import { useProgress } from "../api/use-progress";
import { HoursChart } from "./hours-chart";
import { ConfirmSessions } from "./confirm-sessions";

const DAYS_SHOWN = 14;

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card size="sm" className="gap-1">
      <CardHeader className="gap-0.5">
        <CardDescription className="text-xs uppercase tracking-wide">{label}</CardDescription>
        <CardTitle className="text-2xl tabular-nums">{value}</CardTitle>
        {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      </CardHeader>
    </Card>
  );
}

export function Dashboard() {
  // The last two weeks up to the end of next week: the past shows what was
  // done, the coming days what is already booked.
  const { start, end, todayKey } = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return {
      start: toDateKey(addDays(today, -(DAYS_SHOWN - 1))),
      end: toDateKey(addDays(today, 6)),
      todayKey: toDateKey(today),
    };
  }, []);
  const { data: progress } = useProgress(start, end);
  const goals = useGetListGoal({ initialPage: 1, limit: 3 });
  const firstGoals = goals.data?.pages[0]?.data ?? [];

  const past = progress?.days.filter((d) => d.date <= todayKey) ?? [];
  const lastWeek = past.slice(-7);
  const doneWeek = lastWeek.reduce((n, d) => n + d.confirmed_minutes, 0);
  const ahead = progress?.days.filter((d) => d.date > todayKey).reduce((n, d) => n + d.planned_minutes, 0) ?? 0;
  const confirmed = progress?.sessions_confirmed ?? 0;
  const skipped = progress?.sessions_skipped ?? 0;
  const keptRate = confirmed + skipped ? Math.round((100 * confirmed) / (confirmed + skipped)) : null;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap gap-2">
        <Button asChild>
          <Link href={paths.tasks.new.getHref()}>
            <PlusIcon className="size-4" /> New task
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href={paths.backlog.getHref()}>
            <ListTodoIcon className="size-4" /> Backlog
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link href={paths.schedule.getHref()}>
            <CalendarPlusIcon className="size-4" /> Book a slot
          </Link>
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Done, last 7 days" value={formatMinutes(doneWeek)} />
        <Stat label="Booked, next 7 days" value={formatMinutes(ahead)} />
        <Stat label="Sessions done" value={String(confirmed)} hint={`last ${DAYS_SHOWN} days`} />
        <Stat
          label="Sessions kept"
          value={keptRate === null ? "–" : `${keptRate}%`}
          hint={skipped ? `${skipped} skipped` : "of confirmed sessions"}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-5">
        <Card className="xl:col-span-3">
          <CardHeader>
            <CardTitle>Hours per day</CardTitle>
            <CardDescription>Dark: confirmed. Light: booked, not confirmed yet.</CardDescription>
          </CardHeader>
          <CardContent>{progress ? <HoursChart days={progress.days} /> : <div className="h-56" />}</CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>To confirm</CardTitle>
            <CardDescription>How long did you really work? Only confirmed time counts as progress.</CardDescription>
          </CardHeader>
          <CardContent>
            <ConfirmSessions />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="grid-cols-[1fr_auto]">
          <div>
            <CardTitle>Goals</CardTitle>
            <CardDescription>Progress is confirmed time against the planned sessions.</CardDescription>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link href={paths.goals.getHref()}>All goals</Link>
          </Button>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {goals.status === "pending" && <p className="text-sm text-muted-foreground">Loading…</p>}
          {goals.status === "success" && firstGoals.length === 0 && (
            <p className="text-sm text-muted-foreground">
              No goal yet. <Link className="text-primary underline-offset-4 hover:underline" href={paths.goals.getHref()}>Add your first goal</Link>.
            </p>
          )}
          {firstGoals.map((g) => (
            <GoalItem key={g.id} goal={g} />
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
