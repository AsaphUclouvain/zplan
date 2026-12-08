import { useQuery } from "@tanstack/react-query";
import { client } from "@/lib/rpc";
import { paths as apiPaths } from "@/config/api-paths";

/** Matches the backend GoalDetail. */
export interface GoalMilestoneProgress {
  id: string;
  description: string;
  target_date: string;
  sessions_total: number;
  sessions_done: number;
  confirmed_minutes: number;
  planned_minutes: number;
}

export interface GoalSession {
  id: string;
  date: string;
  milestone_id: string | null;
  status: "pending" | "scheduled" | "in_progress" | "completed";
  start_time: string | null;
  end_time: string | null;
  confirmed_minutes: number | null;
}

export interface GoalDetail {
  id: string;
  description: string;
  start_date: string;
  deadline: string;
  status: "active" | "future";
  frequency: string;
  frequency_value: number | null;
  min_session_duration: number;
  success_rate: number;
  sessions_total: number;
  sessions_done: number;
  confirmed_minutes: number;
  planned_minutes: number;
  focus_milestone_id: string | null;
  milestones: GoalMilestoneProgress[];
  sessions: GoalSession[];
}

export const useGoalDetail = (id: string) =>
  useQuery<GoalDetail>({
    queryKey: ["goal", id],
    queryFn: async () => {
      const { data } = await client.get<GoalDetail>(apiPaths.goal.detail.getHref(id));
      return data;
    },
    retry: false,
  });
