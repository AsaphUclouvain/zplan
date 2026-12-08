"use client"

import { IoIosAddCircleOutline } from "react-icons/io"
import {
  Item,
  ItemContent,
  ItemDescription,
  ItemMedia,
  ItemTitle,
} from "@/components/ui/item"
import { useRouter } from "next/navigation"

export function GoalAddButton() {
    const router = useRouter();

    return (
        <Item
            role="button"
            onClick={()=>router.push("/add-goal?step=0")}
            tabIndex={0}
            onKeyDown={(e) => e.key === "Enter" && router.push("/add-goal?step=0")}
            className="group w-full cursor-pointer rounded-xl border border-dashed border-primary/30 bg-white transition-all hover:border-primary/60 hover:bg-primary/5"
        >
        <ItemMedia>
            <div className="flex size-11 items-center justify-center bg-transparent rounded-full bg-primary/10 text-primary transition-transform group-hover:scale-105">
                <IoIosAddCircleOutline className="size-7" />
            </div>
        </ItemMedia>

        <ItemContent>
            <ItemTitle>New goal</ItemTitle>
            <ItemDescription>
                Create a new goal and start tracking your progress.
            </ItemDescription>
        </ItemContent>
        </Item>
    )
}