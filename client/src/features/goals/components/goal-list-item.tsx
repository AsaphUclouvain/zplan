"use client"

import { useGetListGoal } from "../api/use-get-list-goals" 
import { GoalItem } from "../components/goal-item"
import { useInView } from "react-intersection-observer"
import { useEffect } from 'react';
import { motion } from "motion/react";


export const GoalListItem = () => {
    const {data, error, status, fetchNextPage} = useGetListGoal({ initialPage: 1, limit: 5 });

    const {ref, inView} = useInView();

    useEffect(()=>{
        if (inView)
            fetchNextPage();   
    }, [fetchNextPage, inView])

    const empty = status === 'success' && data.pages.every((page) => page.data.length === 0);

    return status === 'pending' ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
    ) : status === 'error' ? (
        <p className="text-sm text-destructive">{error?.message}</p>
    ) : empty ? (
        <p className="text-sm text-muted-foreground">No goal yet. Create one above: its sessions land in your backlog.</p>
    ) : (
        <div className="flex flex-col gap-2">
        {data.pages.map((page) => {
            return (
            <div key={page.page} className="flex flex-col gap-2">
                {page.data.map((item) => {
                return (
                    <motion.div
                        key={item.id}
                        
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, margin: "-50px" }}
                        transition={{ duration: 0.4, ease: "easeOut" }}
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