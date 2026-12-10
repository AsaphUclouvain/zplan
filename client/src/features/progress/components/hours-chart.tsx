"use client";

import { Bar, BarChart, CartesianGrid, ReferenceLine, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { fromDateKey, toDateKey } from "@/lib/dates";
import type { DayProgress } from "../api/use-progress";

const config = {
  done: { label: "Done (h)", color: "var(--chart-1)" },
  planned: { label: "Booked (h)", color: "var(--chart-2)" },
} satisfies ChartConfig;

/** Hours per day: confirmed at the bottom, booked and not confirmed on top. A thin line marks today. */
export function HoursChart({ days, className }: { days: DayProgress[]; className?: string }) {
  const todayKey = toDateKey(new Date());
  const data = days.map((d) => {
    const date = fromDateKey(d.date);
    return {
      key: d.date,
      label: d.date === todayKey ? "Today" : date.toLocaleDateString("en-US", { weekday: "narrow", day: "numeric" }),
      done: +(d.confirmed_minutes / 60).toFixed(2),
      planned: +(d.planned_minutes / 60).toFixed(2),
    };
  });
  const todayLabel = data.find((d) => d.key === todayKey)?.label;

  return (
    <ChartContainer config={config} className={className ?? "h-52 w-full"}>
      <BarChart data={data} margin={{ left: -20, right: 4, top: 8 }} barCategoryGap="28%">
        <CartesianGrid vertical={false} strokeDasharray="3 3" />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} fontSize={11} interval="preserveStartEnd" />
        <YAxis tickLine={false} axisLine={false} width={40} fontSize={11} allowDecimals={false} tickFormatter={(v) => `${v}h`} />
        <ChartTooltip cursor={{ fill: "var(--muted)", radius: 4 }} content={<ChartTooltipContent />} />
        {todayLabel && <ReferenceLine x={todayLabel} stroke="var(--border-strong)" strokeDasharray="2 3" />}
        <Bar dataKey="done" stackId="h" fill="var(--color-done)" radius={[0, 0, 3, 3]} />
        <Bar dataKey="planned" stackId="h" fill="var(--color-planned)" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ChartContainer>
  );
}
