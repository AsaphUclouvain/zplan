"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BellIcon, CalendarDaysIcon, HouseIcon, InboxIcon, SettingsIcon, TargetIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export const routes = [
  { label: "Home", href: "/", icon: HouseIcon, subtitle: "Your day and your week at a glance" },
  { label: "Goals", href: "/goals", icon: TargetIcon, subtitle: "What you are working towards" },
  { label: "Backlog", href: "/backlog", icon: InboxIcon, subtitle: "Sessions waiting for a slot" },
  { label: "Calendar", href: "/schedule", icon: CalendarDaysIcon, subtitle: "Your booked sessions" },
  { label: "Notifications", href: "/notifications", icon: BellIcon, subtitle: "Reminders and check-ins" },
  // Pages reached from the others, not in the menu.
  { label: "Task", href: "/tasks", hidden: true, subtitle: "Everything for one task" },
  // Reached from the gear at the foot of the sidebar and from the account menu.
  { label: "Settings", href: "/settings", icon: SettingsIcon, hidden: true, subtitle: "Theme, clock and account" },
] as const;

/** The route a path belongs to: "/goals/abc" belongs to "/goals". */
export function routeFor(pathname: string) {
  return (
    routes.find((r) => r.href !== "/" && (pathname === r.href || pathname.startsWith(`${r.href}/`))) ??
    routes[0]
  );
}

export const Navigation = ({ onNavigate }: { onNavigate?: () => void }) => {
  const pathname = usePathname();
  const active = routeFor(pathname ?? "/");

  return (
    <ul className="flex flex-col gap-px">
      {routes.map((item) => {
        if ("hidden" in item) return null;
        const isActive = active.href === item.href;
        const Icon = item.icon;

        return (
          <li key={item.href}>
            <Link
              href={item.href}
              onClick={onNavigate}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex h-8 items-center gap-2.5 rounded-md px-2 text-[13px] font-medium text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-foreground",
                isActive && "bg-card text-foreground shadow-[0_0_0_1px_var(--border),0_1px_2px_oklch(0.2_0.01_260/0.05)] hover:bg-card"
              )}
            >
              <Icon className={cn("size-4", isActive ? "text-primary" : "text-subtle-foreground")} strokeWidth={2} />
              {item.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
};
