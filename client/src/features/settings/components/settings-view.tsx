import { AccountSection } from "./account-section";
import { AppearanceSection } from "./appearance-section";

/** Settings: how Z Plan looks on this device, and the account. Deliberately short. */
export function SettingsView() {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 py-2">
      <AppearanceSection />
      <AccountSection />
    </div>
  );
}
