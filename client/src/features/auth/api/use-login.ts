"use client";

import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { client } from "@/lib/rpc";
import { safeContinuePath } from "@/lib/continue-path";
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
    // Open the page the user was heading to (the API echoes it back as
    // redirect_url); replace, so Back doesn't land on the sign-in form.
    onSuccess: (data, body) => {
      toast.success("Logged in");
      queryClient.invalidateQueries({ queryKey: currentUserKey });
      router.replace(safeContinuePath(data.redirect_url ?? body.continue_url));
      router.refresh();
    },
  });
};
