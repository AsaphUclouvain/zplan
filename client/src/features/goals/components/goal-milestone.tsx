"use client";

import { useEffect } from "react";
import { format } from "date-fns";
import { PlusIcon, Trash2Icon, CalendarIcon } from "lucide-react";
import { useFormContext, useFieldArray, Controller } from "react-hook-form";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { STEP_KEY } from "../constants";
import { setCookie, getCookie } from "@/lib/cookie"


const INDEX = 3;

export function GoalMilestone({ setIndex } : { setIndex: (i: number)=>void }) {
  const {
    control,
    formState: { errors },
    trigger,
    getFieldState,
    watch
  } = useFormContext();

  const milestones = watch("milestones");
  useEffect(()=>{
    const maxInt = (a: number, b: number)=>{
        if (a > b)
            return a;
        return b;
    }
    const fieldChecker = async ()=>{
        const isValid = await trigger(["milestones"]);
        const lastStep = parseInt(getCookie(STEP_KEY) || "0") || 0;
        if (isValid){
            setCookie(STEP_KEY, String(maxInt(INDEX + 1, lastStep)));
        }else{
            setCookie(STEP_KEY, String(INDEX));
        }
    }
    fieldChecker();
  }, [milestones]);
  

  const { fields, append, remove } = useFieldArray({
    control,
    name: "milestones",
  });

  const handleAddMilestone = () => {
    append({
      description: "",
      target_date: new Date(),
    });
  };

  const handleNext = async () => {
    const isValid = await trigger(["milestones"]);
    if (isValid) setIndex(INDEX + 1);
    else console.log(getFieldState("milestones"));
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-medium">Goal Milestones</h3>
          <p className="text-sm text-muted-foreground">
            Add milestones to break down your goal into manageable steps.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleAddMilestone}
          className="flex items-center gap-1.5"
        >
          <PlusIcon className="h-4 w-4" />
            Add Milestone
        </Button>
      </div>

      {fields.length === 0 ? (
        <div className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
          No milestones added yet. Click &quot;Add Milestone&quot; to create one.
        </div>
      ) : (
        <div className="space-y-4">
          {fields.map((fieldItem, index) => {
            // Retrieve field-specific errors safely
            const milestoneErrors = (errors.milestones as any)?.[index];

            return (
              <div
                key={fieldItem.id} // GOOD PRACTICE: Always use fieldItem.id as the key
                className="relative grid gap-4 rounded-lg border p-4 shadow-sm bg-card md:grid-cols-[1fr_200px_auto]"
              >
                {/* Milestone Description Input */}
                <Controller
                  name={`milestones.${index}.description`}
                  control={control}
                  render={({ field }) => (
                    <div className="space-y-1.5">
                      <Label htmlFor={`milestones.${index}.description`}>
                        Milestone {index + 1} Description
                      </Label>
                      <Input
                        id={`milestones.${index}.description`}
                        placeholder="e.g. Complete chapter 1 review"
                        {...field}
                      />
                      {milestoneErrors?.description && (
                        <p className="text-xs font-medium text-destructive">
                          {milestoneErrors.description.message}
                        </p>
                      )}
                    </div>
                  )}
                />

                {/* Milestone Target Date Picker */}
                <Controller
                    name={`milestones.${index}.target_date`}
                    control={control}
                    render={({ field }) => (
                    <div className="space-y-1.5">
                        <Label>Target Date</Label>
                        <Popover>
                                <PopoverTrigger asChild>
                                    <Button
                                        variant="outline"
                                        className="w-full justify-start text-left font-normal"
                                    >
                                        <CalendarIcon className="mr-2 h-4 w-4" />
                                        {field.value
                                        ? format(new Date(field.value), "PP")
                                        : "Pick a date"}
                                    </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-auto p-0" align="start">
                                    <Calendar
                                        mode="single"
                                        selected={field.value ? new Date(field.value) : undefined}
                                        onSelect={field.onChange}
                                    />
                                </PopoverContent>
                        </Popover>
                      {milestoneErrors?.target_date && (
                        <p className="text-xs font-medium text-destructive">
                          {milestoneErrors.target_date.message}
                        </p>
                      )}
                    </div>
                  )}
                />

                {/* Remove Milestone Button */}
                <div className="flex items-end pb-0.5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => remove(index)}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2Icon className="h-4 w-4" />
                    <span className="sr-only">Remove milestone</span>
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <div className="flex gap-2">
        <Button type="button" variant="outline" onClick={() => setIndex(2)}>
          Prev
        </Button>
        <Button type="button" onClick={handleNext}>
          Next
        </Button>
        <Button variant="ghost" type="button">
          Cancel
        </Button>
      </div>
    </div>
  );
}