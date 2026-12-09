import { requireUser } from "@/features/auth/require-user";
import { Dashboard } from "@/features/progress/components/dashboard";

export default async function Home() {
  await requireUser();

  return <Dashboard />;
}
