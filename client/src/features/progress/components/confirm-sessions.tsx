"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CheckCheckIcon, CheckIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/empty-state";
import { errorDetail } from "@/lib/errors";
import { formatMinutes } from "@/lib/dates";
import { goalStyle } from "@/lib/goal-color";
import { useConfirmSession, useSessionsToConfirm, type SessionToConfirm } from "../api/use-progress";

function when(s: SessionToConfirm): string {
  const start = new Date(s.start_time);
  const end = new Date(s.end_time);
  const day = start.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
  const t = (d: Date) => d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  return `${day}, ${t(start)} – ${t(end)}`;
}

function ConfirmRow({ session }: { session: SessionToConfirm }) {
  const confirm = useConfirmSession();
  const [minutes, setMinutes] = useState(String(session.planned_minutes));
  const value = Number(minutes);
  const valid = minutes !== "" && Number.isInteger(value) && value >= 0 && value <= 1440;

  const send = (m: number) =>
    confirm.mutate(
      { id: session.id, minutes: m },
      {
        onSuccess: () => toast.success(m > 0 ? `${formatMinutes(m)} logged` : "Marked as not done"),
        onError: (e) => toast.error(errorDetail(e, "Could not confirm the session")),
      }
    );

  return (
    <li className="flex flex-col gap-2.5 py-3 first:pt-0 last:pb-0" style={goalStyle(session.goal_id)}>
      <div className="flex min-w-0 items-start gap-2.5">
        <span className="goal-dot mt-1.5 size-2 shrink-0 rounded-full" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium">{session.title}</p>
          <p className="tabular text-xs text-muted-foreground">
            {when(session)} · planned {formatMinutes(session.planned_minutes)}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-1.5 pl-4.5">
        <div className="relative">
          <Input
            aria-label={`Minutes worked on ${session.title}`}
            type="number"
            min={0}
            max={1440}
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
            className="tabular h-8 w-24 pr-10"
          />
          <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-subtle-foreground">min</span>
        </div>
        <Button size="sm" disabled={!valid || confirm.isPending} onClick={() => send(value)}>
          <CheckIcon /> Confirm
        </Button>
        <Button size="sm" variant="ghost" disabled={confirm.isPending} onClick={() => send(0)} title="I didn't do it">
          Skipped
        </Button>
      </div>
    </li>
  );
}

/** Started sessions waiting for the user to say what they really did. */
export function ConfirmSessions() {
  const { data, isLoading } = useSessionsToConfirm();

  if (isLoading) return <div className="h-16 animate-pulse rounded-lg bg-muted" />;
  if (!data?.length) {
    return <EmptyState icon={CheckCheckIcon} title="All caught up" hint="Sessions show up here once they start." className="py-5" />;
  }
  return (
    <ul className="flex flex-col divide-y">
      {data.map((s) => (
        <ConfirmRow key={s.id} session={s} />
      ))}
    </ul>
  );
}
