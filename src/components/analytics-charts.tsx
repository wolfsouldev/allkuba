"use client";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
} from "./ui/chart";

const config = {
  income: { label: "Ingresos netos", color: "#3368de" },
  expense: { label: "Gastos netos", color: "#c27641" },
  cash: { label: "Caja acumulada", color: "#2f8f5b" },
  amount: { label: "Importe", color: "#397b86" },
  count: { label: "Pedidos", color: "#3368de" },
};
const compact = (v: number) =>
  Intl.NumberFormat("es", { notation: "compact" }).format(v);

type Point = { label: string; income: number; expense: number; cash: number };
type Slice = { label: string; amount: number; color?: string };
export type ChartSet = {
  title: string;
  index: string;
  note: string;
  data: Slice[];
  color: string;
  unit?: "money" | "count";
};

function Ranking({ set }: { set: ChartSet }) {
  const rows = set.data;
  return (
    <section className="paper edit">
      <small>{set.index}</small>
      <h2>{set.title}</h2>
      <small>{set.note}</small>
      {rows.length ? (
        <ChartContainer
          config={config}
          className="w-full"
          style={{ height: Math.max(170, rows.length * 38) }}
        >
          <BarChart
            layout="vertical"
            data={rows}
            accessibilityLayer
            margin={{ left: 4, right: 20 }}
          >
            <XAxis
              type="number"
              tickFormatter={compact}
              allowDecimals={false}
            />
            <YAxis dataKey="label" type="category" width={104} interval={0} />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Bar dataKey="amount" radius={3} maxBarSize={20} fill={set.color}>
              {rows.map((r) => (
                <Cell key={r.label} fill={r.color || set.color} />
              ))}
            </Bar>
          </BarChart>
        </ChartContainer>
      ) : (
        <p>Sin registros en este período.</p>
      )}
    </section>
  );
}

export function AnalyticsCharts({
  trend,
  sets,
  cur,
}: {
  trend: Point[];
  sets: ChartSet[];
  cur: string;
}) {
  return (
    <div className="chart-grid">
      {trend.length > 0 && (
        <section className="paper edit wide">
          <small>01 / EVOLUCIÓN · {cur}</small>
          <h2>Ingresos, gastos y caja acumulada</h2>
          <ChartContainer config={config} className="h-[300px] w-full">
            <ComposedChart
              data={trend}
              margin={{ left: 8, right: 18 }}
              accessibilityLayer
            >
              <CartesianGrid vertical={false} />
              <XAxis dataKey="label" minTickGap={24} />
              <YAxis width={60} tickFormatter={compact} />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              {(["income", "expense"] as const).map((k) => (
                <Area
                  key={k}
                  dataKey={k}
                  stroke={config[k].color}
                  fill={config[k].color}
                  fillOpacity={0.15}
                  strokeWidth={2}
                />
              ))}
              <Line
                dataKey="cash"
                stroke={config.cash.color}
                strokeWidth={2.5}
                strokeDasharray="5 4"
                dot={false}
              />
            </ComposedChart>
          </ChartContainer>
        </section>
      )}
      {sets.map((s) => (
        <Ranking key={s.index} set={s} />
      ))}
    </div>
  );
}
