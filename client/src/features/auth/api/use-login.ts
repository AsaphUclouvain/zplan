"use client";

import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { client } from "@/lib/rpc";
import { paths as apiPaths } from "@/config/api-paths";
import { currentUserKey, type AuthResponse, type LoginData } from "../types";

/** POST /auth/login. The session arrives as an httpOnly cookie. */
export const useLogin = () => {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useMutation<AuthResponse, Error, LoginData>({
    mutationFn: async (body: LoginData) => {
      const { data } = await client.post<AuthResponse>(apiPaths.auth.login.getHref(), body);
      return data;
    },
    onSuccess: () => {
      toast.success("Logged in");
      router.refresh();
      queryClient.invalidateQueries({ queryKey: currentUserKey });
    },
  });
};
