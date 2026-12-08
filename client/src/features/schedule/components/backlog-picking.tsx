"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import { PlusIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { errorDetail } from "@/lib/errors";
import { inWindow, toDateKey } from "@/lib/dates";
import { paths } from "@/config/local-paths";
import type { WorkSessionPublic } from "../api/use-backlog";
import { useBacklog, useDeleteWorkSession, useMoveBacklogWorkSession } from "../api/use-backlog";
import type { BacklogDrop } from "./backlog-calendar";

const BacklogCalendar = dynamic(() => import("./backlog-calendar"), { ssr: false });

function durationMinutes(start: string, end: string): number {
  return (new Date(end).getTime() - new Date(start).getTime()) / 60_000;
}

function formatSlot(start: string, end: string): string {
  const s = new Date(start);
  const e = new Date(end);
  const t = (d: Date) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return `${s.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}, ${t(s)} – ${t(e)}`;
}

/** The session list with `drop` applied: moved to its day at its place, both days renumbered. */
function applyDrop(list: WorkSessionPublic[], drop: BacklogDrop): WorkSessionPublic[] {
  const moving = list.find((s) => s.id === drop.id);
  if (!moving) return list;
  const byDay = (date: string) =>
    list.filter((s) => s.date === date && s.id !== drop.id).sort((a, b) => a.order - b.order);
  const target = byDay(drop.date);
  target.splice(drop.order, 0, { ...moving, date: drop.date });
  const renumbered = new Map(target.map((s, i) => [s.id, { ...s, order: i }]));
  byDay(moving.date).forEach((s, i) => {
    if (!renumbered.has(s.id)) renumbered.set(s.id, { ...s, order: i });
  });
  return list.map((s) => renumbered.get(s.id) ?? s);
}

export function BacklogPicking() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [visibleDates, setVisibleDates] = useState<string[]>([]);
  const handleVisibleDatesChange = useCallback((dates: string[]) => setVisibleDates(dates), []);
  const { data: batches, isLoading } = useBacklog(visibleDates);
  const moveWorkSession = useMoveBacklogWorkSession();
  const deleteWorkSession = useDeleteWorkSession();

  // A drop or a delete shows at once: the edited list holds until the
  // server sends the backlog again, which then replaces it.
  const serverSessions = useMemo(() => batches?.flatMap((b) => b.work_sessions) ?? [], [batches]);
  const [edited, setEdited] = useState<{ base: typeof batches; list: WorkSessionPublic[] } | null>(null);
  const sessions = edited && edited.base === batches ? edited.list : serverSessions;
  const setSessions = (update: (prev: WorkSessionPublic[]) => WorkSessionPublic[]) =>
    setEdited({ base: batches, list: update(sessions) });

  // A slot chosen on /schedule (start/end in the URL): pick the session for it.
  const start = searchParams.get("start");
  const end = searchParams.get("end");
  const picking = Boolean(start && end);
  const slotDuration = start && end ? durationMinutes(start, end) : 0;
  const slotDay = start ? toDateKey(new Date(start)) : undefined;

  // A session fits when its minimum fits the slot and the slot's day is in its window.
  const eligibleWorkSessionIds =
    picking && slotDay
      ? new Set(
          sessions
            .filter((s) => s.min_duration <= slotDuration && inWindow(slotDay, s.window_start, s.window_end))
            .map((s) => s.id)
        )
      : undefined;

  const handlePickWorkSession = (id: string) => {
    if (!start || !end) return;
    const session = sessions.find((s) => s.id === id);
    if (!session || !eligibleWorkSessionIds?.has(id)) return;
    const params = new URLSearchParams({
      start,
      end,
      workSessionId: session.id,
      title: session.title,
      min_duration: String(session.min_duration),
    });
    router.push(`/schedule?${params.toString()}`);
  };

  const handleMove = async (drop: BacklogDrop) => {
    setSessions((prev) => applyDrop(prev, drop));
    try {
      await moveWorkSession.mutateAsync(drop);
    } catch (error) {
      setEdited(null);
      toast.error(errorDetail(error, "Could not move the session"));
      throw error;
    }
  };

  const handleDelete = async (id: string) => {
    setSessions((prev) => prev.filter((s) => s.id !== id));
    try {
      await deleteWorkSession.mutateAsync(id);
    } catch (error) {
      setEdited(null);
      toast.error(errorDetail(error, "Could not delete the session"));
    }
  };

  return (
    <div className="flex flex-col gap-4">
      {picking && start && end ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-primary/30 bg-primary/5 px-4 py-3 text-sm">
          <div className="flex-1">
            <p className="font-medium">Pick a session for {formatSlot(start, end)}</p>
            <p className="text-muted-foreground">
              Sessions that need at most {Math.round(slotDuration)} min and may go on that day can be picked.
            </p>
          </div>
          <Button variant="ghost" size="sm" asChild>
            <Link href={paths.schedule.getHref()}>
              <XIcon className="size-4" /> Cancel
            </Link>
          </Button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground">
            Sessions waiting for a slot. Order them freely, then book them from the schedule.
          </p>
          <Button asChild>
            <Link href={paths.tasks.new.getHref()}>
              <PlusIcon className="size-4" /> New task
            </Link>
          </Button>
        </div>
      )}

      {isLoading && <p className="text-sm text-muted-foreground">Loading sessions…</p>}

      <BacklogCalendar
        workSessions={sessions}
        onVisibleDatesChange={handleVisibleDatesChange}
        eligibleWorkSessionIds={eligibleWorkSessionIds}
        pickingDay={slotDay}
        onMoveWorkSession={handleMove}
        onDeleteWorkSession={handleDelete}
        onPickWorkSession={handlePickWorkSession}
      />
    </div>
  );
}
