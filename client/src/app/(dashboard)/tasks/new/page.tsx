import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getCurrent } from "@/features/auth/queries";
import { NewTaskForm } from "@/features/tasks/components/new-task-form";

export default async function NewTaskPage() {
  const user = await getCurrent();
  if (!user) redirect("/sign-in");
  // useSearchParams needs a Suspense boundary.
  return (
    <Suspense>
      <NewTaskForm />
    </Suspense>
  );
}
