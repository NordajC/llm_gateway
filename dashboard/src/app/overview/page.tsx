import Link from "next/link";
import {
  Activity,
  Banknote,
  CalendarDays,
  CircleDollarSign,
  Gauge,
  Hash,
  Percent,
  TrendingDown,
  TrendingUp,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { OverviewCharts } from "@/components/overview-charts";
import { dateRangeLabel, resolveDateRange } from "@/lib/dates";
import { fetchMetricsRange, type DailyMetrics } from "@/lib/gateway-api";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type OverviewPageProps = {
  searchParams: Promise<{
    start?: string | string[];
    end?: string | string[];
    days?: string | string[];
  }>;
};

const rangeOptions = [7, 14, 30];

export default async function OverviewPage({ searchParams }: OverviewPageProps) {
  const range = resolveDateRange(await searchParams);
  const metricsResult = await fetchMetricsRange(range.start, range.end);
  const metrics = metricsResult.data;
  const selectedDay = metrics[metrics.length - 1] ?? zeroMetrics(range.end);
  const previousDay = metrics[metrics.length - 2] ?? zeroMetrics(range.start);
  const totals = summarize(metrics);

  const selectedHitRate = rate(
    selectedDay.cache_hit_count,
    selectedDay.request_count
  );
  const previousHitRate = rate(
    previousDay.cache_hit_count,
    previousDay.request_count
  );
  const selectedRoi = rate(
    selectedDay.cost_saved,
    selectedDay.cost + selectedDay.cost_saved
  );
  const previousRoi = rate(
    previousDay.cost_saved,
    previousDay.cost + previousDay.cost_saved
  );
  const selectedAverageCost = selectedDay.request_count
    ? selectedDay.cost / selectedDay.request_count
    : 0;
  const previousAverageCost = previousDay.request_count
    ? previousDay.cost / previousDay.request_count
    : 0;

  return (
    <main className="mx-auto grid w-full max-w-7xl gap-5 px-4 py-5 sm:px-6 lg:px-8">
      <section className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="border-zinc-600 text-zinc-200">
              Overview
            </Badge>
            <span className="text-xs text-zinc-500">
              {dateRangeLabel(range)}
            </span>
          </div>
          <h1 className="mt-3 text-3xl font-semibold tracking-normal text-zinc-50 sm:text-4xl">
            Gateway Pulse
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-400">
            Request volume, semantic cache value, and token usage from Redis daily metrics.
          </p>
        </div>

        <form
          action="/overview"
          className="grid gap-2 rounded-xl border border-white/10 bg-[#15181d]/95 p-3 shadow-[0_16px_44px_rgba(0,0,0,0.24)] sm:grid-cols-[1fr_1fr_auto]"
        >
          <label className="grid gap-1 text-xs text-zinc-500">
            Start
            <input
              name="start"
              type="date"
              defaultValue={range.start}
              className="h-10 rounded-lg border border-white/10 bg-[#0f1115] px-2 text-sm text-zinc-100 outline-none focus:border-zinc-400"
            />
          </label>
          <label className="grid gap-1 text-xs text-zinc-500">
            End
            <input
              name="end"
              type="date"
              defaultValue={range.end}
              className="h-10 rounded-lg border border-white/10 bg-[#0f1115] px-2 text-sm text-zinc-100 outline-none focus:border-zinc-400"
            />
          </label>
          <button className="mt-auto inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-zinc-100 px-3 text-sm font-medium text-zinc-950 transition hover:bg-white">
            <CalendarDays className="size-4" />
            Apply
          </button>
        </form>
      </section>

      <div className="flex flex-wrap gap-2">
        {rangeOptions.map((days) => (
          <Link
            key={days}
            href={`/overview?days=${days}`}
            className={cn(
              "rounded-lg border border-white/10 bg-[#15181d]/90 px-3 py-1.5 text-sm text-zinc-400 transition hover:border-white/20 hover:text-zinc-100",
              range.days === days &&
                "border-zinc-300/40 bg-zinc-200/10 text-zinc-100"
            )}
          >
            Last {days} days
          </Link>
        ))}
      </div>

      {metricsResult.error ? (
        <div className="rounded-xl border border-amber-300/25 bg-amber-300/10 px-4 py-3 text-sm text-amber-100">
          Metrics API unavailable: {metricsResult.error}
        </div>
      ) : null}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <KpiCard
          title="Requests"
          value={selectedDay.request_count.toLocaleString()}
          detail={`${totals.request_count.toLocaleString()} in range`}
          delta={delta(selectedDay.request_count, previousDay.request_count)}
          icon={Hash}
        />
        <KpiCard
          title="Cache Hit Rate"
          value={formatPercent(selectedHitRate)}
          detail={`${selectedDay.cache_hit_count.toLocaleString()} hits on selected day`}
          delta={delta(selectedHitRate, previousHitRate)}
          icon={Percent}
        />
        <KpiCard
          title="Total Cost"
          value={formatUsd(selectedDay.cost)}
          detail={`${formatUsd(totals.cost)} in range`}
          delta={delta(selectedDay.cost, previousDay.cost, true)}
          icon={CircleDollarSign}
          inverse
        />
        <KpiCard
          title="Cost Saved"
          value={formatUsd(selectedDay.cost_saved)}
          detail={`${formatUsd(totals.cost_saved)} in range`}
          delta={delta(selectedDay.cost_saved, previousDay.cost_saved)}
          icon={Banknote}
        />
        <KpiCard
          title="Cache ROI"
          value={formatPercent(selectedRoi)}
          detail="Saved over served plus saved cost"
          delta={delta(selectedRoi, previousRoi)}
          icon={Gauge}
        />
        <KpiCard
          title="Avg Cost/Request"
          value={formatUsd(selectedAverageCost)}
          detail={`${selectedDay.total.toLocaleString()} tokens selected day`}
          delta={delta(selectedAverageCost, previousAverageCost, true)}
          icon={Activity}
          inverse
        />
      </section>

      <OverviewCharts data={metrics} />
    </main>
  );
}

function KpiCard({
  title,
  value,
  detail,
  delta: change,
  icon: Icon,
  inverse = false,
}: {
  title: string;
  value: string;
  detail: string;
  delta: { label: string; positive: boolean; neutral: boolean };
  icon: React.ComponentType<{ className?: string }>;
  inverse?: boolean;
}) {
  const positive = inverse ? !change.positive : change.positive;

  return (
    <Card className="min-h-36 border-white/10 bg-[#15181d]/95 shadow-[0_18px_46px_rgba(0,0,0,0.22)]">
      <CardHeader className="!flex items-start justify-between gap-3">
        <div className="min-w-0">
          <CardDescription className="text-zinc-400">{title}</CardDescription>
          <CardTitle className="mt-2 text-3xl font-semibold tabular-nums text-zinc-50">
            {value}
          </CardTitle>
        </div>
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.06] text-zinc-300">
          <Icon className="size-4" />
        </div>
      </CardHeader>
      <CardContent className="flex items-end justify-between gap-3 text-sm">
        <span className="min-w-0 text-zinc-400">{detail}</span>
        {!change.neutral ? (
          <span
            className={cn(
              "flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-medium",
              positive
                ? "bg-emerald-400/10 text-emerald-200"
                : "bg-rose-400/10 text-rose-200"
            )}
          >
            {positive ? (
              <TrendingUp className="size-3" />
            ) : (
              <TrendingDown className="size-3" />
            )}
            {change.label} vs previous day
          </span>
        ) : null}
      </CardContent>
    </Card>
  );
}

function summarize(data: DailyMetrics[]) {
  return data.reduce(
    (total, day) => ({
      date: total.date,
      request_count: total.request_count + day.request_count,
      cache_hit_count: total.cache_hit_count + day.cache_hit_count,
      input: total.input + day.input,
      output: total.output + day.output,
      total: total.total + day.total,
      cost: total.cost + day.cost,
      cost_saved: total.cost_saved + day.cost_saved,
    }),
    zeroMetrics("range")
  );
}

function zeroMetrics(date: string): DailyMetrics {
  return {
    date,
    request_count: 0,
    cache_hit_count: 0,
    input: 0,
    output: 0,
    total: 0,
    cost: 0,
    cost_saved: 0,
  };
}

function rate(numerator: number, denominator: number) {
  return denominator ? numerator / denominator : 0;
}

function delta(current: number, previous: number, lowerIsBetter = false) {
  if (current === 0 && previous === 0) {
    return { label: "0%", positive: true, neutral: true };
  }

  if (previous === 0) {
    return {
      label: current > 0 ? "+100%" : "0%",
      positive: !lowerIsBetter,
      neutral: current === 0,
    };
  }

  const value = ((current - previous) / Math.abs(previous)) * 100;
  const positive = lowerIsBetter ? value <= 0 : value >= 0;
  const sign = value > 0 ? "+" : "";

  return {
    label: `${sign}${value.toFixed(1)}%`,
    positive,
    neutral: value === 0,
  };
}

function formatPercent(value: number) {
  return `${(value * 100).toFixed(1)}%`;
}

function formatUsd(value: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: value > 0 && value < 1 ? 4 : 2,
    maximumFractionDigits: value > 0 && value < 1 ? 6 : 2,
  }).format(value);
}
