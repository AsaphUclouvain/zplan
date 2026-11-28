"use client";
import * as React from "react";
import { useFormContext, Controller } from "react-hook-form";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";
import { ChevronDownIcon } from "lucide-react";
import { STEP_KEY } from "../constants"
import { setCookie, getCookie } from "@/lib/cookie"


const INDEX = 2;

const frequencies = [
  {
    value: "daily",
    title: "Daily",
    description: "You commit to a daily paced schedule",
  },
  {
    value: "weekly",
    title: "Weekly",
    description: "You work every week to reach your goal",
  },
  {
    value: "monthly",
    title: "Monthly",
    description: "No pressure, one session per month",
  },
  {
    value: "n_days",
    title: "N days",
    description: "Set your own pace in days",
  },
  {
    value: "irregular",
    title: "Irregular",
    description: "Choose your specific day of work",
  },
] as const;

interface GoalFrequencyCardProps {
  title: string;
  description: string;
  isSelected: boolean;
  onClick: () => void;
}

// GOOD PRACTICE: Rend la carte cliquable et applique des styles visuels selon la sélection
export function GoalFrequencyCard({
  title,
  description,
  isSelected,
  onClick,
}: GoalFrequencyCardProps) {
  return (
    <Card
      onClick={onClick}
      className={`w-full cursor-pointer transition-all border-2 ${
        isSelected
          ? "border-primary bg-primary/5 shadow-sm"
          : "border-border hover:border-muted-foreground/50"
      }`}
    >
      <CardHeader className="p-4">
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
    </Card>
  );
}

export function GoalFrequency({ setIndex }: { setIndex: (i: number) => void }) {
  const { control, trigger, watch, formState: { errors }} = useFormContext();

  const [
    frequency,
    frequency_value,
    list_dates
  ] = watch(["frequency", "frequency_value", "list_dates"]);

  React.useEffect(()=>{
    const maxInt = (a: number, b: number)=>{
        if (a > b)
            return a;
        return b;
    }
    const fieldChecker = async ()=>{
        const isValid = await trigger(["frequency", "frequency_value", "list_dates"]);
        const lastStep = parseInt(getCookie(STEP_KEY) || "0") || 0;
        if (isValid){
            setCookie(STEP_KEY, String(maxInt(INDEX + 1, lastStep)));
        }else{
            setCookie(STEP_KEY, String(INDEX));
        }
    }
    fieldChecker();
  }, [frequency, frequency_value, list_dates]);

  const handleNext = async () => {
    const isValid = await trigger(["frequency", "frequency_value", "list_dates"]);
    if (isValid)
      setIndex(3)
  };

  return (
    <div className="space-y-6">
      <Controller
        name="frequency"
        control={control}
        render={({ field }) => (
          <div className="grid gap-3">
            {frequencies.map((freq) => (
              <React.Fragment key={freq.value}>
                <GoalFrequencyCard
                    title={freq.title}
                    description={freq.description}
                    isSelected={field.value === freq.value}
                    onClick={() => field.onChange(freq.value)}
                />

                {/* Conditional Input for 'n_days' */}
                {freq.value === "n_days" && field.value === "n_days" && (
                  <div className="pl-4 border-l-2 border-primary my-1">
                      <Controller
                          name="frequency_value"
                          control={control}
                          render={({ field: subField }) => (
                          <div className="space-y-2">
                              <Label htmlFor="frequency_value">
                              Every how many days?
                              </Label>
                              <Input
                                  id="frequency_value"
                                  type="number"
                                  min={1}
                                  placeholder="e.g. 3"
                                  {...subField}
                                  value={subField.value ?? ""}
                                  onChange={(e) =>
                                      subField.onChange(e.target.valueAsNumber || "")
                                  }
                              />
                          </div>
                          )}
                      />
                  </div>
                )}

                {freq.value === "irregular" && field.value === "irregular" && (
                  <div className="pl-4 border-l-2 border-primary my-1">
                    <Controller
                      name="list_dates"
                      control={control}
                      render={({ field: subField }) => (
                      <div className="space-y-2">
                          <Label>Select specific dates</Label>
                          <Popover>
                          <PopoverTrigger asChild>
                              <Button
                              variant="outline"
                              className="w-full justify-between text-left font-normal"
                              >
                              {subField.value && subField.value.length > 0
                                  ? `${subField.value.length} date(s) selected`
                                  : "Pick dates"}
                              <ChevronDownIcon className="ml-2 h-4 w-4 opacity-50" />
                              </Button>
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0" align="start">
                              <Calendar
                                  mode="multiple"
                                  selected={subField.value || []}
                                  onSelect={subField.onChange}
                              />
                          </PopoverContent>
                          </Popover>

                          {/* Selected Dates Badges Preview */}
                          {subField.value && subField.value.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                              {subField.value.map((date: Date, index: number) => (
                              <span
                                  key={index}
                                  className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-primary/10 text-primary"
                              >
                                  {format(date, "PP")}
                              </span>
                              ))}
                          </div>
                          )}
                      </div>
                      )}
                    />
                  </div>
                )}
              </React.Fragment>
            ))}
          </div>
        )}
      />
      <div className="flex gap-2">
        <Button type="button" variant="outline" onClick={() => setIndex(1)}>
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

