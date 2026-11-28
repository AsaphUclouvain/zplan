"use client";

import { useState, useMemo, useCallback, useRef, useEffect } from "react";
import type { WorkSessionPublic } from "../api/use-work-session-days";
import { useRollingWindow } from "../hooks/use-rolling-window";

import styles from "./backlog-calendar.module.css";

interface ReorderUpdate {
  id: string;
  order: number;
  date: string;
}

interface BacklogCalendarProps {
  tasks: WorkSessionPublic[];
  onAddTask?: (title: string, date: string, min_duration: number) => void | Promise<void>;
  onDeleteTask?: (id: string) => void | Promise<void>;
  onReorderTasks?: (updates: ReorderUpdate[]) => void | Promise<void>;
  onPickTask?: (id: string) => void;
  busy?: boolean;
  /** Si fourni, seules les tâches dont l'id figure dans cet ensemble peuvent
   *  être sélectionnées (clic). Les autres sont affichées en grisé. */
  eligibleTaskIds?: Set<string>;
  /** Remonte les dates (YYYY-MM-DD) des jours actuellement affichés. */
  onVisibleDatesChange?: (dates: string[]) => void;
}

const DAY_MS = 86_400_000;

// Hauteur d'une tâche en fonction de sa durée (minutes) : une base + une
// échelle proportionnelle, pour que les tâches plus longues soient plus hautes.
const TASK_BASE_HEIGHT = 36;
const TASK_HEIGHT_PER_MINUTE = 0.4;

function taskHeight(minDuration: number): number {
  return Math.max(TASK_BASE_HEIGHT, TASK_BASE_HEIGHT + minDuration * TASK_HEIGHT_PER_MINUTE);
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
  tasks,
  onAddTask,
  onDeleteTask,
  onReorderTasks,
  onPickTask,
  busy = false,
  eligibleTaskIds,
  onVisibleDatesChange,
}: BacklogCalendarProps) {
  const { startOfToday, visibleDays } = useRollingWindow();

  // Date de référence de la fenêtre affichée (offset de navigation en jours).
  const [windowOffset, setWindowOffset] = useState(0);
  const locked = busy;

  // Tâche en cours de drag (pour le feedback visuel).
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

  const tasksByDay = useMemo(() => {
    const map = new Map<string, WorkSessionPublic[]>();
    for (const t of tasks) {
      const arr = map.get(t.date) ?? [];
      arr.push(t);
      map.set(t.date, arr);
    }
    for (const arr of map.values()) {
      arr.sort((a, b) => a.order - b.order);
    }
    return map;
  }, [tasks]);

  const startOfTodayKey = useMemo(() => toDateKey(startOfToday), [startOfToday]);

  // Remonte les dates affichées au parent (pour charger les sessions depuis l'API).
  useEffect(() => {
    onVisibleDatesChange?.(days.map(toDateKey));
  }, [days, onVisibleDatesChange]);

  const handleAdd = async () => {
    const title = draft.trim();
    if (!title || !onAddTask || isBusy) return;
    setPending(true);
    try {
      await onAddTask(title, startOfTodayKey, 120);
      setDraft("");
    } finally {
      setPending(false);
    }
  };

  const handleTaskClick = (id: string) => {
    onPickTask?.(id);
  };

  const handleDelete = async (id: string) => {
    if (!onDeleteTask || isBusy) return;
    setPending(true);
    try {
      await onDeleteTask(id);
    } finally {
      setPending(false);
    }
  };

  // Drop d'une tâche sur un jour : déplace la tâche, recalcule l'ordre des
  // tâches du jour d'arrivée (et du jour de départ si différent).
  const handleDrop = useCallback(
    async (taskId: string, targetDate: string) => {
      setDraggingId(null);
      setDropTarget(null);
      const task = tasks.find((t) => t.id === taskId);
      if (!task || !onReorderTasks) return;
      if (task.date === targetDate) return;

      const sourceTasks = tasks.filter((t) => t.date === task.date && t.id !== taskId);
      const targetTasks = tasks.filter((t) => t.date === targetDate && t.id !== taskId);

      const updates: ReorderUpdate[] = [
        // La tâche déposée prend la dernière position du jour cible.
        { id: taskId, order: targetTasks.length, date: targetDate },
      ];
      targetTasks.forEach((t, i) => {
        updates.push({ id: t.id, order: i, date: t.date });
      });
      sourceTasks.forEach((t, i) => {
        updates.push({ id: t.id, order: i, date: t.date });
      });

      setPending(true);
      try {
        await onReorderTasks(updates);
      } catch {
        // Laisser la liste telle quelle ; le parent peut annuler.
      } finally {
        setPending(false);
      }
    },
    [tasks, onReorderTasks]
  );

  return (
    <div className={styles.wrap}>
      <div className={styles.toolbar}>
        <input
          className={styles.input}
          placeholder="New task…"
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
          const dayTasks = tasksByDay.get(key) ?? [];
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
                {dayTasks.map((t) => {
                  const selectable = !past && (!eligibleTaskIds || eligibleTaskIds.has(t.id));
                  return (
                    <div
                      key={t.id}
                      className={`${styles.task} ${past ? styles.taskPast : ""} ${!selectable && eligibleTaskIds ? styles.taskDisabled : ""} ${draggingId === t.id ? styles.taskDragging : ""}`}
                      style={{ minHeight: taskHeight(t.min_duration) }}
                      draggable={!isBusy && !past}
                      onClick={() => {
                        if (selectable) handleTaskClick(t.id);
                      }}
                      onDragStart={() => setDraggingId(t.id)}
                      onDragEnd={() => {
                        setDraggingId(null);
                        setDropTarget(null);
                      }}
                    >
                      <span className={styles.taskTitle}>{t.description}</span>
                      <span
                        className={styles.taskRemove}
                        data-task-remove
                        aria-hidden
                        onClick={(e) => {
                          e.stopPropagation();
                          if (selectable) handleDelete(t.id);
                        }}
                      >
                        ×
                      </span>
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
