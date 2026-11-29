"use client"

import { useNotificationStream } from "../hooks/use-notification-stream";

/** Mounted once in the dashboard layout: one stream per open tab. */
export const NotificationListener = () => {
    useNotificationStream();
    return null;
};
