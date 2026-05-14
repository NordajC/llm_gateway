import { Activity, Database, Hash, TriangleAlert } from "lucide-react";

import { TrendChart, formatNumberTick } from "@/components/dashboard-charts";
import { DashboardPage } from "@/components/dashboard-page";
import {
  DataTable,
  KpiCard,
  Panel,
  TableCell,
} from "@/components/dashboard-panels";
import { loadObservability, type DashboardSearchParams } from "@/lib/dashboard-data";
import {
  formatInteger,
  formatMilliseconds,
  formatPercent,
  formatUsd,
} from "@/lib/format";

export const dynamic = "force-dynamic";

type MetricsPageProps = {
  searchParams: DashboardSearchParams;
};

export default async function MetricsPage({ searchParams }: MetricsPageProps) {
  const { range, data, error } = await loadObservability(searchParams);

  return (
    <DashboardPage
      title="Metrics"
      description="Daily gateway totals used across overview, cost, cache, latency, and operations pages."
      badge="Metrics"
      range={range}
      error={error}
    >
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Requests"
          value={formatInteger(data.summary.request_count)}
          detail={`${formatInteger(data.summary.total)} tokens`}
          icon={Activity}
        />
        <KpiCard
          title="Cache Hit Rate"
          value={formatPercent(data.summary.cache_hit_rate)}
          detail={`${formatInteger(data.summary.cache_hit_count)} cache hits`}
          icon={Database}
        />
        <KpiCard
          title="Errors"
          value={formatInteger(data.summary.error_count)}
          detail={`${formatPercent(data.summary.error_rate)} error rate`}
          icon={TriangleAlert}
        />
        <KpiCard
          title="Cost"
          value={formatUsd(data.summary.cost)}
          detail={`${formatUsd(data.summary.cost_saved)} saved`}
          icon={Hash}
        />
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <TrendChart
          title="Request Volume"
          description="Daily gateway traffic"
          data={data.series}
          valueFormatter={formatNumberTick}
          series={[
            { key: "request_count", label: "Requests", color: "#2dd4bf" },
          ]}
        />
        <TrendChart
          title="Token Usage"
          description="Daily input and output tokens"
          data={data.series}
          type="bar"
          valueFormatter={formatNumberTick}
          series={[
            { key: "input", label: "Input", color: "#a78bfa" },
            { key: "output", label: "Output", color: "#fb7185" },
          ]}
        />
      </section>

      <Panel title="Daily Metrics" description="One row per day in the selected range.">
        <DataTable
          columns={[
            "Date",
            "Requests",
            "Hit Rate",
            "Errors",
            "Tokens",
            "Avg Latency",
            "Cost",
            "Saved",
          ]}
          empty={data.series.length === 0}
          rows={data.series.map((day) => (
            <tr key={day.date}>
              <TableCell>{day.date}</TableCell>
              <TableCell numeric>{formatInteger(day.request_count)}</TableCell>
              <TableCell numeric>{formatPercent(day.cache_hit_rate)}</TableCell>
              <TableCell numeric>{formatInteger(day.error_count)}</TableCell>
              <TableCell numeric>{formatInteger(day.total)}</TableCell>
              <TableCell numeric>{formatMilliseconds(day.avg_latency_ms)}</TableCell>
              <TableCell numeric>{formatUsd(day.cost)}</TableCell>
              <TableCell numeric>{formatUsd(day.cost_saved)}</TableCell>
            </tr>
          ))}
        />
      </Panel>
    </DashboardPage>
  );
}
