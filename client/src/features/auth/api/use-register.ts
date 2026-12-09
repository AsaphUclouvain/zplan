"use client";

import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { client } from "@/lib/rpc";
import { safeContinuePath } from "@/lib/continue-path";
import { paths as apiPaths } from "@/config/api-paths";
import { currentUserKey, type AuthResponse, type RegisterData } from "../types";

/** POST /auth/register. Signs the new user in on success. */
export const useRegister = () => {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useMutation<AuthResponse, Error, RegisterData>({
    mutationFn: async (body: RegisterData) => {
      const { data } = await client.post<AuthResponse>(apiPaths.auth.register.getHref(), body);
      return data;
    },
    // Open the page the user was heading to (the API echoes it back as
    // redirect_url); replace, so Back doesn't land on the sign-in form.
    onSuccess: (data, body) => {
      toast.success("Account created");
      queryClient.invalidateQueries({ queryKey: currentUserKey });
      router.replace(safeContinuePath(data.redirect_url ?? body.continue_url));
      router.refresh();
    },
  });
};
