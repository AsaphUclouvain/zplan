"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GoHome, GoHomeFill } from "react-icons/go";
import { RiCalendarScheduleLine, RiCalendarScheduleFill } from "react-icons/ri";
import { HiOutlineTrophy, HiMiniTrophy } from "react-icons/hi2";
import { RiTaskLine, RiTaskFill } from "react-icons/ri";
import { IoNotificationsOutline, IoNotificationsSharp } from "react-icons/io5";
import { cn } from "@/lib/utils";

export const routes = [
  { label: "Home", href: "/", icon: GoHome, activeIcon: GoHomeFill, subtitle: "Your week at a glance" },
  { label: "Goals", href: "/goals", icon: HiOutlineTrophy, activeIcon: HiMiniTrophy, subtitle: "What you are working towards" },
  { label: "Backlog", href: "/backlog", icon: RiTaskLine, activeIcon: RiTaskFill, subtitle: "Sessions waiting for a slot" },
  { label: "Schedule", href: "/schedule", icon: RiCalendarScheduleLine, activeIcon: RiCalendarScheduleFill, subtitle: "Your booked sessions" },
  { label: "Notifications", href: "/notifications", icon: IoNotificationsOutline, activeIcon: IoNotificationsSharp, subtitle: "Reminders and check-ins" },
  // Pages reached from the others, not in the menu.
  { label: "Task", href: "/tasks", hidden: true, subtitle: "Everything for one task" },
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
    <ul className="flex flex-col gap-1">
      {routes.map((item) => {
        if ("hidden" in item) return null;
        const isActive = active.href === item.href;
        const Icon = isActive ? item.activeIcon : item.icon;

        return (
          <li key={item.href}>
            <Link href={item.href} onClick={onNavigate} aria-current={isActive ? "page" : undefined}>
              <div
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium text-neutral-500 transition hover:bg-white/70 hover:text-foreground",
                  isActive && "bg-white text-primary shadow-sm hover:bg-white hover:text-primary"
                )}
              >
                <Icon className={cn("size-5", isActive ? "text-primary" : "text-neutral-400")} />
                {item.label}
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
};
