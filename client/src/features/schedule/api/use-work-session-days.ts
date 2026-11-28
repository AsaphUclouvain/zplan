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

/** Aligné sur le schéma backend WorkSessionUpdate (drag & drop d'un jour à l'autre). */
export interface WorkSessionUpdate {
  id: string;
  date: string; // YYYY-MM-DD
}

/** Requête GET /work_session/days avec un body { dates }. */
export const useWorkSessionDays = (dates: string[]) => {
  return useQuery<WorkSessionBatch[]>({
    queryKey: ["work-session", "days", dates],
    queryFn: async () => {
      const { data } = await client.post<WorkSessionBatch[]>(
        apiPaths.schedule.pending.getHref(),
        { dates }
      );
      return data;
    },
    enabled: dates.length > 0,
  });
};

/** PATCH /work_session/days pour déplacer une session vers un autre jour. */
export const useUpdateWorkSessionDay = () => {
  const queryClient = useQueryClient();
  return useMutation<unknown, Error, WorkSessionUpdate>({
    mutationFn: async (update: WorkSessionUpdate) => {
      const { data } = await client.patch<unknown>(
        apiPaths.schedule.pending.getHref(),
        update
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["work-session", "days"] });
    },
  });
};
