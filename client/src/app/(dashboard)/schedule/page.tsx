import { requireUser } from "@/features/auth/require-user";
import { SlotBooking } from "@/features/schedule/components/slot-booking"

const SchedulePage = async () => {
    await requireUser();

    return (
        <div>
            <SlotBooking/>
        </div>
    )
}

export default SchedulePage;