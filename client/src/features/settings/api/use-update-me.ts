import { useMutation, useQueryClient } from "@tanstack/react-query";
import { client } from "@/lib/rpc";
import { paths as apiPaths } from "@/config/api-paths";
import { currentUserKey, type CurrentUser } from "@/features/auth/types";

export interface UserUpdate {
  name: string;
}

/** PATCH /auth/me. The answer is the new user, so the cache is set, not refetched. */
export const useUpdateMe = () => {
  const queryClient = useQueryClient();
  return useMutation<CurrentUser, Error, UserUpdate>({
    mutationFn: async (body) => {
      const { data } = await client.patch<CurrentUser>(apiPaths.auth.me.getHref(), body);
      return data;
    },
    onSuccess: (user) => queryClient.setQueryData(currentUserKey, user),
  });
};
