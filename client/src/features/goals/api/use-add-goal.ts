"use client";

import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { client } from "@/lib/rpc";
import { paths as apiPaths } from "@/config/api-paths";
import type { GoalFormValues } from "../schemas";

/** Backend schema UserGoalPublic (fields the client reads). */
export interface UserGoalPublic {
  id: string;
  description: string;
  start_date: string; // YYYY-MM-DD
  deadline: string; // YYYY-MM-DD
}

/** POST /goal/add, then opens the goal list. The form clears its draft on success. */
export const useAddGoal = () => {
  const router = useRouter();
  return useMutation<UserGoalPublic, Error, GoalFormValues>({
    mutationFn: async (body: GoalFormValues) => {
      const { data } = await client.post<UserGoalPublic>(apiPaths.goal.add.getHref(), body);
      return data;
    },
    onSuccess: () => {
      toast.success("New Goal Created");
      router.refresh();
      router.push("/goals");
    },
  });
};
