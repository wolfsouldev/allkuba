"use client";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";

const config = {
  entries: { label: "Entradas", color: "#469d88" },
  exits: { label: "Salidas", color: "#b87a42" },
};
export function MovementChart({
  points,
}: {
  points: { label: string; entries: number; exits: number }[];
}) {
  return (
    <ChartContainer config={config} className="inventory-chart">
      <BarChart
        data={points}
        accessibilityLayer
        margin={{ left: 0, right: 10, top: 8 }}
      >
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" minTickGap={20} />
        <YAxis width={52} allowDecimals={false} />
        <ChartTooltip content={<ChartTooltipContent />} />
        <ChartLegend content={<ChartLegendContent />} />
        <Bar
          dataKey="entries"
          fill="var(--color-entries)"
          radius={[3, 3, 0, 0]}
        />
        <Bar dataKey="exits" fill="var(--color-exits)" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ChartContainer>
  );
}
