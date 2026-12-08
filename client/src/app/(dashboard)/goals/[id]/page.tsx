import { redirect } from "next/navigation";
import { getCurrent } from "@/features/auth/queries";
import { GoalDetailView } from "@/features/goals/components/goal-detail-view";

export default async function GoalPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrent();
  if (!user) redirect("/sign-in");
  const { id } = await params;
  return <GoalDetailView id={id} />;
}
