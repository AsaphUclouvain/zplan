"use client";

import { toast } from "sonner";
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

export const useLogin = () => {
    const queryClient = useQueryClient();
    const router = useRouter();
    const mutation = useMutation<
        ResponseType,
        Error,
        RequestType
    >({
        mutationFn: async ({ data, config }: RequestType) => {
            const { data: responseData } = await client.post<ResponseType>(
                apiPaths.auth.login.getHref(),
                data,
                {...config}
            );
            return responseData;
        },
        onSuccess: () => {
            toast.success("Logged in");
            // window.location.reload();
            router.refresh();
            queryClient.invalidateQueries({ queryKey: ["current"] });
        }
    })
    return mutation;
}