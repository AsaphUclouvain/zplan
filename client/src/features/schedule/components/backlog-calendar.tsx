"use client";

import { useState, useMemo, useCallback, useRef, useEffect } from "react";
import type { WorkSessionPublic } from "../api/use-backlog";
import { useRollingWindow } from "../hooks/use-rolling-window";

import styles from "./backlog-calendar.module.css";

interface ReorderUpdate {
  id: string;
  order: number;
  date: string;
}

interface BacklogCalendarProps {
  workSessions: WorkSessionPublic[];
  onAddWorkSession?: (title: string, date: string, min_duration: number) => void | Promise<void>;
  onDeleteWorkSession?: (id: string) => void | Promise<void>;
  onReorderWorkSessions?: (updates: ReorderUpdate[]) => void | Promise<void>;
  onPickWorkSession?: (id: string) => void;
  busy?: boolean;
  /** Si fourni, seules les sessions dont l'id figure dans cet ensemble peuvent
   *  être sélectionnées (clic). Les autres sont affichées en grisé. */
  eligibleWorkSessionIds?: Set<string>;
  /** Remonte les dates (YYYY-MM-DD) des jours actuellement affichés. */
  onVisibleDatesChange?: (dates: string[]) => void;
}

const DAY_MS = 86_400_000;

// Hauteur d'une session en fonction de sa durée (minutes) : une base + une
// échelle proportionnelle, pour que les sessions plus longues soient plus hautes.
const WORK_SESSION_BASE_HEIGHT = 36;
const WORK_SESSION_HEIGHT_PER_MINUTE = 0.4;

function workSessionHeight(minDuration: number): number {
  return Math.max(WORK_SESSION_BASE_HEIGHT, WORK_SESSION_BASE_HEIGHT + minDuration * WORK_SESSION_HEIGHT_PER_MINUTE);
}

function toDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDays(d: Date, n: number): Date {
  const copy = new Date(d);
  copy.setDate(copy.getDate() + n);
  return copy;
}

function isPastDay(dayKey: string, startOfTodayKey: string): boolean {
  return dayKey < startOfTodayKey;
}

function formatDayHeader(d: Date): string {
  return d.toLocaleDateString("en-US", { weekday: "short", day: "numeric" });
}

export default function BacklogCalendar({
  workSessions,
  onAddWorkSession,
  onDeleteWorkSession,
  onReorderWorkSessions,
  onPickWorkSession,
  busy = false,
  eligibleWorkSessionIds,
  onVisibleDatesChange,
}: BacklogCalendarProps) {
  const { startOfToday, visibleDays } = useRollingWindow();

  // Date de référence de la fenêtre affichée (offset de navigation en jours).
  const [windowOffset, setWindowOffset] = useState(0);
  const locked = busy;

  // Session en cours de drag (pour le feedback visuel).
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);

  const [pending, setPending] = useState(false);
  const [draft, setDraft] = useState("");
  const isBusy = locked || pending;

  // Jours visibles dans la fenêtre, à partir d'aujourd'hui + offset.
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
    for (const arr of map.values()) {
      arr.sort((a, b) => a.order - b.order);
    }
    return map;
  }, [workSessions]);

  const startOfTodayKey = useMemo(() => toDateKey(startOfToday), [startOfToday]);

  // Remonte les dates affichées au parent (pour charger les sessions depuis l'API).
  useEffect(() => {
    onVisibleDatesChange?.(days.map(toDateKey));
  }, [days, onVisibleDatesChange]);

  const handleAdd = async () => {
    const title = draft.trim();
    if (!title || !onAddWorkSession || isBusy) return;
    setPending(true);
    try {
      await onAddWorkSession(title, startOfTodayKey, 120);
      setDraft("");
    } finally {
      setPending(false);
    }
  };

  const handleWorkSessionClick = (id: string) => {
    onPickWorkSession?.(id);
  };

  const handleDelete = async (id: string) => {
    if (!onDeleteWorkSession || isBusy) return;
    setPending(true);
    try {
      await onDeleteWorkSession(id);
    } finally {
      setPending(false);
    }
  };

  // Drop d'une session sur un jour : déplace la session, recalcule l'ordre des
  // sessions du jour d'arrivée (et du jour de départ si différent).
  const handleDrop = useCallback(
    async (workSessionId: string, targetDate: string) => {
      setDraggingId(null);
      setDropTarget(null);
      const workSession = workSessions.find((t) => t.id === workSessionId);
      if (!workSession || !onReorderWorkSessions) return;
      if (workSession.date === targetDate) return;

      const sourceWorkSessions = workSessions.filter((t) => t.date === workSession.date && t.id !== workSessionId);
      const targetWorkSessions = workSessions.filter((t) => t.date === targetDate && t.id !== workSessionId);

      const updates: ReorderUpdate[] = [
        // La session déposée prend la dernière position du jour cible.
        { id: workSessionId, order: targetWorkSessions.length, date: targetDate },
      ];
      targetWorkSessions.forEach((t, i) => {
        updates.push({ id: t.id, order: i, date: t.date });
      });
      sourceWorkSessions.forEach((t, i) => {
        updates.push({ id: t.id, order: i, date: t.date });
      });

      setPending(true);
      try {
        await onReorderWorkSessions(updates);
      } catch {
        // Laisser la liste telle quelle ; le parent peut annuler.
      } finally {
        setPending(false);
      }
    },
    [workSessions, onReorderWorkSessions]
  );

  return (
    <div className={styles.wrap}>
      <div className={styles.toolbar}>
        <input
          className={styles.input}
          placeholder="New work session…"
          value={draft}
          disabled={isBusy}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleAdd();
          }}
        />
        <button className={styles.addBtn} disabled={isBusy || !draft.trim()} onClick={handleAdd}>
          Add
        </button>
      </div>

      <div className={styles.calNav}>
        <button
          type="button"
          className={styles.navBtn}
          onClick={() => setWindowOffset((o) => o - visibleDays)}
          disabled={isBusy}
        >
          ‹
        </button>
        <button
          type="button"
          className={styles.navBtn}
          onClick={() => setWindowOffset(0)}
          disabled={isBusy || windowOffset === 0}
        >
          Today
        </button>
        <button
          type="button"
          className={styles.navBtn}
          onClick={() => setWindowOffset((o) => o + visibleDays)}
          disabled={isBusy}
        >
          ›
        </button>
      </div>

      <div className={styles.grid} role="grid" aria-label="Backlog">
        {days.map((day) => {
          const key = toDateKey(day);
          const dayWorkSessions = workSessionsByDay.get(key) ?? [];
          const past = isPastDay(key, startOfTodayKey);
          return (
            <div
              key={key}
              className={`${styles.dayCol} ${past ? styles.dayColPast : ""}`}
              onDragOver={(e) => {
                // On n'autorise jamais un drop sur un jour passé.
                if (!past && draggingId) e.preventDefault();
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (past) return;
                handleDrop(draggingId ?? "", key);
              }}
            >
              <div className={`${styles.dayHeader} ${past ? styles.dayHeaderPast : ""}`}>
                {formatDayHeader(day)}
              </div>
              <div className={styles.dayBody}>
                {dayWorkSessions.map((t) => {
                  const selectable = !past && (!eligibleWorkSessionIds || eligibleWorkSessionIds.has(t.id));
                  return (
                    <div
                      key={t.id}
                      className={`${styles.workSession} ${past ? styles.workSessionPast : ""} ${!selectable && eligibleWorkSessionIds ? styles.workSessionDisabled : ""} ${draggingId === t.id ? styles.workSessionDragging : ""}`}
                      style={{ minHeight: workSessionHeight(t.min_duration) }}
                      draggable={!isBusy && !past}
                      onClick={() => {
                        if (selectable) handleWorkSessionClick(t.id);
                      }}
                      onDragStart={() => setDraggingId(t.id)}
                      onDragEnd={() => {
                        setDraggingId(null);
                        setDropTarget(null);
                      }}
                    >
                      <span className={styles.workSessionTitle}>{t.title}</span>
                      {/* Goal sessions come from their goal's plan: only standalone ones can go. */}
                      {t.standalone && (
                        <span
                          className={styles.workSessionRemove}
                          data-work-session-remove
                          aria-hidden
                          onClick={(e) => {
                            e.stopPropagation();
                            if (selectable) handleDelete(t.id);
                          }}
                        >
                          ×
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
