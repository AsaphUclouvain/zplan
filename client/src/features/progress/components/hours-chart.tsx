"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { fromDateKey } from "@/lib/dates";
import type { DayProgress } from "../api/use-progress";

const config = {
  done: { label: "Done (h)", color: "var(--chart-1)" },
  planned: { label: "Booked (h)", color: "var(--chart-2)" },
} satisfies ChartConfig;

/** Hours per day: confirmed at the bottom, booked and not confirmed on top. */
export function HoursChart({ days, className }: { days: DayProgress[]; className?: string }) {
  const data = days.map((d) => ({
    label: fromDateKey(d.date).toLocaleDateString("en-US", { weekday: "short", day: "numeric" }),
    done: +(d.confirmed_minutes / 60).toFixed(2),
    planned: +(d.planned_minutes / 60).toFixed(2),
  }));

  return (
    <ChartContainer config={config} className={className ?? "h-56 w-full"}>
      <BarChart data={data} margin={{ left: -16, right: 4, top: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} fontSize={11} interval="preserveStartEnd" />
        <YAxis tickLine={false} axisLine={false} width={40} fontSize={11} allowDecimals={false} />
        <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
        <Bar dataKey="done" stackId="h" fill="var(--color-done)" radius={[0, 0, 4, 4]} />
        <Bar dataKey="planned" stackId="h" fill="var(--color-planned)" radius={[4, 4, 0, 0]} />
      </BarChart>
    </ChartContainer>
  );
}
