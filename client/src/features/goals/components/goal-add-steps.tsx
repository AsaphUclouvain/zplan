"use client";

import { useEffect } from "react"
import { z } from "zod"
import { useRouter, usePathname, useSearchParams, notFound, redirect } from "next/navigation";
import { Controller, useForm, FormProvider } from "react-hook-form";
import { useAddGoal } from "../api/use-add-goal";
import { GoalDescription } from "./goal-description";
import { GoalWindow } from "./goal-window";
import { GoalFrequency } from "./goal-frequency";
import { GoalMilestone } from "./goal-milestone";
import { GoalSubmit } from "./goal-submit";
import { goalAddSchema } from "../schemas";
import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { STORAGE_KEY, NUM_STEP } from "../constants"

const steps_wall = {
  0: [],
  1: ["description"],
  2: ["start_date", "deadline"],
  3: ["frequency", "frequency_value", "list_dates"],
  4: ["milestones"]
};

const getSavedData = () => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
};

export function GoalStepsSetting({ index } : { index: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // const index = parseInt(searchParams.get("step") || "0");
  // if (isNaN(index) || index < 0 || index > 4) {
  //   notFound();
  // }

  // const most_recent_step = parseInt(localStorage.getItem(STEP_KEY) || "0") || 0;
  // if (index > most_recent_step){
  //   redirect(`add-goal?step=${most_recent_step}`);
  // }

  const savedData = getSavedData() || {
    description: "",
    start_date: new Date(),
    deadline: new Date(),
    frequency: "daily",
    frequency_value: undefined,
    list_dates: [],
    min_session_duration: 30,
    milestones: []
  };

  const form = useForm<z.input<typeof goalAddSchema>, any, z.output<typeof goalAddSchema>>({
    resolver: zodResolver(goalAddSchema),
    defaultValues: savedData,
    mode: "onChange",
  });
  
  const formData = form.watch();
  useEffect(() => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(formData));
    }, [formData]);

  const { mutate, isPending } = useAddGoal();

  const onSubmit = async (values: z.infer<typeof goalAddSchema>) => {
    const normalizeDate = (d: Date) => {
      const copy = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
      return copy;
    };
    for (let step=0; step < NUM_STEP; step++){
      if (!await form.trigger(steps_wall[step])){
        router.push(`/add-goal?step=${step}`);
        return ;
      }
    }
    console.log(values);
    const payload = {
      ...values,
      start_date: normalizeDate(values.start_date),
      deadline: normalizeDate(values.deadline),
      list_dates: values.list_dates?.map(normalizeDate),
      milestones: values.milestones?.map((m) => ({
        ...m,
        target_date: normalizeDate(m.target_date),
      })),
    };
    mutate({ data: payload, config: {withCredentials: true} });
  };

  const setIndex = (newIndex: number) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("step", newIndex.toString());
    router.push(`${pathname}?${params.toString()}`);
  };

  return (
    <div className="w-full max-w-md">
      <FormProvider {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          {index === 0 && <GoalDescription setIndex={setIndex} />}
          {index === 1 && <GoalWindow setIndex={setIndex}/>}
          {index === 2 && <GoalFrequency setIndex={setIndex}/>}
          {index === 3 && <GoalMilestone setIndex={setIndex}/>}
          {index === 4 && <GoalSubmit setIndex={setIndex} isPending={isPending}/>}
        </form>
      </FormProvider>
    </div>
  );
}