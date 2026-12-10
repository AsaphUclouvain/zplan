"use client";

import Link from "next/link";
import { Loader, LogOut, SettingsIcon } from "lucide-react";
import { paths } from "@/config/local-paths";
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
    DropdownMenu,
    DropdownMenuTrigger,
    DropdownMenuContent,
    DropdownMenuItem
} from "@/components/ui/dropdown-menu";
import { DottedSeparator } from "@/components/dotted-separator";
import { useLogout } from "../api/use-logout";
import { useCurrent } from "../api/use-current";

export const UserButton = () => {
    const { mutate: logout } = useLogout();
    const { data: user, isLoading } = useCurrent();

    if (isLoading){
        return (
            <div className="size-8 rounded-full flex items-center justify-center bg-muted">
                <Loader className="size-4 animate-spin text-muted-foreground" />
            </div>
        )
    }

    if (!user){
        return null;
    }

    const { name, email } = user;

    const avatarFallback = name
        ? name.charAt(0).toUpperCase()
        : email.charAt(0).toUpperCase() ?? "U";

    return (
        <DropdownMenu modal={false}>
            <DropdownMenuTrigger className="outline-none relative">
                <Avatar className="size-8 transition hover:ring-4 hover:ring-muted">
                    <AvatarFallback className="bg-primary-soft text-[13px] font-semibold text-primary flex items-center justify-center">
                        {avatarFallback}
                    </AvatarFallback>
                </Avatar>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" side="bottom" className="w-64" sideOffset={8}>
                <div className="flex flex-col items-center justify-center gap-2 px-2.5 py-4">
                    <Avatar className="size-12">
                        <AvatarFallback className="bg-primary-soft text-lg font-semibold text-primary flex items-center justify-center">
                            {avatarFallback}
                        </AvatarFallback>
                    </Avatar>
                    <div className="flex flex-col items-center justify-center">
                        <p className="text-sm font-medium text-foreground">
                            {name || "User"}
                        </p>
                        <p className="text-xs text-muted-foreground">{email}</p>
                    </div>
                </div>
                <DottedSeparator className="mb-1" />
                <DropdownMenuItem asChild className="h-9 cursor-pointer">
                    <Link href={paths.settings.getHref()}>
                        <SettingsIcon className="size-4 mr-2" />
                        Settings
                    </Link>
                </DropdownMenuItem>
                <DropdownMenuItem
                onClick={() => logout()}
                className="h-9 flex items-center justify-center text-destructive font-medium cursor-pointer"
                >
                    <LogOut className="size-4 mr-2" />
                Log out
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
  );
}