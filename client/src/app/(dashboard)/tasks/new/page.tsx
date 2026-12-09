import { Suspense } from "react";
import { requireUser } from "@/features/auth/require-user";
import { NewTaskForm } from "@/features/tasks/components/new-task-form";

export default async function NewTaskPage() {
  await requireUser();
  // useSearchParams needs a Suspense boundary.
  return (
    <Suspense>
      <NewTaskForm />
    </Suspense>
  );
}
