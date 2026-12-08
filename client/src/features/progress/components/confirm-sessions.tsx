"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CheckIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { errorDetail } from "@/lib/errors";
import { formatMinutes } from "@/lib/dates";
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
    <li className="flex flex-col gap-3 rounded-lg border bg-white p-3 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{session.title}</p>
        <p className="text-xs text-muted-foreground">
          {when(session)} · planned {formatMinutes(session.planned_minutes)}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
          Worked
          <Input
            aria-label={`Minutes worked on ${session.title}`}
            type="number"
            min={0}
            max={1440}
            value={minutes}
            onChange={(e) => setMinutes(e.target.value)}
            className="h-8 w-20"
          />
          min
        </label>
        <Button size="sm" disabled={!valid || confirm.isPending} onClick={() => send(value)}>
          <CheckIcon className="size-4" /> Confirm
        </Button>
        <Button size="sm" variant="ghost" disabled={confirm.isPending} onClick={() => send(0)} title="I didn't do it">
          <XIcon className="size-4" /> Skipped
        </Button>
      </div>
    </li>
  );
}

/** Started sessions waiting for the user to say what they really did. */
export function ConfirmSessions() {
  const { data, isLoading } = useSessionsToConfirm();

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading…</p>;
  if (!data?.length) {
    return <p className="text-sm text-muted-foreground">Nothing to confirm. Sessions show up here once they start.</p>;
  }
  return (
    <ul className="flex flex-col gap-2">
      {data.map((s) => (
        <ConfirmRow key={s.id} session={s} />
      ))}
    </ul>
  );
}
