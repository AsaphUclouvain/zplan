import { redirect } from "next/navigation";
import { getCurrent } from "@/features/auth/queries";


const NotificationsPage = async () => {
    const user = await getCurrent();

    if (!user) redirect("/sign-in");

    return (
        <div>
            This is the notifications page
        </div>
    )
}

export default NotificationsPage;
