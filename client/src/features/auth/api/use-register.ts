"use client";

import { toast } from "sonner";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { client } from "@/lib/rpc";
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
    onSuccess: () => {
      toast.success("Logged in");
      router.refresh();
      queryClient.invalidateQueries({ queryKey: currentUserKey });
    },
  });
};
