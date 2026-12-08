import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { client } from "@/lib/rpc";
import { paths as apiPaths } from "@/config/api-paths";

/** Matches the backend TaskDetail. No status on purpose. */
export interface TaskStep {
  id: string;
  title: string;
  done: boolean;
}

export interface TaskResource {
  id: string;
  label: string;
  url: string | null;
}

export interface TaskDetail {
  id: string;
  title: string;
  description: string | null;
  date: string; // YYYY-MM-DD
  min_duration: number;
  steps: TaskStep[];
  resources: TaskResource[];
}

export interface TaskCreate {
  title: string;
  description: string | null;
  date: string;
  min_duration: number;
  steps: { title: string }[];
  resources: { label: string; url: string | null }[];
}

export type TaskUpdate = Partial<Pick<TaskDetail, "title" | "description" | "min_duration">>;

const taskKey = (id: string) => ["task", id];

export const useTask = (id: string) =>
  useQuery<TaskDetail>({
    queryKey: taskKey(id),
    queryFn: async () => {
      const { data } = await client.get<TaskDetail>(apiPaths.task.detail.getHref(id));
      return data;
    },
    retry: false,
  });

export const useCreateTask = () => {
  const queryClient = useQueryClient();
  return useMutation<TaskDetail, Error, TaskCreate>({
    mutationFn: async (body) => {
      const { data } = await client.post<TaskDetail>(apiPaths.task.create.getHref(), body);
      return data;
    },
    onSuccess: (task) => {
      queryClient.setQueryData(taskKey(task.id), task);
      queryClient.invalidateQueries({ queryKey: ["backlog"] });
    },
  });
};

/** Every edit on the page returns or changes the task: refresh it and the lists that show its title. */
function useTaskMutation<TVars, TResult>(id: string, run: (vars: TVars) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation<TResult, Error, TVars>({
    mutationFn: run,
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: taskKey(id) });
      queryClient.invalidateQueries({ queryKey: ["backlog"] });
      queryClient.invalidateQueries({ queryKey: ["schedule", "slots"] });
    },
  });
}

export const useUpdateTask = (id: string) =>
  useTaskMutation<TaskUpdate, TaskDetail>(id, async (body) => {
    const { data } = await client.patch<TaskDetail>(apiPaths.task.detail.getHref(id), body);
    return data;
  });

export const useAddStep = (id: string) =>
  useTaskMutation<string, TaskStep>(id, async (title) => {
    const { data } = await client.post<TaskStep>(apiPaths.task.steps.getHref(id), { title });
    return data;
  });

export const useUpdateStep = (id: string) =>
  useTaskMutation<{ stepId: string; done?: boolean; title?: string }, TaskStep>(id, async ({ stepId, ...body }) => {
    const { data } = await client.patch<TaskStep>(apiPaths.task.steps.one.getHref(id, stepId), body);
    return data;
  });

export const useDeleteStep = (id: string) =>
  useTaskMutation<string, void>(id, async (stepId) => {
    await client.delete(apiPaths.task.steps.one.getHref(id, stepId));
  });

export const useAddResource = (id: string) =>
  useTaskMutation<{ label: string; url: string | null }, TaskResource>(id, async (body) => {
    const { data } = await client.post<TaskResource>(apiPaths.task.resources.getHref(id), body);
    return data;
  });

export const useDeleteResource = (id: string) =>
  useTaskMutation<string, void>(id, async (resourceId) => {
    await client.delete(apiPaths.task.resources.one.getHref(id, resourceId));
  });

export const useDeleteTask = () => {
  const queryClient = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: async (id) => {
      await client.delete(apiPaths.schedule.backlog.delete.getHref(id));
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["backlog"] });
      queryClient.invalidateQueries({ queryKey: ["schedule", "slots"] });
    },
  });
};
