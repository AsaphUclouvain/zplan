import { redirect } from "next/navigation";
import { getCurrent } from "@/features/auth/queries";
import { SlotBooking } from "@/features/schedule/components/slot-booking"

const SchedulePage = async () => {
    const user = await getCurrent();

    if (!user) redirect("/sign-in");

    return (
        <div>
            <SlotBooking/>
        </div>
    )
}

export default SchedulePage;