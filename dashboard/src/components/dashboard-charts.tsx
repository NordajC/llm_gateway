"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "recharts";

import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Panel } from "@/components/dashboard-panels";

export type ChartDatum = Record<string, number | string>;

export type ChartSeries = {
  key: string;
  label: string;
  color: string;
};

type TrendChartProps = {
  title: string;
  description: string;
  data: ChartDatum[];
  series: ChartSeries[];
  type?: "line" | "bar";
  valueFormatter?: (value: number) => string;
  className?: string;
};

export function TrendChart({
  title,
  description,
  data,
  series,
  type = "line",
  valueFormatter = formatNumberTick,
  className,
}: TrendChartProps) {
  const chartData: Array<ChartDatum & { shortDate: string }> = data.map((item) => ({
    ...item,
    shortDate: String(item.date ?? "").slice(5),
  }));
  const xTicks = getXAxisTicks(
    chartData.map((item) => String(item.shortDate)),
    6
  );
  const top = Math.max(
    ...chartData.flatMap((item) =>
      series.map((entry) => metricNumber(item[entry.key]))
    ),
    0
  );
  const yTicks = getYAxisTicks(top);
  const config = series.reduce<ChartConfig>((current, entry) => {
    current[entry.key] = {
      label: entry.label,
      color: entry.color,
    };
    return current;
  }, {});

  return (
    <Panel title={title} description={description} className={className}>
      <ChartContainer config={config} className="h-[250px] w-full aspect-auto">
        {type === "bar" ? (
          <BarChart data={chartData} margin={{ left: 0, right: 12, bottom: 8 }}>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="shortDate"
              ticks={xTicks}
              minTickGap={18}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              ticks={yTicks}
              domain={[0, yTicks[yTicks.length - 1]]}
              tickFormatter={(value) => valueFormatter(Number(value))}
              width={54}
              tickLine={false}
              axisLine={false}
            />
            <ChartTooltip content={<ChartTooltipContent />} />
            {series.length > 1 ? <ChartLegend content={<ChartLegendContent />} /> : null}
            {series.map((entry) => (
              <Bar
                key={entry.key}
                dataKey={entry.key}
                fill={`var(--color-${entry.key})`}
                radius={[3, 3, 0, 0]}
              />
            ))}
          </BarChart>
        ) : (
          <LineChart data={chartData} margin={{ left: 0, right: 12, bottom: 8 }}>
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="shortDate"
              ticks={xTicks}
              minTickGap={18}
              tickLine={false}
              axisLine={false}
            />
            <YAxis
              ticks={yTicks}
              domain={[0, yTicks[yTicks.length - 1]]}
              tickFormatter={(value) => valueFormatter(Number(value))}
              width={54}
              tickLine={false}
              axisLine={false}
            />
            <ChartTooltip content={<ChartTooltipContent />} />
            {series.length > 1 ? <ChartLegend content={<ChartLegendContent />} /> : null}
            {series.map((entry) => (
              <Line
                key={entry.key}
                dataKey={entry.key}
                type="monotone"
                stroke={`var(--color-${entry.key})`}
                strokeWidth={2}
                dot={false}
              />
            ))}
          </LineChart>
        )}
      </ChartContainer>
    </Panel>
  );
}

export function getXAxisTicks(labels: string[], maxTicks: number) {
  if (labels.length <= maxTicks) return labels;

  const lastIndex = labels.length - 1;
  const step = Math.ceil(lastIndex / (maxTicks - 1));
  const ticks = labels.filter((_, index) => index % step === 0);

  if (ticks[ticks.length - 1] !== labels[lastIndex]) {
    ticks.push(labels[lastIndex]);
  }

  return ticks;
}

export function getYAxisTicks(maxValue: number, steps = 4) {
  const top = getRoundedTop(maxValue);
  return Array.from({ length: steps + 1 }, (_, index) =>
    Number(((top / steps) * index).toFixed(2))
  );
}

export function getRoundedTop(maxValue: number) {
  if (maxValue <= 0) return 4;

  const magnitude = 10 ** Math.floor(Math.log10(maxValue));
  const normalized = maxValue / magnitude;
  const rounded =
    normalized <= 1
      ? 1
      : normalized <= 2
        ? 2
        : normalized <= 5
          ? 5
          : 10;

  return rounded * magnitude;
}

export function formatNumberTick(value: number) {
  return value >= 1000 ? `${Math.round(value / 1000)}k` : String(value);
}

export function formatPercentTick(value: number) {
  return `${value}%`;
}

export function formatCurrencyTick(value: number) {
  if (value === 0) return "$0";
  if (value < 1) return `$${value.toFixed(2)}`;
  return `$${Math.round(value)}`;
}

export function formatMillisecondsTick(value: number) {
  return `${Math.round(value)}ms`;
}

function metricNumber(value: unknown) {
  const number = Number(value ?? 0);
  return Number.isFinite(number) ? number : 0;
}
