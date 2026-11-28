"use client"
import { Button } from "@/components/ui/button"

const INDEX = 4;

export function GoalSubmit({ setIndex, isPending }: 
    { setIndex: (i: number) => void, isPending: boolean }){    
    return (
        <div className="space-y-6">
            <div>Everything is Ok. Let's do a summary of your goal</div>
            <div>...Sumary here</div>
            <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={() => setIndex(INDEX - 1)}>
                    Prev
                </Button>
                <Button type="submit" disabled={isPending}>
                    Finish
                </Button>
                <Button variant="ghost" type="button">
                    Cancel
                </Button>
            </div>
        </div>
    )
}