import { requireUser } from "@/features/auth/require-user";
import { GoalDetailView } from "@/features/goals/components/goal-detail-view";

export default async function GoalPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  return <GoalDetailView id={id} />;
}
