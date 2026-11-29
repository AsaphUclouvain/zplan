"use client"

import { useEffect } from "react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { client } from "@/lib/rpc";
import { paths as apiPaths } from "@/config/api-paths";
import { notificationsKey } from "../api/use-notifications";

const MAX_RETRY_DELAY = 30_000;
const TOAST_DURATION = 5_000;

interface StreamNotification {
    id: string;
    title: string;
    payload?: { kind?: string };
}

/**
 * Opens the SSE stream with the auth cookies and keeps it open.
 * EventSource reconnects by itself on a network drop. When the server
 * refuses it (expired access token), it closes for good: refresh the
 * cookie through the axios client, then reopen with a backoff.
 */
export const useNotificationStream = () => {
    const queryClient = useQueryClient();

    useEffect(() => {
        let source: EventSource | null = null;
        let retryTimer: ReturnType<typeof setTimeout> | undefined;
        let retryDelay = 1_000;
        let stopped = false;

        const onNotification = (event: MessageEvent<string>) => {
            const data: StreamNotification = JSON.parse(event.data);
            queryClient.invalidateQueries({ queryKey: notificationsKey });
            // Sonner pauses its timer while the tab is hidden, so pop-ups
            // received in the background would pile up. The list keeps them.
            if (document.hidden) return;
            toast(data.title, { id: data.id, duration: TOAST_DURATION });
        };

        const open = () => {
            if (stopped) return;
            source = new EventSource(
                `${client.defaults.baseURL}${apiPaths.notification.stream.getHref()}`,
                { withCredentials: true }
            );
            source.addEventListener("ready", () => {
                retryDelay = 1_000;
                // Catch up on what fired while the stream was closed.
                queryClient.invalidateQueries({ queryKey: notificationsKey });
            });
            source.addEventListener("notification", onNotification);
            source.onerror = () => {
                if (source?.readyState !== EventSource.CLOSED) return;
                source.close();
                retryTimer = setTimeout(reconnect, retryDelay);
                retryDelay = Math.min(retryDelay * 2, MAX_RETRY_DELAY);
            };
        };

        const reconnect = async () => {
            if (stopped) return;
            try {
                // A 401 here goes through the refresh interceptor.
                await client.get(apiPaths.auth.me.getHref());
            } catch {
                // Still offline or logged out: try again later.
            }
            open();
        };

        open();

        return () => {
            stopped = true;
            clearTimeout(retryTimer);
            source?.close();
        };
    }, [queryClient]);
};
