"use client";

import { useState } from "react";
import { toast } from "sonner";
import { LogOutIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { errorDetail } from "@/lib/errors";
import { useCurrent } from "@/features/auth/api/use-current";
import { useLogout } from "@/features/auth/api/use-logout";
import type { CurrentUser } from "@/features/auth/types";
import { useUpdateMe } from "../api/use-update-me";
import { NAME_MAX_LENGTH, NAME_MIN_LENGTH } from "@/features/auth/constants";
import { SettingsRow, SettingsSection } from "./settings-section";

const PROVIDER_LABEL: Record<CurrentUser["auth_provider"], string> = {
  google: "Google",
  direct: "Email and password",
};

/** The display name, saved on Enter or with Save; Save only appears once it changed. */
function NameForm({ user }: { user: CurrentUser }) {
  const [name, setName] = useState(user.name);
  const update = useUpdateMe();
  const trimmed = name.trim();
  const changed = trimmed !== user.name;
  const valid = trimmed.length >= NAME_MIN_LENGTH && trimmed.length <= NAME_MAX_LENGTH;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!changed || !valid || update.isPending) return;
    update.mutate(
      { name: trimmed },
      {
        onSuccess: (u) => {
          setName(u.name);
          toast.success("Name saved");
        },
        onError: (err) => toast.error(errorDetail(err, "Could not save your name")),
      }
    );
  };

  return (
    <form onSubmit={save} className="flex w-full items-center gap-2 sm:w-72">
      <Input
        aria-label="Name"
        value={name}
        maxLength={NAME_MAX_LENGTH}
        onChange={(e) => setName(e.target.value)}
        aria-invalid={changed && !valid}
        className="h-8 text-[13px]"
      />
      {changed && (
        <Button type="submit" size="sm" disabled={!valid || update.isPending}>
          Save
        </Button>
      )}
    </form>
  );
}

export function AccountSection() {
  const { data: user, isLoading } = useCurrent();
  const logout = useLogout();

  return (
    <SettingsSection title="Account">
      <SettingsRow label="Name" hint={`${NAME_MIN_LENGTH} to ${NAME_MAX_LENGTH} characters.`}>
        {isLoading || !user ? <Skeleton className="h-8 w-full sm:w-72" /> : <NameForm key={user.name} user={user} />}
      </SettingsRow>
      <SettingsRow label="Email">
        <span className="text-[13px] text-muted-foreground">{user?.email ?? "—"}</span>
      </SettingsRow>
      <SettingsRow label="Sign-in method">
        <span className="text-[13px] text-muted-foreground">{user ? PROVIDER_LABEL[user.auth_provider] : "—"}</span>
      </SettingsRow>
      <SettingsRow label="Log out" hint="Sign out of Z Plan on this device.">
        <Button variant="outline" size="sm" onClick={() => logout.mutate()} disabled={logout.isPending}>
          <LogOutIcon className="size-3.5" />
          Log out
        </Button>
      </SettingsRow>
    </SettingsSection>
  );
}
