import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { client } from "@/lib/rpc";
import { paths as apiPaths } from "@/config/api-paths";

/** Aligné sur le schéma backend WorkSessionPublic. */
export interface WorkSessionPublic {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  description: string | null;
  min_duration: number;
  /** Session ajoutée depuis le backlog, sans objectif : elle seule peut être supprimée. */
  standalone: boolean;
  order: number;
  detail: string | null;
  goal_id?: string | null;
  /** Days its slot may be booked on (window_end null: no end). The backlog
   *  itself is free: a session can sit outside its window there. */
  window_start?: string | null;
  window_end?: string | null;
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
  /** Place among the day's pending sessions; omitted puts it last. */
  order?: number;
}

/** Aligné sur le schéma backend WorkSessionCreate (session autonome, sans objectif). */
export interface WorkSessionCreate {
  title: string;
  description?: string | null;
  date: string; // YYYY-MM-DD
  min_duration: number;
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

/** POST /schedule/backlog/work_session : ajoute une session autonome au backlog. */
export const useCreateWorkSession = () => {
  const queryClient = useQueryClient();
  return useMutation<WorkSessionPublic, Error, WorkSessionCreate>({
    mutationFn: async (body: WorkSessionCreate) => {
      const { data } = await client.post<WorkSessionPublic>(
        apiPaths.schedule.backlog.workSession.getHref(),
        body
      );
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["backlog"] });
    },
  });
};

/** DELETE /schedule/backlog/delete/{id} : supprime une session autonome du backlog. */
export const useDeleteWorkSession = () => {
  const queryClient = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: async (id: string) => {
      await client.delete(apiPaths.schedule.backlog.delete.getHref(id));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["backlog"] });
    },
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
