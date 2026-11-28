"use client";

import { useRouter } from "next/navigation"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { client } from "@/lib/rpc";
import { paths as apiPaths } from "@/config/api-paths";
import { AxiosRequestConfig } from "axios";


interface LoginData {
    email: string;
    password: string;
    continue_url?: string;
}


interface RequestType {
    data: LoginData;
    config?: AxiosRequestConfig;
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

export const useLogout = () => {
    const queryClient = useQueryClient();
    const router = useRouter();

    const mutation = useMutation<
        undefined,
        Error,
        RequestType | void
    >({
        mutationFn: async () => {
            await client.post<ResponseType>(apiPaths.auth.logout.getHref());
        },
        onSuccess: () => {
            router.refresh();
            queryClient.invalidateQueries({ queryKey: ["current"] })
        }
    })

    return mutation;
}