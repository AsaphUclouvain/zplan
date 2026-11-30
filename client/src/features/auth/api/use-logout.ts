"use client";

import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { client } from "@/lib/rpc";
import { paths as apiPaths } from "@/config/api-paths";
import { currentUserKey } from "../types";

/** POST /auth/logout. The server clears the session cookies. */
export const useLogout = () => {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useMutation<void, Error, void>({
    mutationFn: async () => {
      await client.post(apiPaths.auth.logout.getHref());
    },
    onSuccess: () => {
      router.refresh();
      queryClient.invalidateQueries({ queryKey: currentUserKey });
    },
  });
};
