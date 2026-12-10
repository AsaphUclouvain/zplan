"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatTime, setTimeFormat, TIME_FORMATS, useTimeFormat } from "@/lib/preferences";
import { Segmented, SettingsRow, SettingsSection } from "./settings-section";

const THEMES = [
  { value: "light", label: "Light", icon: SunIcon },
  { value: "dark", label: "Dark", icon: MoonIcon },
  { value: "system", label: "System", icon: MonitorIcon },
] as const;

type Theme = (typeof THEMES)[number]["value"];

/** False on the server and in the first client render, true after: the theme is only known in the browser. */
const useMounted = () =>
  useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

/** A tiny drawing of the app in one theme: sidebar, header and two session blocks. */
function ThemePreview({ mode }: { mode: "light" | "dark" }) {
  const dark = mode === "dark";
  return (
    <div
      aria-hidden
      className={cn("flex h-full w-full gap-1 p-1.5", dark ? "bg-[oklch(0.155_0.006_260)]" : "bg-[oklch(0.975_0.003_250)]")}
    >
      <div className="flex w-1/4 flex-col gap-1 pt-1">
        {[0, 1, 2].map((i) => (
          <span key={i} className={cn("h-1 rounded-full", dark ? "bg-white/15" : "bg-black/10")} />
        ))}
      </div>
      <div className={cn("flex flex-1 flex-col gap-1 rounded-[3px] p-1.5", dark ? "bg-[oklch(0.215_0.008_260)]" : "bg-white")}>
        <span className={cn("h-1 w-1/2 rounded-full", dark ? "bg-white/25" : "bg-black/15")} />
        <span className={cn("h-2.5 w-3/4 rounded-[2px]", dark ? "bg-[oklch(0.72_0.1_196/0.45)]" : "bg-[oklch(0.52_0.1_196/0.25)]")} />
        <span className={cn("h-2.5 w-1/2 rounded-[2px]", dark ? "bg-[oklch(0.74_0.13_55/0.4)]" : "bg-[oklch(0.68_0.15_55/0.25)]")} />
      </div>
    </div>
  );
}

function ThemeChoice({ theme, selected, onSelect }: { theme: (typeof THEMES)[number]; selected: boolean; onSelect: () => void }) {
  const Icon = theme.icon;
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className="group flex w-full flex-col gap-2 text-left outline-none"
    >
      <span
        className={cn(
          "block aspect-[16/10] overflow-hidden rounded-md border transition-shadow",
          selected
            ? "border-primary shadow-[0_0_0_1px_var(--primary)]"
            : "group-hover:border-border-strong group-focus-visible:border-ring"
        )}
      >
        {theme.value === "system" ? (
          <span className="relative block h-full w-full">
            <ThemePreview mode="light" />
            <span className="absolute inset-0 [clip-path:polygon(100%_0,100%_100%,0_100%)]">
              <ThemePreview mode="dark" />
            </span>
          </span>
        ) : (
          <ThemePreview mode={theme.value} />
        )}
      </span>
      <span className={cn("flex items-center gap-1.5 text-xs font-medium", selected ? "text-foreground" : "text-muted-foreground")}>
        <Icon className="size-3.5" />
        {theme.label}
      </span>
    </button>
  );
}

export function AppearanceSection() {
  const { theme, setTheme } = useTheme();
  const mounted = useMounted();
  const timeFormat = useTimeFormat();
  const current = mounted ? (theme as Theme | undefined) : undefined;
  const sample = new Date(2026, 0, 1, 14, 30);

  return (
    <SettingsSection title="Appearance">
      <div className="px-4 py-3.5">
        <p className="text-[13px] font-medium text-foreground">Theme</p>
        <p className="mt-0.5 text-xs text-muted-foreground">System follows your device&apos;s light or dark setting.</p>
        <div role="radiogroup" aria-label="Theme" className="mt-3 grid max-w-md grid-cols-3 gap-3">
          {THEMES.map((t) => (
            <ThemeChoice key={t.value} theme={t} selected={current === t.value} onSelect={() => setTheme(t.value)} />
          ))}
        </div>
      </div>
      <SettingsRow label="Time format" hint={`Times show as ${formatTime(sample, timeFormat)}.`}>
        <Segmented label="Time format" value={timeFormat} options={TIME_FORMATS} onChange={setTimeFormat} />
      </SettingsRow>
    </SettingsSection>
  );
}
