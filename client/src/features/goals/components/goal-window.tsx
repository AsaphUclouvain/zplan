"use client";

import { useEffect } from "react";
import { format } from "date-fns";
import { ChevronDownIcon } from "lucide-react";
import { useFormContext, Controller } from "react-hook-form";

import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Field,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { STEP_KEY } from "../constants";
import { setCookie, getCookie } from "@/lib/cookie"


interface DatePickerProps {
  value?: Date;
  onChange: (date: Date | undefined) => void;
  placeholder?: string;
}

const INDEX = 1;

function DatePicker({ value, onChange, placeholder = "Pick a date" }: DatePickerProps) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={`w-[212px] justify-between text-left font-normal ${
            !value ? "text-muted-foreground" : ""
          }`}
        >
          {value ? format(value, "PPP") : <span>{placeholder}</span>}
          <ChevronDownIcon className="ml-2 h-4 w-4 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={value}
          onSelect={onChange}
          defaultMonth={value}
        />
      </PopoverContent>
    </Popover>
  );
}

export function GoalWindow({ setIndex }: { setIndex: (i: number) => void }) {
  const { control, trigger, getValues, watch } = useFormContext();

  const [start_date, deadline] = watch(["start_date", "deadline"]);
  useEffect(()=>{
      const maxInt = (a: number, b: number)=>{
          if (a > b)
              return a;
          return b;
      }
      const fieldChecker = async ()=>{
          const isValid = await trigger(["start_date", "deadline"]);
          const lastStep = parseInt(getCookie(STEP_KEY) || "0") || 0;
          if (isValid){
              setCookie(STEP_KEY, String(maxInt(INDEX + 1, lastStep)));
          }else{
              setCookie(STEP_KEY, String(INDEX));
          }
      }
      fieldChecker();
  }, [start_date, deadline]);

  const handleNext = async () => {
    const isValid = await trigger(["start_date", "deadline"]);
    console.log("Are start date and deadline valid ?", isValid);
    if (isValid) setIndex(2);
  };

  return (
    <div className="space-y-6">
      <Controller
        name="start_date"
        control={control}
        render={({ field }) => (
          <FieldGroup>
            <Field>
              <FieldLabel>Start Date</FieldLabel>
              <DatePicker
                value={field.value}
                onChange={field.onChange}
                placeholder="Select start date"
              />
            </Field>
          </FieldGroup>
        )}
      />
      <Controller
        name="deadline"
        control={control}
        render={({ field }) => (
          <FieldGroup>
            <Field>
              <FieldLabel>Deadline</FieldLabel>
              <DatePicker
                value={field.value}
                onChange={field.onChange}
                placeholder="Select deadline"
              />
            </Field>
          </FieldGroup>
        )}
      />
      <div className="flex gap-2">
        <Button type="button" variant="outline" onClick={() => setIndex(0)}>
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