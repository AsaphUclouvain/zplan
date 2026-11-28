"use client";

import { toast } from "sonner"
import { useRouter } from "next/navigation"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { client } from "@/lib/rpc";
import { AxiosRequestConfig } from "axios";
import { paths as apiPaths } from "@/config/api-paths";

interface RegisterData{
    name: string,
    email: string;
    password: string;
}

interface RegisterParams {
  lang?: string;
  referrer?: string;
}

interface RequestType {
    data: RegisterData,
    params?: RegisterParams,
    config?: AxiosRequestConfig
}

interface ResponseType {
    access_token: string;
    redirect_url: string;
    user: {
        id: string;
        name: string; 
        email: string;
    };
}

export const useRegister = () => {
    const router = useRouter();
    const queryClient = useQueryClient();
    const mutation = useMutation<
        ResponseType,
        Error,
        RequestType
    >({
        mutationFn: async ({data, params, config}: RequestType) => {
            const { data: responseData } = await client.post<ResponseType>(
                apiPaths.auth.register.getHref(),
                data,
                {
                    params,
                    ...config
                }
            );
            return responseData;
        },
        onSuccess: () => {
            toast.success("Logged in");
            router.refresh();
            queryClient.invalidateQueries({ queryKey: ["current"] })
        }
    })
    return mutation;
}