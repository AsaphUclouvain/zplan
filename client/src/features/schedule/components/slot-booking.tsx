"use client";

import Link from "next/link";
import { InboxIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { paths } from "@/config/local-paths";

// YYYY-MM-DDTHH:mm:ss

import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { Slot } from "@/lib/types";
import { isAxiosError } from "axios";
import { toast } from "sonner";
import {
  useDeleteSlot,
  useMoveSlot,
  useScheduleSlots,
  useCreateSlot,
  type UserScheduleSlotPublic,
} from "../api/use-schedule-slots";

// FullCalendar touches window/DOM APIs — never render it on the server.
const SlotCalendar = dynamic(() => import("./slot-calendar"), {
  ssr: false,
});

function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function toSlot(s: UserScheduleSlotPublic): Slot {
  return {
    id: s.id,
    start: s.start_time,
    end: s.end_time,
    // The calendar labels a slot with its session title.
    description: s.title,
    detail: s.detail,
    windowStart: s.window_start ?? null,
    goalId: s.goal_id ?? null,
    windowEnd: s.window_end ?? null,
    confirmed: s.confirmed_minutes != null,
    standalone: s.standalone ?? false,
  };
}

export function SlotBooking() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Dates actuellement visibles dans le calendrier.
  const [visibleDates, setVisibleDates] = useState<string[]>([]);
  const handleVisibleDatesChange = useCallback((dates: string[]) => {
    setVisibleDates(dates);
  }, []);

  // Rendu des slots planifiés depuis le backend.
  const { data: batches } = useScheduleSlots(visibleDates);
  const slots = useMemo<Slot[]>(
    () =>
      (batches ?? []).flatMap((b) =>
        b.scheduled_slots.map((s) => toSlot(s))
      ),
    [batches]
  );

  const createSlot = useCreateSlot();

  useEffect(() => {
    const start = searchParams.get("start");
    const end = searchParams.get("end");
    const workSessionId = searchParams.get("workSessionId");
    if (!start || !end || !workSessionId) return;

    const day = toDateKey(new Date(start));
    createSlot.mutate({ id: workSessionId, day, start_time: start, end_time: end, detail: null });

    const next = new URLSearchParams(searchParams.toString());
    next.delete("start");
    next.delete("end");
    next.delete("workSessionId");
    next.delete("title");
    next.delete("min_duration");
    router.replace(`/schedule${next.toString() ? `?${next.toString()}` : ""}`, { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]); // drop createSlot from deps — mutate is stable enough to call imperatively, and including the mutation object is what's driving the loop

  const deleteSlot = useDeleteSlot();
  const moveSlot = useMoveSlot();

  return (
    <div className="flex w-full flex-col gap-4">
      <PageHeader
        title="Calendar"
        description="Your week, with every session you booked."
        actions={
          <Button asChild variant="outline">
            <Link href={paths.backlog.getHref()}>
              <InboxIcon /> Backlog
            </Link>
          </Button>
        }
      />

      <SlotCalendar
        slots={slots}
        onVisibleDatesChange={handleVisibleDatesChange}
        unavailableRanges={[]}
        onCreateSlot={({ start, end }) => {
          // An empty time was chosen: pick its session in the backlog. The
          // slot is only booked once a session fits (back with workSessionId).
          const params = new URLSearchParams({ start, end });
          router.push(`/backlog?${params.toString()}`);
        }}
        onDeleteSlot={async (id) => {
          await deleteSlot.mutateAsync(id);
        }}
        onUpdateSlot={async ({ id, start, end }) => {
          try {
            await moveSlot.mutateAsync({
              id,
              day: toDateKey(new Date(start)),
              start_time: start,
              end_time: end,
            });
          } catch (error) {
            const detail = isAxiosError(error) ? error.response?.data?.detail : undefined;
            toast.error(typeof detail === "string" ? detail : "Could not move the slot");
            // Rethrow so the calendar puts the slot back where it was.
            throw error;
          }
        }}
      />
    </div>
  );
}
