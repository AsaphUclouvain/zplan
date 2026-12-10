"use client";

import Link from "next/link";
import { useMemo, useSyncExternalStore } from "react";
import { ArrowRightIcon, CalendarPlusIcon, CoffeeIcon, PlusIcon, TargetIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { SectionLabel } from "@/components/page-header";
import { addDays, formatMinutes, toDateKey } from "@/lib/dates";
import { goalStyle } from "@/lib/goal-color";
import { cn } from "@/lib/utils";
import { paths } from "@/config/local-paths";
import { useCurrent } from "@/features/auth/api/use-current";
import { useGetListGoal } from "@/features/goals/api/use-get-list-goals";
import { GoalItem } from "@/features/goals/components/goal-item";
import { useScheduleSlots, type UserScheduleSlotPublic } from "@/features/schedule/api/use-schedule-slots";
import { useProgress } from "../api/use-progress";
import { HoursChart } from "./hours-chart";
import { ConfirmSessions } from "./confirm-sessions";

const DAYS_SHOWN = 14;

// The current minute as an external store: it ticks once a minute, and the
// server snapshot is null so nothing time-dependent is rendered there.
function subscribeMinute(onChange: () => void) {
  const t = setInterval(onChange, 60_000);
  return () => clearInterval(t);
}
const minuteNow = () => Math.floor(Date.now() / 60_000) * 60_000;

function greeting(h: number) {
  if (h < 5) return "Good night";
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

const time = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

/** One figure in the strip of four: a label, the number, and a small line under it. */
function Metric({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: "up" | "down" }) {
  return (
    <div className="flex flex-col gap-1 px-4 py-3.5 md:px-5">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="tabular text-[22px] leading-7 font-semibold tracking-tight">{value}</p>
      {hint && (
        <p className={cn("tabular text-xs text-subtle-foreground", tone === "up" && "text-success", tone === "down" && "text-warning")}>
          {hint}
        </p>
      )}
    </div>
  );
}

/** Today's booked sessions on a thin timeline, like a day planner. */
function Agenda({ slots, loading, now }: { slots: UserScheduleSlotPublic[]; loading: boolean; now: number }) {
  if (loading) return <div className="h-28 animate-pulse rounded-lg bg-muted" />;
  if (!slots.length) {
    return (
      <EmptyState
        icon={CoffeeIcon}
        title="Nothing booked for today"
        hint="Pick a session from the backlog and give it a time."
        action={
          <Button asChild size="sm" variant="outline">
            <Link href={paths.schedule.getHref()}>
              <CalendarPlusIcon /> Book a slot
            </Link>
          </Button>
        }
      />
    );
  }
  return (
    <ol className="relative flex flex-col">
      {slots.map((s, i) => {
        const start = new Date(s.start_time).getTime();
        const end = new Date(s.end_time).getTime();
        const state = end <= now ? "past" : start <= now ? "now" : "next";
        const minutes = Math.round((end - start) / 60000);
        return (
          <li key={s.id} style={goalStyle(s.goal_id)} className="group relative flex gap-3">
            <div className="tabular w-16 shrink-0 pt-2.5 text-right text-xs text-muted-foreground">{time(s.start_time)}</div>
            <div className="relative flex w-3 shrink-0 justify-center">
              {i < slots.length - 1 && <span className="absolute top-5 bottom-0 w-px bg-border" />}
              {i > 0 && <span className="absolute top-0 h-3 w-px bg-border" />}
              <span
                className={cn(
                  "relative mt-3 size-2.5 rounded-full ring-4 ring-white",
                  state === "past" ? "bg-border-strong" : "goal-dot",
                  state === "now" && "animate-pulse"
                )}
              />
            </div>
            <Link
              href={paths.tasks.detail.getHref(s.id)}
              className={cn(
                "mb-1.5 flex min-w-0 flex-1 items-center gap-3 rounded-lg px-3 py-2 transition-colors hover:bg-muted/70",
                state === "now" && "goal-soft hover:brightness-[0.98]"
              )}
            >
              <div className="min-w-0 flex-1">
                <p className={cn("truncate text-[13px] font-medium", state === "past" && "text-muted-foreground line-through decoration-border-strong")}>
                  {s.title}
                </p>
                <p className="tabular text-xs text-muted-foreground">
                  {time(s.start_time)} – {time(s.end_time)} · {formatMinutes(minutes)}
                </p>
              </div>
              {state === "now" && <span className="text-[11px] font-semibold">Now</span>}
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

function Panel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <section className={cn("rounded-xl border bg-white p-4 md:p-5", className)}>{children}</section>;
}

export function Dashboard() {
  // The last two weeks up to the end of next week: the past shows what was
  // done, the coming days what is already booked.
  const { start, end, todayKey, today } = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return {
      start: toDateKey(addDays(today, -(DAYS_SHOWN - 1))),
      end: toDateKey(addDays(today, 6)),
      todayKey: toDateKey(today),
      today,
    };
  }, []);
  // The clock is read after mount: the server renders in its own time zone,
  // so a greeting or a date rendered there would not match the browser's.
  const now = useSyncExternalStore(subscribeMinute, minuteNow, () => null);
  const { data: user } = useCurrent();
  const { data: progress } = useProgress(start, end);
  const goals = useGetListGoal({ initialPage: 1, limit: 5 });
  const firstGoals = goals.data?.pages[0]?.data ?? [];
  const todayDates = useMemo(() => [todayKey], [todayKey]);
  const slotsQuery = useScheduleSlots(todayDates);
  const todaySlots = (slotsQuery.data ?? [])
    .flatMap((b) => b.scheduled_slots)
    .sort((a, b) => a.start_time.localeCompare(b.start_time));

  const past = progress?.days.filter((d) => d.date <= todayKey) ?? [];
  const doneWeek = past.slice(-7).reduce((n, d) => n + d.confirmed_minutes, 0);
  const donePrev = past.slice(-14, -7).reduce((n, d) => n + d.confirmed_minutes, 0);
  const ahead = progress?.days.filter((d) => d.date > todayKey).reduce((n, d) => n + d.planned_minutes, 0) ?? 0;
  const confirmed = progress?.sessions_confirmed ?? 0;
  const skipped = progress?.sessions_skipped ?? 0;
  const keptRate = confirmed + skipped ? Math.round((100 * confirmed) / (confirmed + skipped)) : null;
  const delta = doneWeek - donePrev;
  const todayMinutes = todaySlots.reduce(
    (n, s) => n + (new Date(s.end_time).getTime() - new Date(s.start_time).getTime()) / 60000,
    0
  );
  const firstName = user?.name?.split(" ")[0];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="h-5 text-[13px] text-muted-foreground">
            {now !== null && today.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
          </p>
          <h2 className="mt-0.5 text-2xl font-semibold tracking-tight">
            {now === null ? "Welcome back" : greeting(new Date(now).getHours())}
            {firstName ? `, ${firstName}` : ""}
          </h2>
          <p className="mt-1 text-[13px] text-muted-foreground">
            {todaySlots.length
              ? `${todaySlots.length} session${todaySlots.length > 1 ? "s" : ""} today, ${formatMinutes(Math.round(todayMinutes))} in total.`
              : "A clear day so far."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href={paths.backlog.getHref()}>Plan from backlog</Link>
          </Button>
          <Button asChild>
            <Link href={paths.tasks.new.getHref()}>
              <PlusIcon /> New task
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 divide-border overflow-hidden rounded-xl border bg-white lg:grid-cols-4 lg:divide-x [&>*:nth-child(-n+2)]:border-b lg:[&>*:nth-child(-n+2)]:border-b-0 [&>*:nth-child(odd)]:border-r lg:[&>*:nth-child(odd)]:border-r-0">
        <Metric
          label="Done, last 7 days"
          value={formatMinutes(doneWeek)}
          hint={progress ? (delta === 0 ? "Same as the week before" : `${delta > 0 ? "+" : "−"}${formatMinutes(Math.abs(delta))} vs the week before`) : undefined}
          tone={delta > 0 ? "up" : delta < 0 ? "down" : undefined}
        />
        <Metric label="Booked, next 7 days" value={formatMinutes(ahead)} hint="Already on the calendar" />
        <Metric label="Sessions done" value={String(confirmed)} hint={`Last ${DAYS_SHOWN} days`} />
        <Metric
          label="Sessions kept"
          value={keptRate === null ? "–" : `${keptRate}%`}
          hint={skipped ? `${skipped} skipped` : "Of confirmed sessions"}
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <Panel>
            <SectionLabel
              count={todaySlots.length || undefined}
              action={
                <Button asChild variant="ghost" size="xs">
                  <Link href={paths.schedule.getHref()}>
                    Calendar <ArrowRightIcon />
                  </Link>
                </Button>
              }
            >
              Today
            </SectionLabel>
            <div className="mt-3">
              <Agenda slots={todaySlots} loading={slotsQuery.isLoading || now === null} now={now ?? 0} />
            </div>
          </Panel>
          <Panel>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SectionLabel>Hours per day</SectionLabel>
              <div className="flex items-center gap-3 text-xs text-muted-foreground">
                <span className="flex items-center gap-1.5"><span className="size-2 rounded-[3px] bg-chart-1" />Confirmed</span>
                <span className="flex items-center gap-1.5"><span className="size-2 rounded-[3px] bg-chart-2" />Booked</span>
              </div>
            </div>
            <div className="mt-4">{progress ? <HoursChart days={progress.days} /> : <div className="h-52 animate-pulse rounded-lg bg-muted" />}</div>
          </Panel>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <Panel>
            <SectionLabel>To confirm</SectionLabel>
            <p className="mt-0.5 mb-3 text-xs text-muted-foreground">How long did you really work? Only confirmed time counts.</p>
            <ConfirmSessions />
          </Panel>
          <Panel className="px-2 md:px-3">
            <div className="px-2">
              <SectionLabel
                count={firstGoals.length || undefined}
                action={
                  <Button asChild variant="ghost" size="xs">
                    <Link href={paths.goals.getHref()}>
                      All goals <ArrowRightIcon />
                    </Link>
                  </Button>
                }
              >
                Goals
              </SectionLabel>
            </div>
            <div className="mt-2 flex flex-col">
              {goals.status === "pending" && <div className="mx-2 h-24 animate-pulse rounded-lg bg-muted" />}
              {goals.status === "success" && firstGoals.length === 0 && (
                <EmptyState
                  icon={TargetIcon}
                  title="No goal yet"
                  hint="A goal turns into sessions you can book."
                  action={
                    <Button asChild size="sm">
                      <Link href={"/add-goal?step=0"}>
                        <PlusIcon /> Add a goal
                      </Link>
                    </Button>
                  }
                />
              )}
              {firstGoals.map((g) => (
                <GoalItem key={g.id} goal={g} dense />
              ))}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
