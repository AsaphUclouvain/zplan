import { requireUser } from "@/features/auth/require-user";
import { SettingsView } from "@/features/settings/components/settings-view";

const SettingsPage = async () => {
  await requireUser();
  return <SettingsView />;
};

export default SettingsPage;
