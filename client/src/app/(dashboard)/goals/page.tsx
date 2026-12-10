import Link from "next/link";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/page-header";
import { GoalListItem } from "@/features/goals/components/goal-list-item"
import { requireUser } from "@/features/auth/require-user";

const GoalPage = async () => {
    await requireUser();

    return (
        <div className="flex flex-col gap-5">
            <PageHeader
                title="Goals"
                description="Each goal becomes sessions in your backlog. Progress counts only the time you confirm."
                actions={
                    <Button asChild>
                        <Link href="/add-goal?step=0"><PlusIcon /> New goal</Link>
                    </Button>
                }
            />
            <GoalListItem/>
        </div>
    )
}

export default GoalPage;
