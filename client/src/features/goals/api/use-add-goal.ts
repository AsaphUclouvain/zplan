"use client";

import { toast } from "sonner";
import { useRouter } from "next/navigation"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { client } from "@/lib/rpc";
import { paths as apiPaths } from "@/config/api-paths";
import { AxiosRequestConfig } from "axios";
import { STORAGE_KEY } from "../constants"



interface Milestone {
    description: string;
    target_date: Date;
}

interface GoalAddData {
    description: string;
    start_date: Date;
    deadline: Date;
    frequency: "daily" | "weekly" | "monthly" | "n_days" | "irregular";
    frequency_value?: number;
    list_dates?: Date[];
    min_session_duration: number;
    milestones?: Milestone[];
}

interface RequestType {
    data: GoalAddData;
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

export const useAddGoal = () => {
    const router = useRouter();
    const mutation = useMutation<
        ResponseType,
        Error,
        RequestType
    >({
        mutationFn: async ({ data, config }: RequestType) => {
            const { data: responseData } = await client.post<ResponseType>(
                apiPaths.goal.add.getHref(),
                data,
                {...config}
            );
            return responseData;
        },
        onSuccess: () => {
            toast.success("New Goal Created");
            localStorage.removeItem(STORAGE_KEY);
            // window.location.reload();
            router.refresh();
            router.push('/goals');
        }
    })
    return mutation;
}