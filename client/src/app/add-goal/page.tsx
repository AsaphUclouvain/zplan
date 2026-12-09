import { requireUser } from "@/features/auth/require-user";
import { redirect, notFound } from "next/navigation"
import { cookies } from "next/headers";
import { GoalStepsSetting } from "@/features/goals/components/goal-add-steps"
import { NUM_STEP, STEP_KEY } from "@/features/goals/constants"


export default async function AddGoalStepsPage(
    { searchParams }
    :{ searchParams: Promise<{ step?: string }> }
) {
    await requireUser();

    const { step } = await searchParams;
    const index = parseInt(step || "0", 10);
    if (isNaN(index) || index < 0 || index >= NUM_STEP) {
        notFound();
    }
    const saved = parseInt((await cookies()).get(STEP_KEY)?.value || "0", 10);
    // The furthest step the user has unlocked (see useGoalStep).
    const mostRecentStep = Number.isNaN(saved) ? 0 : Math.min(Math.max(saved, 0), NUM_STEP - 1);

    if (index > mostRecentStep) {
        redirect(`/add-goal?step=${mostRecentStep}`);
    }
    return (<GoalStepsSetting index={index}/>);
}