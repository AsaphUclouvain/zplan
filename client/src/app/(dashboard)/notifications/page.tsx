import { requireUser } from "@/features/auth/require-user";
import { NotificationList } from "@/features/notifications/components/notification-list";


const NotificationsPage = async () => {
    await requireUser();

    return (
        <div>
            <NotificationList/>
        </div>
    )
}

export default NotificationsPage;
