import { GoalAddButton } from "@/features/goals/components/goal-add-button" 
import { GoalListItem } from "@/features/goals/components/goal-list-item"
import { redirect } from "next/navigation";
import { getCurrent } from "@/features/auth/queries";


const GoalPage = async () => {
    const user = await getCurrent();

    if (!user) redirect("/sign-in");

    return (
        <div>
            <GoalAddButton/>
            <GoalListItem/>
        </div>
    )
}

export default GoalPage;