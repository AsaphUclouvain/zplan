"use client";

import type { ReactNode } from "react";
import { format } from "date-fns";
import { ChevronDownIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface DatePickerProps {
  /** A Date, or its JSON string when restored from localStorage. */
  value?: Date | string;
  onChange: (date: Date | undefined) => void;
  placeholder?: string;
  /** Date format of the trigger label (date-fns). */
  dateFormat?: string;
  icon?: ReactNode;
  className?: string;
}

/** One date in a popover calendar. */
export function DatePicker({
  value,
  onChange,
  placeholder = "Pick a date",
  dateFormat = "PPP",
  icon,
  className,
}: DatePickerProps) {
  const date = value ? new Date(value) : undefined;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={cn("text-left font-normal", !date && "text-muted-foreground", className)}
        >
          {icon}
          {date ? format(date, dateFormat) : <span>{placeholder}</span>}
          {!icon && <ChevronDownIcon className="ml-2 h-4 w-4 opacity-50" />}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar mode="single" selected={date} onSelect={onChange} defaultMonth={date} />
      </PopoverContent>
    </Popover>
  );
}
