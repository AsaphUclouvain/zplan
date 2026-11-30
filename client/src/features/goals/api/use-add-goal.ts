"use client";

import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { client } from "@/lib/rpc";
import { paths as apiPaths } from "@/config/api-paths";
import { STORAGE_KEY } from "../constants";
import type { GoalFormValues } from "../schemas";

/** Backend schema UserGoalPublic (fields the client reads). */
export interface UserGoalPublic {
  id: string;
  description: string;
  start_date: string; // YYYY-MM-DD
  deadline: string; // YYYY-MM-DD
}

/** POST /goal/add. Clears the saved draft and opens the goal list. */
export const useAddGoal = () => {
  const router = useRouter();
  return useMutation<UserGoalPublic, Error, GoalFormValues>({
    mutationFn: async (body: GoalFormValues) => {
      const { data } = await client.post<UserGoalPublic>(apiPaths.goal.add.getHref(), body);
      return data;
    },
    onSuccess: () => {
      toast.success("New Goal Created");
      localStorage.removeItem(STORAGE_KEY);
      router.refresh();
      router.push("/goals");
    },
  });
};
