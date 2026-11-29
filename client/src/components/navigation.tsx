import Link from "next/link";
import {GoHome, GoHomeFill} from "react-icons/go";
import { RiCalendarScheduleLine, RiCalendarScheduleFill } from "react-icons/ri";
import { HiOutlineTrophy, HiMiniTrophy } from "react-icons/hi2";
import { HiOutlineBell, HiMiniBell } from "react-icons/hi2";
import { RiTaskLine, RiTaskFill } from 'react-icons/ri';
import { IoNotificationsOutline, IoNotificationsSharp } from "react-icons/io5";
import { cn } from "@/lib/utils";

const routes = [
    {
        label: "home",
        href: "/",
        icon: GoHome,
        activeIcon: GoHomeFill
    },
    {
        label: "goals",
        href: "/goals",
        icon: HiOutlineTrophy,
        activeIcon: HiMiniTrophy
    },
    {
        label: "backlog",
        href: "/backlog",
        icon: RiTaskLine,
        activeIcon: RiTaskFill
    },
    {
        label: "schedule",
        href: "/schedule",
        icon: RiCalendarScheduleLine,
        activeIcon: RiCalendarScheduleFill 
    },
    {
        label: "actions center",
        href: "/actions",
        icon: HiOutlineBell,
        activeIcon: HiMiniBell
    },
    {
        label: "notifications",
        href: "/notifications",
        icon: IoNotificationsOutline,
        activeIcon: IoNotificationsSharp
    }
]

export const Navigation = () => {
    return (
        <ul className="flex flex-col">
            {routes.map((item) => {
                const isActive = true;
                const Icon = isActive ? item.activeIcon: item.icon;

                return (
                    <Link key={item.href} href={item.href}>
                        <div className={cn(
                            "flex items-center gap-2.5 p-2.5 rounded-md font-medium hover:text-primary transition text-neutral-500",
                            isActive && "bg-white shadow-sm hover:opacity-100 text-primary"
                        )}>
                            <Icon className="size-5 text-neutral-500" />
                            {item.label}
                        </div>
                    </Link>
                )
            })}
        </ul>
    )
}