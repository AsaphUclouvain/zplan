import { redirect } from "next/navigation";
import { getCurrent } from "@/features/auth/queries";
import { TaskDetailView } from "@/features/tasks/components/task-detail-view";

export default async function TaskPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrent();
  if (!user) redirect("/sign-in");
  const { id } = await params;
  return <TaskDetailView id={id} />;
}
