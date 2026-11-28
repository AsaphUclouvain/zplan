import { getCurrent } from "@/features/auth/queries"
import { redirect, notFound } from "next/navigation"
import { cookies } from "next/headers";
import { GoalStepsSetting } from "@/features/goals/components/goal-add-steps"
import { STEP_KEY } from "@/features/goals/constants"


export default async function AddGoalStepsPage(
    { searchParams }
    :{ searchParams: Promise<{ step?: string }> }
) {
    const user = await getCurrent();

    if (!user) redirect("/sign-in");

    const { step } = await searchParams;
    const index = parseInt(step || "0", 10);
    if (isNaN(index) || index < 0 || index > 4) {
        notFound();
    }
    const mostRecentStep = parseInt((await cookies()).get(STEP_KEY)?.value || "0", 10);

    if (index > mostRecentStep) {
        redirect(`/add-goal?step=${mostRecentStep}`);
    }
    return (<GoalStepsSetting index={index}/>);
}