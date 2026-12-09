import { GoalAddButton } from "@/features/goals/components/goal-add-button" 
import { GoalListItem } from "@/features/goals/components/goal-list-item"
import { requireUser } from "@/features/auth/require-user";


const GoalPage = async () => {
    await requireUser();

    return (
        <div className="flex flex-col gap-4">
            <GoalAddButton/>
            <GoalListItem/>
        </div>
    )
}

export default GoalPage;