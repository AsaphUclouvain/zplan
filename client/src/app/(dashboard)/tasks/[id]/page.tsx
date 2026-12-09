import { requireUser } from "@/features/auth/require-user";
import { TaskDetailView } from "@/features/tasks/components/task-detail-view";

export default async function TaskPage({ params }: { params: Promise<{ id: string }> }) {
  await requireUser();
  const { id } = await params;
  return <TaskDetailView id={id} />;
}
