import { redirect } from "next/navigation";
import { getCurrent } from "@/features/auth/queries";
import { NotificationList } from "@/features/notifications/components/notification-list";


const NotificationsPage = async () => {
    const user = await getCurrent();

    if (!user) redirect("/sign-in");

    return (
        <div>
            <NotificationList/>
        </div>
    )
}

export default NotificationsPage;
