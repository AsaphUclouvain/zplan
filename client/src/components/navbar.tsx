"use client";

import { usePathname } from "next/navigation";
import { UserButton } from "@/features/auth/components/user-button";
import { MobileSidebar } from "./mobile-sidebar";
import { routeFor } from "./navigation";

export const Navbar = () => {
  const route = routeFor(usePathname() ?? "/");

  return (
    <nav className="flex items-center justify-between px-6 pt-5">
      <div className="hidden flex-col lg:flex">
        <h1 className="text-2xl font-semibold tracking-tight">{route.label}</h1>
        <p className="text-sm text-muted-foreground">{route.subtitle}</p>
      </div>
      <MobileSidebar />
      <UserButton />
    </nav>
  );
};
