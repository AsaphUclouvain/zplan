"use client";

import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { WorkSessionPublic } from "../api/use-backlog";
import { isAxiosError } from "axios";
import { toast } from "sonner";
import {
  useBacklog,
  useCreateWorkSession,
  useDeleteWorkSession,
  useMoveBacklogWorkSession,
} from "../api/use-backlog";

// FullCalendar touches window/DOM APIs — never render it on the server.
const BacklogCalendar = dynamic(() => import("./backlog-calendar"), {
  ssr: false,
});

function errorDetail(error: unknown, fallback: string): string {
  const detail = isAxiosError(error) ? error.response?.data?.detail : undefined;
  return typeof detail === "string" ? detail : fallback;
}

function durationMinutes(start: string, end: string): number {
  return (new Date(end).getTime() - new Date(start).getTime()) / 60_000;
}

export function BacklogPicking() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Dates actuellement affichées par le calendrier.
  const [visibleDates, setVisibleDates] = useState<string[]>([]);
  const handleVisibleDatesChange = useCallback((dates: string[]) => {
    setVisibleDates(dates);
  }, []);

  // Chargement des sessions pour les jours affichés.
  const { data: batches, isLoading } = useBacklog(visibleDates);

  // PATCH /schedule/backlog : déplace une session vers un autre jour.
  const moveWorkSession = useMoveBacklogWorkSession();
  const createWorkSession = useCreateWorkSession();
  const deleteWorkSession = useDeleteWorkSession();

  // État local des sessions : les mutations (add/delete/reorder) sont
  // appliquées ici de façon optimiste, par-dessus les données chargées.
  const [sessions, setSessions] = useState<WorkSessionPublic[]>([]);

  // Synchronise l'état local avec les données API quand elles arrivent.
  useEffect(() => {
    if (!batches) return;
    const flat = batches.flatMap((b) => b.work_sessions);
    setSessions((prev) => {
      const apiById = new Map(flat.map((s) => [s.id, s]));
      const retained = prev.filter((s) => s.id && !apiById.has(s.id));
      const merged = [...retained, ...flat];
      return merged.sort((a, b) => a.order - b.order);
    });
  }, [batches]);

  // Slot sélectionné depuis la page /schedule (via query params start/end).
  const start = searchParams.get("start");
  const end = searchParams.get("end");
  const picking = Boolean(start && end);
  const slotDuration = start && end ? durationMinutes(start, end) : 0;

  // Sessions dont la durée minimale tient dans le slot sélectionné.
  const eligibleWorkSessionIds = useMemo(() => {
    if (!picking) return undefined;
    const set = new Set<string>();
    for (const s of sessions) {
      if (s.min_duration <= slotDuration) set.add(s.id);
    }
    return set;
  }, [sessions, picking, slotDuration]);

  function nextOrder(list: WorkSessionPublic[]) {
    return list.length ? Math.max(...list.map((s) => s.order)) + 1 : 1;
  }

  const handlePickWorkSession = (id: string) => {
    if (!start || !end) return;
    const session = sessions.find((s) => s.id === id);
    if (!session || session.min_duration > slotDuration) return; // non éligible

    // Rediriger vers /schedule avec le slot et la session planifiée.
    const params = new URLSearchParams({
      start,
      end,
      workSessionId: session.id,
      title: session.title,
      min_duration: String(session.min_duration),
    });
    console.log(`/schedule?${params.toString()}`);
    router.push(`/schedule?${params.toString()}`);
  };

  return (
    <main style={{ width: "100%", margin: "2rem auto", padding: "0 1rem" }}>
      <h1 style={{ fontSize: "1.1rem", fontWeight: 700, marginBottom: "1rem" }}>
        Book your slots
      </h1>

      {picking && (
        <p
          style={{
            fontSize: "0.9rem",
            marginBottom: "1rem",
            padding: "0.6rem 0.8rem",
            background: "rgba(31,111,120,0.1)",
            borderRadius: "8px",
            border: "1px solid rgba(31,111,120,0.3)",
          }}
        >
          Slot sélectionné : {start} → {end} ({Math.round(slotDuration)} min).
          Choisissez une session dont la durée minimale (&lt;= {Math.round(slotDuration)} min)
          tient dans ce slot.
        </p>
      )}

      {isLoading && <p style={{ fontSize: "0.85rem", color: "#767b87" }}>Chargement des sessions…</p>}

      <BacklogCalendar
        workSessions={sessions}
        onVisibleDatesChange={handleVisibleDatesChange}
        eligibleWorkSessionIds={eligibleWorkSessionIds}
        onAddWorkSession={async (title: string, date: string, min_duration: number) => {
          const tempId = crypto.randomUUID();

          // Optimistic local update — immediate visual feedback
          setSessions((prev) => [
            ...prev,
            {
              id: tempId,
              title,
              description: null,
              date,
              min_duration,
              standalone: true,
              order: nextOrder(prev),
              detail: null,
            },
          ]);

          try {
            const created = await createWorkSession.mutateAsync({ title, date, min_duration });
            // Swap the temporary id for the real one so it can be booked or deleted.
            setSessions((prev) =>
              prev.map((s) => (s.id === tempId ? { ...created, order: s.order } : s))
            );
          } catch (error) {
            // Rollback on failure
            setSessions((prev) => prev.filter((s) => s.id !== tempId));
            toast.error(errorDetail(error, "Could not add the session"));
          }
        }}
        onDeleteWorkSession={async (id) => {
          // Snapshot for potential rollback
          const removed = sessions.find((s) => s.id === id);

          // Optimistic local update
          setSessions((prev) => prev.filter((s) => s.id !== id));

          try {
            await deleteWorkSession.mutateAsync(id);
          } catch (error) {
            // Rollback on failure
            if (removed) {
              setSessions((prev) =>
                [...prev, removed].sort((a, b) => a.order - b.order)
              );
            }
            toast.error(errorDetail(error, "Could not delete the session"));
          }
        }}
        onReorderWorkSessions={async (updates) => {
          const byId = new Map(
            updates.map((u) => [u.id, { order: u.order, date: u.date }])
          );

          // Session(s) réellement déplacées vers un autre jour (drag & drop).
          // Le backend n'accepte que { id, date } par session.
          const moved = updates.filter((u) => {
            const s = sessions.find((x) => x.id === u.id);
            return s && s.date !== u.date;
          });

          // Snapshot for potential rollback
          const prevSessions = sessions;

          // Optimistic local update — applies both order and date changes
          setSessions((prev) =>
            prev
              .map((s) => {
                const update = byId.get(s.id);
                return update
                  ? { ...s, order: update.order, date: update.date }
                  : s;
              })
              .sort((a, b) => a.order - b.order)
          );

          try {
            // Envoie un PATCH par session déplacée vers un autre jour.
            if (moved.length > 0) {
              await Promise.all(
                moved.map((m) => moveWorkSession.mutateAsync({ id: m.id, date: m.date }))
              );
            }
          } catch {
            // Rollback optimistic update
            setSessions(prevSessions);
            throw new Error("Failed to move session");
          }
        }}
        onPickWorkSession={handlePickWorkSession}
      />
    </main>
  );
}
