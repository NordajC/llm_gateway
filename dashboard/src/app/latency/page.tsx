import { Activity, Clock3, Gauge, TimerReset } from "lucide-react";

import { TrendChart, formatMillisecondsTick } from "@/components/dashboard-charts";
import { DashboardPage } from "@/components/dashboard-page";
import {
  DataTable,
  KpiCard,
  Panel,
  StatusPill,
  TableCell,
} from "@/components/dashboard-panels";
import { loadObservability, type DashboardSearchParams } from "@/lib/dashboard-data";
import {
  formatDateTime,
  formatInteger,
  formatMilliseconds,
  formatPercent,
} from "@/lib/format";

export const dynamic = "force-dynamic";

type LatencyPageProps = {
  searchParams: DashboardSearchParams;
};

export default async function LatencyPage({ searchParams }: LatencyPageProps) {
  const { range, data, error } = await loadObservability(searchParams);
  const slowestRequests = [...data.requests]
    .sort((a, b) => b.latency_ms - a.latency_ms)
    .slice(0, 20);

  return (
    <DashboardPage
      title="Latency"
      description="Request timing, p95 latency, and slowest recent gateway calls."
      badge="Latency"
      range={range}
      error={error}
    >
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Avg Latency"
          value={formatMilliseconds(data.summary.avg_latency_ms)}
          detail={`${formatInteger(data.summary.request_count)} requests measured`}
          icon={Clock3}
        />
        <KpiCard
          title="p95 Latency"
          value={formatMilliseconds(data.summary.p95_latency_ms)}
          detail="95th percentile in selected range"
          icon={Gauge}
        />
        <KpiCard
          title="Slowest Request"
          value={formatMilliseconds(slowestRequests[0]?.latency_ms ?? 0)}
          detail={slowestRequests[0]?.provider ?? "No request logs"}
          icon={TimerReset}
        />
        <KpiCard
          title="Cache Hit Rate"
          value={formatPercent(data.summary.cache_hit_rate)}
          detail="Cache hits usually avoid provider latency"
          icon={Activity}
        />
      </section>

      <TrendChart
        title="Latency Trend"
        description="Average and p95 request latency by day"
        data={data.series}
        valueFormatter={formatMillisecondsTick}
        series={[
          { key: "avg_latency_ms", label: "Average", color: "#38bdf8" },
          { key: "p95_latency_ms", label: "p95", color: "#f59e0b" },
        ]}
      />

      <Panel title="Slowest Requests" description="Sorted by recorded latency.">
        <DataTable
          columns={["Time", "Status", "Provider", "Model", "Cache", "Latency"]}
          empty={slowestRequests.length === 0}
          rows={slowestRequests.map((request) => (
            <tr key={request.id}>
              <TableCell>{formatDateTime(request.timestamp)}</TableCell>
              <TableCell>
                <StatusPill tone={request.status === "success" ? "success" : "danger"}>
                  {request.status}
                </StatusPill>
              </TableCell>
              <TableCell>{request.provider}</TableCell>
              <TableCell>
                <span className="block max-w-72 truncate">{request.model}</span>
              </TableCell>
              <TableCell>{request.cache_status}</TableCell>
              <TableCell numeric>{formatMilliseconds(request.latency_ms)}</TableCell>
            </tr>
          ))}
        />
      </Panel>
    </DashboardPage>
  );
}
