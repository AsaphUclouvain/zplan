"use client";

import { usePathname } from "next/navigation";
import { UserButton } from "@/features/auth/components/user-button";
import { MobileSidebar } from "./mobile-sidebar";
import { routeFor } from "./navigation";

/** The bar on top of the page panel: where you are, and your account. */
export const Navbar = () => {
  const route = routeFor(usePathname() ?? "/");
  const Icon = "icon" in route ? route.icon : null;

  return (
    <nav className="sticky top-0 z-20 flex h-13 shrink-0 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur-md md:px-6">
      <MobileSidebar />
      <div className="flex min-w-0 flex-1 items-center gap-2 text-[13px]">
        {Icon && <Icon className="size-4 text-subtle-foreground" />}
        <span className="truncate font-medium">{route.label}</span>
        <span className="hidden truncate text-muted-foreground md:inline">· {route.subtitle}</span>
      </div>
      <UserButton />
    </nav>
  );
};
