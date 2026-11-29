import { UserButton } from "@/features/auth/components/user-button";
import { MobileSidebar } from "./mobile-sidebar"

const defaultMap = {
  title: "Home",
  description: "Monitor all of your goals and work sessions here",
};

export const Navbar = () => {
  return (
    <nav className="pt-4 px-6 flex items-center justify-between">
      <div className="flex-col hidden lg:flex">
        <h1 className="text-2xl font-semibold">
          Home
        </h1>
        <p className="text-muted-foreground">
          Monitor all your goals here
        </p>
      </div>
      <MobileSidebar />
      <UserButton />
    </nav>
  );
};