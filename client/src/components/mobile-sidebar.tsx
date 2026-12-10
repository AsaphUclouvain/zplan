"use client"

import { useState } from "react";
import { MenuIcon } from "lucide-react";
import { usePathname } from "next/navigation";

import { Sidebar } from "./sidebar";
import { Button } from "./ui/button";
import { Sheet, SheetContent, SheetTrigger } from "./ui/sheet";

export const MobileSidebar = () => {
  const pathname = usePathname();
  // The page the sheet was opened on: navigating elsewhere closes it.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const isOpen = openOn === pathname;

  return (
    <Sheet
      modal={false}
      open={isOpen}
      onOpenChange={(open) => setOpenOn(open ? pathname : null)}
    >
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="-ml-1 lg:hidden" aria-label="Open menu">
          <MenuIcon className="size-[18px]" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-[264px] p-0">
        <Sidebar onNavigate={() => setOpenOn(null)} />
      </SheetContent>
    </Sheet>
  );
};