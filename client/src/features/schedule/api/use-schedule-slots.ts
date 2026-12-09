import { toast } from "sonner";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { client } from "@/lib/rpc";
import { paths as apiPaths } from "@/config/api-paths";
import type { WorkSessionBatch } from "./use-backlog";

/** Aligné sur le schéma backend UserScheduleSlotPublic. */
export interface UserScheduleSlotPublic {
  id: string;
  day: string; // YYYY-MM-DD
  start_time: string; // ISO datetime
  end_time: string; // ISO datetime
  title: string;
  description: string | null;
  detail: string | null;
  standalone?: boolean;
  goal_id?: string | null;
  /** Days the slot may move to; window_end null means no end. */
  window_start?: string | null;
  window_end?: string | null;
  confirmed_minutes?: number | null;
}

/** Aligné sur le schéma backend UserScheduleSlotBatch. */
export interface UserScheduleSlotBatch {
  last_order_index: number;
  scheduled_slots: UserScheduleSlotPublic[];
}

/** Aligné sur le schéma backend UserScheduleSlot (requête de création). */
export interface UserScheduleSlot {
  id: string;
  day: string; // YYYY-MM-DD
  start_time: string; // ISO datetime
  end_time: string; // ISO datetime
  detail?: string | null;
}

/** GET /schedule/scheduled avec un body { dates }. */
export const useScheduleSlots = (dates: string[]) => {
  return useQuery<UserScheduleSlotBatch[]>({
    queryKey: ["schedule", "slots", dates],
    queryFn: async () => {
      const { data } = await client.post<UserScheduleSlotBatch[]>(
        apiPaths.schedule.scheduled.getHref(),
        { dates }
      );
      return data;
    },
    enabled: dates.length > 0,
  });
};

/** POST /schedule/slot pour créer un slot planifié. */
export const useCreateSlot = () => {
  const queryClient = useQueryClient();
  return useMutation<UserScheduleSlotPublic, Error, UserScheduleSlot>({
    mutationFn: async (slot: UserScheduleSlot) => {
      const { data } = await client.post<UserScheduleSlotPublic>(
        apiPaths.schedule.slot.getHref(),
        slot
      );
      return data;
    },
    onSuccess: (_data, slot) => {
      // A booked session is no longer in the backlog (the API only returns
      // pending, unbooked sessions). Drop it from every cached backlog at
      // once, then refetch; cancelling the slot puts it back (useDeleteSlot).
      queryClient.setQueriesData<WorkSessionBatch[]>({ queryKey: ["backlog"] }, (batches) =>
        batches
          ?.map((batch) => ({
            ...batch,
            work_sessions: batch.work_sessions.filter((ws) => ws.id !== slot.id),
          }))
          .filter((batch) => batch.work_sessions.length > 0)
      );
      queryClient.invalidateQueries({ queryKey: ["backlog"] });
      queryClient.invalidateQueries({ queryKey: ["schedule", "slots"] });
    },
  });
};

/** Aligné sur le schéma backend UserScheduleSlotMove (déplacer ou redimensionner). */
export interface UserScheduleSlotMove {
  id: string;
  day: string; // YYYY-MM-DD
  start_time: string; // ISO datetime
  end_time: string; // ISO datetime
}

/** PATCH /schedule/slot pour déplacer ou redimensionner un slot planifié. */
export const useMoveSlot = () => {
  const queryClient = useQueryClient();
  return useMutation<UserScheduleSlotPublic, Error, UserScheduleSlotMove>({
    mutationFn: async (move: UserScheduleSlotMove) => {
      const { data } = await client.patch<UserScheduleSlotPublic>(
        apiPaths.schedule.slot.getHref(),
        move
      );
      return data;
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["schedule", "slots"] });
    },
  });
};

export const useDeleteSlot = () => {
  const queryClient = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: async (id: string) => {
      await client.delete(apiPaths.schedule.slot.delete.getHref(id));
    },
    onSuccess: () => {
      toast.success("slot cancelled!");
      queryClient.invalidateQueries({ queryKey: ["schedule", "slots"] });
      queryClient.invalidateQueries({ queryKey: ["backlog"] });
    },
  });
}
