import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { client } from "@/lib/rpc";
import { paths as apiPaths } from "@/config/api-paths";

/** Aligned on the backend NotificationOut schema. */
export interface NotificationItemType {
    id: string;
    event_id: string;
    title: string;
    kind: "pre_start" | "start" | "checkin" | "end" | null;
    work_session_id: string | null;
    channel: string;
    delivered_at: string; // ISO datetime
    read_at: string | null;
    detail: Record<string, unknown> | null;
}

/** Aligned on the backend NotificationPage schema. */
export interface NotificationPageType {
    page: number;
    limit: number;
    total: number;
    unread: number;
    data: NotificationItemType[];
}

export const notificationsKey = ["notifications"] as const;

export const useNotifications = (limit: number = 20) => {
    return useInfiniteQuery({
        queryKey: [...notificationsKey, limit],
        queryFn: async ({ pageParam }) => {
            const { data } = await client.get<NotificationPageType>(
                apiPaths.notification.list.getHref(pageParam, limit)
            );
            return data;
        },
        initialPageParam: 1,
        getNextPageParam: ({ page, limit, total }) => {
            return page * limit >= total ? undefined : page + 1;
        }
    });
};

export const useMarkNotificationRead = () => {
    const queryClient = useQueryClient();
    return useMutation<void, Error, string>({
        mutationFn: async (id: string) => {
            await client.patch(apiPaths.notification.read.getHref(id));
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: notificationsKey });
        }
    });
};

export const useMarkAllNotificationsRead = () => {
    const queryClient = useQueryClient();
    return useMutation<void, Error, void>({
        mutationFn: async () => {
            await client.patch(apiPaths.notification.readAll.getHref());
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: notificationsKey });
        }
    });
};
