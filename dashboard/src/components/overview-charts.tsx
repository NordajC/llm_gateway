"use client";

import {
  Area,
  AreaChart,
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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { DailyMetrics } from "@/lib/gateway-api";

const requestConfig = {
  request_count: { label: "Requests", color: "#2dd4bf" },
} satisfies ChartConfig;

const hitRateConfig = {
  hit_rate: { label: "Hit rate", color: "#f59e0b" },
} satisfies ChartConfig;

const costConfig = {
  cost: { label: "Cost", color: "#38bdf8" },
  cost_saved: { label: "Saved", color: "#34d399" },
} satisfies ChartConfig;

const tokenConfig = {
  input: { label: "Input", color: "#a78bfa" },
  output: { label: "Output", color: "#fb7185" },
} satisfies ChartConfig;

export function OverviewCharts({ data }: { data: DailyMetrics[] }) {
  const selected = data[data.length - 1] ?? null;
  const hitCount = selected?.cache_hit_count ?? 0;
  const missCount = Math.max((selected?.request_count ?? 0) - hitCount, 0);
  const selectedRequests = selected?.request_count ?? 0;
  const hitPercent = selectedRequests ? (hitCount / selectedRequests) * 100 : 0;
  const missPercent = selectedRequests ? (missCount / selectedRequests) * 100 : 0;
  const chartData = data.map((metric) => {
    const requestCount = metricNumber(metric, "request_count");
    const cacheHitCount = metricNumber(metric, "cache_hit_count");
    const input = metricNumber(metric, "input", "input_token");
    const output = metricNumber(metric, "output", "output_token");

    return {
      ...metric,
      request_count: requestCount,
      cache_hit_count: cacheHitCount,
      input,
      output,
      total: metricNumber(metric, "total", "total_token") || input + output,
      cost: metricNumber(metric, "cost"),
      cost_saved: metricNumber(metric, "cost_saved"),
      shortDate: metric.date.slice(5),
      hit_rate: requestCount
        ? Number(((cacheHitCount / requestCount) * 100).toFixed(1))
        : 0,
    };
  });
  const xTicks = getXAxisTicks(chartData.map((metric) => metric.shortDate), 6);
  const requestTicks = getYAxisTicks(
    Math.max(...chartData.map((metric) => metric.request_count), 0)
  );
  const hitRateTicks = getYAxisTicks(
    Math.max(...chartData.map((metric) => metric.hit_rate), 0),
    4
  );
  const costTicks = getYAxisTicks(
    Math.max(...chartData.map((metric) => metric.cost + metric.cost_saved), 0),
    4
  );
  const tokenTicks = getYAxisTicks(
    Math.max(...chartData.map((metric) => metric.input + metric.output), 0)
  );

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card className="border-white/10 bg-[#15181d]/95 shadow-[0_18px_46px_rgba(0,0,0,0.22)]">
        <CardHeader>
          <CardTitle>Request Volume</CardTitle>
          <CardDescription>Daily gateway traffic</CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer
            config={requestConfig}
            className="h-[230px] w-full aspect-auto"
          >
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
                allowDecimals={false}
                ticks={requestTicks}
                domain={[0, requestTicks[requestTicks.length - 1]]}
                width={42}
                tickLine={false}
                axisLine={false}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Line
                dataKey="request_count"
                type="monotone"
                stroke="var(--color-request_count)"
                strokeWidth={2}
                dot={false}
              />
            </LineChart>
          </ChartContainer>
        </CardContent>
      </Card>

      <Card className="border-white/10 bg-[#15181d]/95 shadow-[0_18px_46px_rgba(0,0,0,0.22)]">
        <CardHeader>
          <CardTitle>Cache Hit Rate</CardTitle>
          <CardDescription>Semantic cache effectiveness</CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer
            config={hitRateConfig}
            className="h-[230px] w-full aspect-auto"
          >
            <AreaChart data={chartData} margin={{ left: 0, right: 12, bottom: 8 }}>
              <CartesianGrid vertical={false} />
              <XAxis
                dataKey="shortDate"
                ticks={xTicks}
                minTickGap={18}
                tickLine={false}
                axisLine={false}
              />
              <YAxis
                ticks={hitRateTicks}
                domain={[0, hitRateTicks[hitRateTicks.length - 1]]}
                tickFormatter={(value) => `${value}%`}
                width={46}
                tickLine={false}
                axisLine={false}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <Area
                dataKey="hit_rate"
                type="monotone"
                stroke="var(--color-hit_rate)"
                fill="var(--color-hit_rate)"
                fillOpacity={0.2}
                strokeWidth={2}
              />
            </AreaChart>
          </ChartContainer>
        </CardContent>
      </Card>

      <Card className="border-white/10 bg-[#15181d]/95 shadow-[0_18px_46px_rgba(0,0,0,0.22)]">
        <CardHeader>
          <CardTitle>Cost And Savings</CardTitle>
          <CardDescription>Provider spend vs cache value</CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer
            config={costConfig}
            className="h-[250px] w-full aspect-auto"
          >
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
                ticks={costTicks}
                domain={[0, costTicks[costTicks.length - 1]]}
                tickFormatter={formatCurrencyTick}
                width={52}
                tickLine={false}
                axisLine={false}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar dataKey="cost" fill="var(--color-cost)" radius={[3, 3, 0, 0]} />
              <Bar
                dataKey="cost_saved"
                fill="var(--color-cost_saved)"
                radius={[3, 3, 0, 0]}
              />
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>

      <Card className="border-white/10 bg-[#15181d]/95 shadow-[0_18px_46px_rgba(0,0,0,0.22)]">
        <CardHeader>
          <CardTitle>Token Usage</CardTitle>
          <CardDescription>Input and output tokens</CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer
            config={tokenConfig}
            className="h-[250px] w-full aspect-auto"
          >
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
                ticks={tokenTicks}
                domain={[0, tokenTicks[tokenTicks.length - 1]]}
                tickFormatter={formatNumberTick}
                width={46}
                tickLine={false}
                axisLine={false}
              />
              <ChartTooltip content={<ChartTooltipContent />} />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar dataKey="input" fill="var(--color-input)" radius={[3, 3, 0, 0]} />
              <Bar
                dataKey="output"
                fill="var(--color-output)"
                radius={[3, 3, 0, 0]}
              />
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>

      <Card className="border-white/10 bg-[#15181d]/95 shadow-[0_18px_46px_rgba(0,0,0,0.22)] xl:col-span-2">
        <CardHeader>
          <CardTitle>Selected Day Hit Mix</CardTitle>
          <CardDescription>{selected?.date ?? "No date selected"}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 lg:grid-cols-[1fr_280px] lg:items-center">
          <div className="space-y-4">
            <div className="h-3 overflow-hidden rounded-full bg-white/[0.08]">
              {selectedRequests > 0 ? (
                <div className="flex h-full w-full">
                  <div
                    className="bg-emerald-300"
                    style={{ width: `${hitPercent}%` }}
                  />
                  <div
                    className="bg-rose-300"
                    style={{ width: `${missPercent}%` }}
                  />
                </div>
              ) : (
                <div className="h-full w-full bg-white/[0.12]" />
              )}
            </div>
            <div className="text-sm text-zinc-400">
              {selectedRequests > 0
                ? `${hitPercent.toFixed(1)}% of selected-day traffic was served from cache.`
                : "No requests recorded for the selected day yet."}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 sm:gap-x-6 lg:grid-cols-1 lg:gap-x-0">
            <HitMixRow
              label="Hits"
              value={hitCount}
              percent={hitPercent}
              color="bg-emerald-300"
            />
            <HitMixRow
              label="Misses"
              value={missCount}
              percent={missPercent}
              color="bg-rose-300"
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function HitMixRow({
  label,
  value,
  percent,
  color,
}: {
  label: string;
  value: number;
  percent: number;
  color: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-white/10 py-2.5 first:border-t-0">
      <div className="flex min-w-0 items-center gap-2">
        <span className={`size-2.5 shrink-0 rounded-full ${color}`} />
        <span className="text-sm text-zinc-300">{label}</span>
      </div>
      <div className="flex shrink-0 items-baseline gap-2">
        <span className="text-lg font-semibold tabular-nums text-zinc-50">
          {value.toLocaleString()}
        </span>
        <span className="text-xs tabular-nums text-zinc-500">
          {percent.toFixed(1)}%
        </span>
      </div>
    </div>
  );
}

function getXAxisTicks(labels: string[], maxTicks: number) {
  if (labels.length <= maxTicks) return labels;

  const lastIndex = labels.length - 1;
  const step = Math.ceil(lastIndex / (maxTicks - 1));
  const ticks = labels.filter((_, index) => index % step === 0);

  if (ticks[ticks.length - 1] !== labels[lastIndex]) {
    ticks.push(labels[lastIndex]);
  }

  return ticks;
}

function metricNumber(
  metric: DailyMetrics,
  key: keyof DailyMetrics,
  fallbackKey?: string
) {
  const source = metric as DailyMetrics & Record<string, unknown>;
  return toFiniteNumber(
    source[key] ?? (fallbackKey ? source[fallbackKey] : undefined)
  );
}

function toFiniteNumber(value: unknown) {
  const number = Number(value ?? 0);
  return Number.isFinite(number) ? number : 0;
}

function getYAxisTicks(maxValue: number, steps = 4) {
  const top = getRoundedTop(maxValue);
  return Array.from({ length: steps + 1 }, (_, index) =>
    Number(((top / steps) * index).toFixed(2))
  );
}

function getRoundedTop(maxValue: number) {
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

function formatNumberTick(value: number) {
  return value >= 1000 ? `${Math.round(value / 1000)}k` : String(value);
}

function formatCurrencyTick(value: number) {
  if (value === 0) return "$0";
  if (value < 1) return `$${value.toFixed(2)}`;
  return `$${Math.round(value)}`;
}
