"use client";

import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon } from "lucide-react";
import { useState, useMemo, useCallback, useEffect } from "react";
import type { WorkSessionPublic } from "../api/use-backlog";
import { useRollingWindow } from "../hooks/use-rolling-window";
import { addDays, inWindow, toDateKey } from "@/lib/dates";
import { paths } from "@/config/local-paths";

import { goalColor } from "@/lib/goal-color";
import styles from "./backlog-calendar.module.css";

/** A session dropped on a day at a place among that day's sessions. */
export interface BacklogDrop {
  id: string;
  date: string;
  order: number;
}

interface BacklogCalendarProps {
  workSessions: WorkSessionPublic[];
  onDeleteWorkSession?: (id: string) => void | Promise<void>;
  onMoveWorkSession?: (drop: BacklogDrop) => void | Promise<void>;
  onPickWorkSession?: (id: string) => void;
  /** While picking a session for a slot: the slot's day, to show which sessions may go there. */
  pickingDay?: string;
  busy?: boolean;
  /** True while the sessions load: the columns show placeholders. */
  loading?: boolean;
  /** Only these sessions can be picked; the others are greyed out. */
  eligibleWorkSessionIds?: Set<string>;
  /** The days (YYYY-MM-DD) on screen, for the parent to load. */
  onVisibleDatesChange?: (dates: string[]) => void;
}

// Taller cards for longer sessions.
const WORK_SESSION_BASE_HEIGHT = 40;
const WORK_SESSION_HEIGHT_PER_MINUTE = 0.3;

function workSessionHeight(minDuration: number): number {
  return WORK_SESSION_BASE_HEIGHT + Math.min(minDuration, 240) * WORK_SESSION_HEIGHT_PER_MINUTE;
}

function formatDayHeader(d: Date): { weekday: string; day: string } {
  return {
    weekday: d.toLocaleDateString("en-US", { weekday: "short" }),
    day: d.toLocaleDateString("en-US", { day: "numeric" }),
  };
}

function durationLabel(min: number): string {
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)} h${min % 60 ? ` ${min % 60}` : ""}`;
}

/**
 * The backlog: pending sessions per day. Drag a card to any day from today
 * on, before or after any other card: the backlog has no window. The window
 * only applies when the session is booked on the calendar.
 */
export default function BacklogCalendar({
  workSessions,
  onDeleteWorkSession,
  onMoveWorkSession,
  onPickWorkSession,
  pickingDay,
  busy = false,
  loading = false,
  eligibleWorkSessionIds,
  onVisibleDatesChange,
}: BacklogCalendarProps) {
  const { startOfToday, visibleDays } = useRollingWindow();
  const [windowOffset, setWindowOffset] = useState(0);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  // Where the dragged card would land: the day and the index in it.
  const [dropTarget, setDropTarget] = useState<{ date: string; index: number } | null>(null);
  const [pending, setPending] = useState(false);
  const isBusy = busy || pending;

  const days = useMemo(() => {
    const base = addDays(startOfToday, windowOffset);
    return Array.from({ length: visibleDays }, (_, i) => addDays(base, i));
  }, [startOfToday, windowOffset, visibleDays]);

  const workSessionsByDay = useMemo(() => {
    const map = new Map<string, WorkSessionPublic[]>();
    for (const t of workSessions) {
      const arr = map.get(t.date) ?? [];
      arr.push(t);
      map.set(t.date, arr);
    }
    for (const arr of map.values()) arr.sort((a, b) => a.order - b.order);
    return map;
  }, [workSessions]);

  const startOfTodayKey = useMemo(() => toDateKey(startOfToday), [startOfToday]);

  useEffect(() => {
    onVisibleDatesChange?.(days.map(toDateKey));
  }, [days, onVisibleDatesChange]);

  const handleDelete = async (id: string) => {
    if (!onDeleteWorkSession || isBusy) return;
    setPending(true);
    try {
      await onDeleteWorkSession(id);
    } finally {
      setPending(false);
    }
  };

  const endDrag = () => {
    setDraggingId(null);
    setDropTarget(null);
  };

  const handleDrop = useCallback(
    async (date: string, index: number) => {
      const id = draggingId;
      endDrag();
      const session = workSessions.find((t) => t.id === id);
      if (!session || !onMoveWorkSession) return;
      // Index among the day's other sessions (the dragged one taken out).
      const others = (workSessionsByDay.get(date) ?? []).filter((t) => t.id !== session.id);
      const fromIndex = (workSessionsByDay.get(date) ?? []).findIndex((t) => t.id === session.id);
      const order = fromIndex !== -1 && fromIndex < index ? index - 1 : index;
      const clamped = Math.max(0, Math.min(order, others.length));
      if (session.date === date && fromIndex === clamped) return;
      setPending(true);
      try {
        await onMoveWorkSession({ id: session.id, date, order: clamped });
      } catch {
        // The parent rolls back and says why.
      } finally {
        setPending(false);
      }
    },
    [draggingId, workSessions, workSessionsByDay, onMoveWorkSession]
  );

  return (
    <div className={styles.wrap}>
      <div className={styles.toolbar}>
        <div className={styles.calNav}>
          <button type="button" className={styles.navBtn} onClick={() => setWindowOffset((o) => Math.max(0, o - visibleDays))} disabled={isBusy || windowOffset === 0} aria-label="Earlier days">
            <ChevronLeftIcon className="size-4" />
          </button>
          <button type="button" className={styles.navBtn} onClick={() => setWindowOffset(0)} disabled={isBusy || windowOffset === 0}>
            Today
          </button>
          <button type="button" className={styles.navBtn} onClick={() => setWindowOffset((o) => o + visibleDays)} disabled={isBusy} aria-label="Later days">
            <ChevronRightIcon className="size-4" />
          </button>
        </div>
        <p className={styles.hint}>Drag a session to any day, in any order.</p>
      </div>

      <div className={styles.grid} role="grid" aria-label="Backlog">
        {days.map((day) => {
          const key = toDateKey(day);
          const dayWorkSessions = workSessionsByDay.get(key) ?? [];
          const past = key < startOfTodayKey;
          const header = formatDayHeader(day);
          const isToday = key === startOfTodayKey;
          const dayMinutes = dayWorkSessions.reduce((n, t) => n + t.min_duration, 0);
          const showSlot = (index: number) => draggingId && dropTarget?.date === key && dropTarget.index === index;

          return (
            <div
              key={key}
              className={`${styles.dayCol} ${past ? styles.dayColPast : ""} ${isToday ? styles.dayColToday : ""} ${pickingDay === key ? styles.dayColPicking : ""}`}
              onDragOver={(e) => {
                if (past || !draggingId) return;
                e.preventDefault();
                // Over the column but below the cards: last place.
                if (e.target === e.currentTarget || (e.target as HTMLElement).dataset.dayBody !== undefined) {
                  setDropTarget({ date: key, index: dayWorkSessions.length });
                }
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (past || !draggingId) return;
                handleDrop(key, dropTarget?.date === key ? dropTarget.index : dayWorkSessions.length);
              }}
            >
              <div className={styles.dayHeader}>
                <span className={styles.dayWeekday}>{header.weekday}</span>
                <span className={styles.dayDate}>{header.day}</span>
                {dayMinutes > 0 && <span className={styles.dayLoad}>{durationLabel(dayMinutes)}</span>}
              </div>
              <div className={styles.dayBody} data-day-body>
                {loading && dayWorkSessions.length === 0 && (
                  <>
                    <div className={styles.skeleton} style={{ height: 52 }} />
                    <div className={styles.skeleton} style={{ height: 38, opacity: 0.6 }} />
                  </>
                )}
                {dayWorkSessions.map((t, index) => {
                  const selectable = !past && (!eligibleWorkSessionIds || eligibleWorkSessionIds.has(t.id));
                  const outOfWindow = pickingDay ? !inWindow(pickingDay, t.window_start, t.window_end) : false;
                  const content = (
                    <>
                      <span className={styles.workSessionTitle}>{t.title}</span>
                      <span className={styles.workSessionMeta}>
                        {t.standalone ? "Task" : "Goal"} · {durationLabel(t.min_duration)}
                        {pickingDay && outOfWindow && " · not this day"}
                      </span>
                    </>
                  );
                  return (
                    <div key={t.id} className={styles.cardSlot}>
                      {showSlot(index) && <div className={styles.dropLine} aria-hidden />}
                      <div
                        role={onPickWorkSession && eligibleWorkSessionIds ? "button" : undefined}
                        tabIndex={selectable && eligibleWorkSessionIds ? 0 : undefined}
                        className={`${styles.workSession} ${t.standalone ? styles.workSessionTask : ""} ${past ? styles.workSessionPast : ""} ${!selectable && eligibleWorkSessionIds ? styles.workSessionDisabled : ""} ${draggingId === t.id ? styles.workSessionDragging : ""}`}
                        style={{ minHeight: workSessionHeight(t.min_duration), ["--g" as string]: goalColor(t.standalone ? null : t.goal_id) }}
                        draggable={!isBusy && !past && !eligibleWorkSessionIds}
                        data-work-session={t.id}
                        onClick={() => {
                          if (eligibleWorkSessionIds && selectable) onPickWorkSession?.(t.id);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && eligibleWorkSessionIds && selectable) onPickWorkSession?.(t.id);
                        }}
                        onDragStart={(e) => {
                          e.dataTransfer.effectAllowed = "move";
                          e.dataTransfer.setData("text/plain", t.id);
                          setDraggingId(t.id);
                        }}
                        onDragEnd={endDrag}
                        onDragOver={(e) => {
                          if (past || !draggingId) return;
                          e.preventDefault();
                          e.stopPropagation();
                          const box = e.currentTarget.getBoundingClientRect();
                          const after = e.clientY > box.top + box.height / 2;
                          setDropTarget({ date: key, index: after ? index + 1 : index });
                        }}
                      >
                        {/* Outside picking, a task's card opens its page. */}
                        {t.standalone && !eligibleWorkSessionIds ? (
                          <Link href={paths.tasks.detail.getHref(t.id)} className={styles.workSessionLink} draggable={false}>
                            {content}
                          </Link>
                        ) : (
                          <div className={styles.workSessionLink}>{content}</div>
                        )}
                        {t.standalone && !eligibleWorkSessionIds && (
                          <button
                            type="button"
                            className={styles.workSessionRemove}
                            aria-label={`Delete ${t.title}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!past) handleDelete(t.id);
                            }}
                          >
                            ×
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
                {showSlot(dayWorkSessions.length) && <div className={styles.dropLine} aria-hidden />}
                {!past && !eligibleWorkSessionIds && (
                  <Link href={paths.tasks.new.getHref(key)} className={styles.addLink} aria-label={`New task on ${header.weekday} ${header.day}`}>
                    <PlusIcon className="size-3.5" /> Task
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
