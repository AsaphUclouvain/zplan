"use client"

import { useEffect } from "react";
import { useInView } from "react-intersection-observer";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";
import { BellIcon, BellOffIcon, CheckCheckIcon, ClockIcon, PlayIcon, SquareIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";
import { PageHeader } from "@/components/page-header";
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

const kindIcon: Record<string, typeof BellIcon> = {
    pre_start: ClockIcon,
    start: PlayIcon,
    checkin: CheckCheckIcon,
    end: SquareIcon
};

const NotificationItem = ({ notification }: { notification: NotificationItemType }) => {
    const markRead = useMarkNotificationRead();
    const unread = notification.read_at === null;

    const Icon = (notification.kind && kindIcon[notification.kind]) || BellIcon;
    return (
        <button
            type="button"
            disabled={!unread || markRead.isPending}
            onClick={() => markRead.mutate(notification.id)}
            className={cn(
                "flex w-full items-center gap-3 px-4 py-3 text-left transition-colors md:px-5",
                unread ? "hover:bg-muted/50" : "cursor-default"
            )}
        >
            <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-lg", unread ? "bg-primary-soft text-primary" : "bg-muted text-subtle-foreground")}>
                <Icon className="size-4" />
            </span>
            <div className="flex min-w-0 flex-1 flex-col">
                <span className={cn("truncate text-[13px]", unread ? "font-medium" : "text-muted-foreground")}>{notification.title}</span>
                <span className="text-xs text-muted-foreground">
                    {notification.kind && kindLabel[notification.kind]}
                    {notification.kind && " · "}
                    {formatDistanceToNow(new Date(notification.delivered_at), { addSuffix: true })}
                </span>
            </div>
            {unread && <span className="size-2 shrink-0 rounded-full bg-primary" aria-label="Unread" />}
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
        return <div className="h-48 animate-pulse rounded-xl bg-muted" />;
    if (status === "error")
        return <p className="text-[13px] text-destructive">{error?.message}</p>;

    const unread = data.pages[0]?.unread ?? 0;
    const total = data.pages[0]?.total ?? 0;

    return (
        <div className="flex flex-col gap-5">
            <PageHeader
                title="Notifications"
                description={unread > 0 ? `${unread} unread` : "All caught up"}
                actions={
                    <Button
                        variant="outline"
                        disabled={unread === 0 || markAllRead.isPending}
                        onClick={() => markAllRead.mutate()}
                    >
                        <CheckCheckIcon /> Mark all as read
                    </Button>
                }
            />

            {total === 0 ? (
                <div className="rounded-xl border border-dashed bg-white">
                    <EmptyState
                        icon={BellOffIcon}
                        title="No notifications yet"
                        hint="Book a session on the calendar: reminders and check-ins show up here."
                        className="py-14"
                    />
                </div>
            ) : (
                <div className="flex flex-col divide-y overflow-hidden rounded-xl border bg-white">
                    {data.pages.flatMap((page) => page.data).map((item) => (
                        <NotificationItem key={item.id} notification={item} />
                    ))}
                </div>
            )}

            <div ref={ref} />
        </div>
    );
};
