"use client";

import type { CSSProperties } from "react";
import { useMemo, useRef, useState, useCallback } from "react";
import FullCalendar from "@fullcalendar/react";
import timeGridPlugin from "@fullcalendar/react/timegrid";
import interactionPlugin from "@fullcalendar/react/interaction";
import themePlugin from "@fullcalendar/react/themes/classic";
import "@fullcalendar/react/skeleton.css";
import "@fullcalendar/react/themes/classic/theme.css";
import "@fullcalendar/react/themes/classic/palette.css";
import type {
  CalendarRef,
  EventClickInfo,
  EventChangeInfo,
  DateSelectInfo,
  DateClickInfo,
  EventDisplayInfo,
  EventSourceInput,
  SlotHeaderInfo,
  DayHeaderInfo,
  DayLaneInfo,
  DateSpanApi,
  DatesSetInfo,
} from "@fullcalendar/react";

import type {
  Slot,
  ReservedSlot,
  UnavailableRange,
  CreateSlotInput,
  UpdateSlotInput,
} from "@/lib/types";

import { inWindow, toDateKey, windowLabel } from "@/lib/dates";
import { formatHour, useTimeFormat } from "@/lib/preferences";
import { goalColor } from "@/lib/goal-color";
import styles from "./slot-calendar.module.css";
import { useRollingWindow } from "../hooks/use-rolling-window";

// A theme token (globals.css), so the past part of today follows light and dark.
const UNAVAILABLE_COLOR = "var(--unavailable)";
/** A tap books the same length a mouse click does: one snap step. */
const TAP_SLOT_MS = 15 * 60 * 1000;
/** Press this long on a phone to drag out a longer range or move a slot. */
const TOUCH_HOLD_MS = 350;

/** Last day an event covers: an end at midnight belongs to the day before. */
function lastDayOf(start: Date, end: Date): string {
  const last = new Date(end.getTime() - 1);
  return toDateKey(last < start ? start : last);
}


interface SlotCalendarProps {
  /** Slots the current user owns — draggable, resizable, deletable. */
  slots: Slot[];
  /** Slots booked by other people — read only. */
  reservedSlots?: ReservedSlot[];
  /** Ranges the user simply cannot select (e.g. past, closed hours). */
  unavailableRanges?: UnavailableRange[];

  onCreateSlot?: (input: CreateSlotInput) => void | Promise<void>;
  onDeleteSlot?: (id: string) => void | Promise<void>;
  onUpdateSlot?: (input: UpdateSlotInput) => void | Promise<void>;

  /** True while a mutation is in flight — disables further edits. */
  busy?: boolean;

  /** Remonte les dates (YYYY-MM-DD) actuellement visibles. */
  onVisibleDatesChange?: (dates: string[]) => void;
}

export default function SlotCalendar({
  slots,
  reservedSlots = [],
  unavailableRanges = [],
  onCreateSlot,
  onDeleteSlot,
  onUpdateSlot,
  busy = false,
  onVisibleDatesChange,
}: SlotCalendarProps) {
  const calendarRef = useRef<CalendarRef>(null);
  const [pending, setPending] = useState(false);
  const locked = busy || pending;
  const { now, startOfToday, visibleDays } = useRollingWindow();
  const timeFormat = useTimeFormat();
  // The window of the slot being dragged: other days are dimmed meanwhile.
  const [dragWindow, setDragWindow] = useState<{ start: string; end: string | null } | null>(null);
  // FullCalendar selects on touch only after a long press, so a quick finger
  // tap gives just a dateClick. We remember how the last press started.
  const lastPointerType = useRef<string>("mouse");
  const lastSelectAt = useRef(0);

  const eventSources: EventSourceInput[] = useMemo(
    () => [
      {
        id: "unavailable",
        editable: false,
        events: unavailableRanges.map((r, i) => ({
            id: `unavailable-${i}`,
            start: r.start,
            end: r.end,
            display: "background",
            color: r.color,
        })),
      },
      {
        id: "past-blocked",
        editable: false,
        color:"red",
        events: [
          {
            id: "past-today",
            start: startOfToday.toISOString(),
            end: now.toISOString(),
            display: "background",
            color: UNAVAILABLE_COLOR,
          },
        ],
      },
      {
        id: "mine",
        color: "transparent",
        events: slots.map((s) => ({
          id: s.id,
          start: s.start,
          end: s.end,
          // A confirmed or started session stays where it is.
          editable: !s.confirmed && new Date(s.start) > now,
          extendedProps: {
            kind: "mine",
            description: s.description,
            detail: s.detail,
            windowStart: s.windowStart ?? null,
            windowEnd: s.windowEnd ?? null,
            confirmed: Boolean(s.confirmed),
            color: goalColor(s.goalId),
          },
        })),
      },
      {
        id: "reserved",
        editable: false,
        events: reservedSlots.map((s) => ({
          id: s.id,
          start: s.start,
          end: s.end,
          extendedProps: {
            kind: "reserved",
            description: s.description,
            detail: s.detail,
          },
        })),
      },
    ],
    [slots, reservedSlots, unavailableRanges, startOfToday, now]
  );

  async function createSlot(start: string, end: string) {
    if (locked || !onCreateSlot) return;
    setPending(true);
    try {
      await onCreateSlot({ start, end });
    } finally {
      setPending(false);
    }
  }

  async function handleSelect(info: DateSelectInfo) {
    lastSelectAt.current = Date.now();
    calendarRef.current?.getApi()?.unselect();
    await createSlot(info.startStr, info.endStr);
  }

  /** True when [start, end) overlaps one of my slots or someone's booking. */
  function overlapsBooked(start: Date, end: Date) {
    return [...slots, ...reservedSlots].some(
      (s) => new Date(s.start) < end && new Date(s.end) > start
    );
  }

  // A finger tap on an empty time books it like a mouse click does.
  async function handleDateClick(info: DateClickInfo) {
    if (lastPointerType.current !== "touch" && lastPointerType.current !== "pen") return;
    // A long press already selected this time.
    if (Date.now() - lastSelectAt.current < 1000) return;
    if (info.allDay) return;
    const start = info.date;
    const end = new Date(start.getTime() + TAP_SLOT_MS);
    if (start < now || overlapsBooked(start, end)) return;
    const api = calendarRef.current?.getApi();
    const iso = (d: Date) => (api ? api.formatIso(d) : d.toISOString());
    await createSlot(iso(start), iso(end));
  }

  async function handleEventChange(info: EventChangeInfo) {
    if (info.event.extendedProps.kind !== "mine" || !onUpdateSlot) {
      info.revert();
      return;
    }
    setPending(true);
    try {
      await onUpdateSlot({
        id: info.event.id,
        start: info.event.startStr,
        end: info.event.endStr,
      });
    } catch {
      info.revert();
    } finally {
      setPending(false);
    }
  }

  async function handleEventClick(info: EventClickInfo) {
    const target = info.jsEvent.target as HTMLElement;
    if (!target.closest("[data-slot-remove]")) return;
    if (info.event.extendedProps.kind !== "mine" || info.event.extendedProps.confirmed || !onDeleteSlot || locked) return;
    setPending(true);
    try {
      await onDeleteSlot(info.event.id);
    } finally {
      setPending(false);
    }
  }

  function renderEvent(arg: EventDisplayInfo) {
    const { kind, description: evDescription, detail: evDetail, confirmed, color } = arg.event
      .extendedProps as {
      kind: "mine" | "reserved";
      description: string;
      detail: string | null;
      confirmed?: boolean;
      color?: string;
    };
    const isMine = kind === "mine";

    return (
      <div
        className={`${styles.stub} ${isMine ? styles.stubMine : styles.stubReserved} ${confirmed ? styles.stubDone : ""}`}
        style={color ? ({ ["--g" as string]: color } as CSSProperties) : undefined}
      >
        <span className={styles.stubTime}>{arg.timeText}</span>
        {evDescription && (
          <span className={styles.stubDescription}>{evDescription}</span>
        )}
        {evDetail && (
          <span className={styles.stubMeta}>
            {evDetail}
          </span>
        )}
        {isMine && !confirmed && (
          <span className={styles.stubRemove} data-slot-remove aria-hidden>
            ×
          </span>
        )}
      </div>
    );
}

  // Remonte les dates visibles au parent (chargement des slots depuis l'API).
  const handleDatesSet = useCallback((info: DatesSetInfo) => {
    const dates: string[] = [];
    const cursor = new Date(info.start);
    while (cursor < info.end) {
      const y = cursor.getFullYear();
      const m = String(cursor.getMonth() + 1).padStart(2, "0");
      const d = String(cursor.getDate()).padStart(2, "0");
      dates.push(`${y}-${m}-${d}`);
      cursor.setDate(cursor.getDate() + 1);
    }
    onVisibleDatesChange?.(dates);
  }, [onVisibleDatesChange]);

  return (
    <div className={styles.wrap}>
      <div className={styles.toolbar}>
        <span className={styles.toolbarHint}>
          {dragWindow
            ? `This session can move within ${windowLabel(dragWindow.start, dragWindow.end)}`
            : "Tap or select an empty time to book a session. Drag a slot to move it inside its window (on a phone, press and hold first)."}
        </span>
        {locked && <span className={styles.savingTag}>Saving…</span>}
      </div>

      <div
        className={styles.calendarShell}
        onPointerDownCapture={(e) => {
          lastPointerType.current = e.pointerType;
        }}
      >
        <FullCalendar
          ref={calendarRef}
          plugins={[themePlugin, timeGridPlugin, interactionPlugin]}
          initialView="timeGridRolling7"
          duration={{ days: visibleDays }}
          views={{
            timeGridRolling7: {
              type: "timeGrid",
              dateAlignment: "day",
              dateIncrement: { days: visibleDays },
            },
          }}
          headerToolbar={{ start: "title", center: "", end: "today prev,next" }}
          // Open on the working day, not midnight; the grid scrolls inside
          // a frame the height of the screen, like a desktop calendar.
          scrollTime="07:30:00"
          height="max(560px, calc(100dvh - 15rem))"
          firstDay={1}
          allDaySlot={false}
          slotDuration="00:30:00"
          snapDuration="00:15:00"
          slotHeaderInterval="01:00:00"
          slotHeaderContent={(d: SlotHeaderInfo) => formatHour(d.date, timeFormat)}
          eventTimeFormat={{ hour: "numeric", minute: "2-digit", hour12: timeFormat === "12h" }}
          dayLaneClass={(info: DayLaneInfo) =>
            info.isPast
              ? styles.dayPast
              : dragWindow && !inWindow(toDateKey(info.date), dragWindow.start, dragWindow.end)
                ? styles.dayOutOfWindow
                : ""
          }
          dayHeaderClass={(info: DayHeaderInfo) => (info.isPast ? styles.dayHeaderPast : "")}
          dayHeaderContent={(d: DayHeaderInfo) => (
            <span className={styles.dayHead}>
              <span>{d.date.toLocaleDateString("en-US", { weekday: "short" })}</span>
              <span className={d.isToday ? styles.dayNumToday : styles.dayNum}>{d.date.getDate()}</span>
            </span>
          )}
          selectable={!locked}
          selectMirror
          selectLongPressDelay={TOUCH_HOLD_MS}
          eventLongPressDelay={TOUCH_HOLD_MS}
          selectAllow={(span: DateSpanApi) => span.start >= now}
          editable={!locked}
          // A booked slot moves only inside its window, earlier or later.
          eventAllow={(span: DateSpanApi, event) => {
            if (!event || event.extendedProps.kind !== "mine") return false;
            if (span.start < now) return false;
            const { windowStart, windowEnd } = event.extendedProps as { windowStart: string | null; windowEnd: string | null };
            return (
              inWindow(toDateKey(span.start), windowStart, windowEnd) &&
              inWindow(lastDayOf(span.start, span.end), windowStart, windowEnd)
            );
          }}
          eventDragStart={(info) => {
            const { windowStart, windowEnd } = info.event.extendedProps as { windowStart: string | null; windowEnd: string | null };
            setDragWindow(windowStart ? { start: windowStart, end: windowEnd } : null);
          }}
          eventDragStop={() => setDragWindow(null)}
          eventOverlap={(stillEvent) => stillEvent.source?.id === "unavailable"}
          selectOverlap={(event) => event.source?.id === "unavailable"}
          eventSources={eventSources}
          datesSet={handleDatesSet}
          select={handleSelect}
          dateClick={handleDateClick}
          eventChange={handleEventChange}
          eventClick={handleEventClick}
          eventContent={renderEvent}
        />
      </div>
    </div>
  );
}