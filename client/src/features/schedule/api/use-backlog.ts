import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { client } from "@/lib/rpc";
import { paths as apiPaths } from "@/config/api-paths";

/** Aligné sur le schéma backend WorkSessionPublic. */
export interface WorkSessionPublic {
  id: string;
  date: string; // YYYY-MM-DD
  description: string;
  min_duration: number;
  order: number;
  detail: string | null;
}

/** Aligné sur le schéma backend WorkSessionBatch. */
export interface WorkSessionBatch {
  last_order_index: number;
  work_sessions: WorkSessionPublic[];
}

/** Aligné sur le schéma backend WorkSessionMove (drag & drop d'un jour à l'autre). */
export interface WorkSessionMove {
  id: string;
  date: string; // YYYY-MM-DD
}

/** POST /schedule/backlog avec un body { dates } : sessions sans créneau, par jour. */
export const useBacklog = (dates: string[]) => {
  return useQuery<WorkSessionBatch[]>({
    queryKey: ["backlog", dates],
    queryFn: async () => {
      const { data } = await client.post<WorkSessionBatch[]>(
        apiPaths.schedule.backlog.getHref(),
        { dates }
      );
      return data;
    },
    enabled: dates.length > 0,
  });
};

/** PATCH /schedule/backlog pour déplacer une session vers un autre jour. */
export const useMoveBacklogWorkSession = () => {
  const queryClient = useQueryClient();
  return useMutation<unknown, Error, WorkSessionMove>({
    mutationFn: async (update: WorkSessionMove) => {
      const { data } = await client.patch<unknown>(
        apiPaths.schedule.backlog.getHref(),
        update
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["backlog"] });
    },
  });
};
