import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { client } from "@/lib/rpc";
import { paths as apiPaths } from "@/config/api-paths";

/** Matches the backend ProgressPublic. */
export interface DayProgress {
  date: string;
  confirmed_minutes: number;
  planned_minutes: number;
}

export interface Progress {
  start: string;
  end: string;
  days: DayProgress[];
  confirmed_minutes: number;
  planned_minutes: number;
  sessions_confirmed: number;
  sessions_skipped: number;
}

/** Matches the backend SessionToConfirm. */
export interface SessionToConfirm {
  id: string;
  title: string;
  standalone: boolean;
  goal_id: string | null;
  start_time: string;
  end_time: string;
  planned_minutes: number;
  confirm_until: string;
}

export const useProgress = (start: string, end: string) =>
  useQuery<Progress>({
    queryKey: ["progress", start, end],
    queryFn: async () => {
      const { data } = await client.get<Progress>(apiPaths.progress.getHref(start, end));
      return data;
    },
  });

export const useSessionsToConfirm = () =>
  useQuery<SessionToConfirm[]>({
    queryKey: ["to-confirm"],
    queryFn: async () => {
      const { data } = await client.get<SessionToConfirm[]>(apiPaths.schedule.toConfirm.getHref());
      return data;
    },
    // A session becomes confirmable when it starts: look again now and then.
    refetchInterval: 60_000,
  });

export const useConfirmSession = () => {
  const queryClient = useQueryClient();
  return useMutation<void, Error, { id: string; minutes: number }>({
    mutationFn: async ({ id, minutes }) => {
      await client.post(apiPaths.schedule.confirm.getHref(id), { minutes });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["to-confirm"] });
      queryClient.invalidateQueries({ queryKey: ["progress"] });
      queryClient.invalidateQueries({ queryKey: ["goal"] });
      queryClient.invalidateQueries({ queryKey: ["items", "goals"] });
      queryClient.invalidateQueries({ queryKey: ["schedule", "slots"] });
    },
  });
};
