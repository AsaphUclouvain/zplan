import { redirect } from "next/navigation";
import { getCurrent } from "@/features/auth/queries";
import { Dashboard } from "@/features/progress/components/dashboard";

export default async function Home() {
  const user = await getCurrent();

  if (!user) redirect("/sign-in");

  return <Dashboard />;
}
