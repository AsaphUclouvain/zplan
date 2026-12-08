import { toast } from "sonner";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { client } from "@/lib/rpc";
import { paths as apiPaths } from "@/config/api-paths";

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
    onSuccess: () => {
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
