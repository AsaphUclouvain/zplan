"use client"

import { useEffect } from "react";
import { useInView } from "react-intersection-observer";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
    NotificationItemType,
    useMarkAllNotificationsRead,
    useMarkNotificationRead,
    useNotifications
} from "../api/use-notifications";

const kindLabel: Record<string, string> = {
    pre_start: "Coming up",
    start: "Start",
    checkin: "Check-in",
    end: "End"
};

const NotificationItem = ({ notification }: { notification: NotificationItemType }) => {
    const markRead = useMarkNotificationRead();
    const unread = notification.read_at === null;

    return (
        <button
            type="button"
            disabled={!unread || markRead.isPending}
            onClick={() => markRead.mutate(notification.id)}
            className={cn(
                "flex w-full items-start gap-3 rounded-md p-4 text-left transition",
                unread ? "bg-white shadow-sm hover:bg-neutral-50" : "bg-transparent text-neutral-500"
            )}
        >
            <span className={cn("mt-1.5 size-2 shrink-0 rounded-full", unread ? "bg-primary" : "bg-transparent")} />
            <div className="flex flex-col gap-1">
                <span className="font-medium">{notification.title}</span>
                <span className="text-xs text-muted-foreground">
                    {notification.kind && kindLabel[notification.kind]}
                    {notification.kind && " · "}
                    {formatDistanceToNow(new Date(notification.delivered_at), { addSuffix: true })}
                </span>
            </div>
        </button>
    );
};

export const NotificationList = () => {
    const { data, error, status, fetchNextPage, hasNextPage } = useNotifications();
    const markAllRead = useMarkAllNotificationsRead();
    const { ref, inView } = useInView();

    useEffect(() => {
        if (inView && hasNextPage)
            fetchNextPage();
    }, [fetchNextPage, hasNextPage, inView]);

    if (status === "pending")
        return <div>Loading...</div>;
    if (status === "error")
        return <div>{error?.message}</div>;

    const unread = data.pages[0]?.unread ?? 0;
    const total = data.pages[0]?.total ?? 0;

    return (
        <div className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">
                    {unread > 0 ? `${unread} unread` : "All caught up"}
                </span>
                <Button
                    variant="outline"
                    size="sm"
                    disabled={unread === 0 || markAllRead.isPending}
                    onClick={() => markAllRead.mutate()}
                >
                    Mark all as read
                </Button>
            </div>

            {total === 0 ? (
                <div className="text-muted-foreground">
                    No notifications yet. Book a work session in your schedule to get reminders.
                </div>
            ) : (
                <div className="flex flex-col gap-2">
                    {data.pages.flatMap((page) => page.data).map((item) => (
                        <NotificationItem key={item.id} notification={item} />
                    ))}
                </div>
            )}

            <div ref={ref} />
        </div>
    );
};
