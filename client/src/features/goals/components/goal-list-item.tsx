"use client"

import { useGetListGoal } from "../api/use-get-list-goals" 
import { GoalItem } from "../components/goal-item"
import { useInView } from "react-intersection-observer"
import { useEffect } from 'react';
import { motion } from "motion/react";
import Link from "next/link";
import { PlusIcon, TargetIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/empty-state";


export const GoalListItem = () => {
    const {data, error, status, fetchNextPage} = useGetListGoal({ initialPage: 1, limit: 5 });

    const {ref, inView} = useInView();

    useEffect(()=>{
        if (inView)
            fetchNextPage();   
    }, [fetchNextPage, inView])

    const empty = status === 'success' && data.pages.every((page) => page.data.length === 0);

    return status === 'pending' ? (
        <div className="h-40 animate-pulse rounded-xl bg-muted" />
    ) : status === 'error' ? (
        <p className="text-sm text-destructive">{error?.message}</p>
    ) : empty ? (
        <div className="rounded-xl border border-dashed bg-white">
          <EmptyState
            icon={TargetIcon}
            title="No goal yet"
            hint="Create one: its sessions land in your backlog, ready to book."
            action={<Button asChild size="sm"><Link href="/add-goal?step=0"><PlusIcon /> New goal</Link></Button>}
            className="py-14"
          />
        </div>
    ) : (
        <div className="overflow-hidden rounded-xl border bg-white">
        <div className="hidden items-center gap-3 border-b bg-muted/40 px-5 py-2 text-xs text-muted-foreground md:flex">
            <span className="flex-1 pl-5.5">Goal</span>
            <span className="w-44 pr-6">Progress</span>
        </div>
        {data.pages.map((page) => {
            return (
            <div key={page.page} className="flex flex-col divide-y [&+&]:border-t">
                {page.data.map((item) => {
                return (
                    <motion.div
                        key={item.id}
                        
                        initial={{ opacity: 0, y: 6 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, margin: "-50px" }}
                        transition={{ duration: 0.25, ease: "easeOut" }}
                    >
                     <GoalItem goal={item}/>
                    </motion.div>
                );
                })}
            </div>
            );
        })}

        <div ref={ref}>{/*{isFetchingNextPage && 'Loading...'}*/}</div>
        </div>
     )
}