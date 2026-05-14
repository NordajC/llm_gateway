import { AlertTriangle, BadgeAlert, Radio, RotateCcw } from "lucide-react";

import { TrendChart, formatNumberTick } from "@/components/dashboard-charts";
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

type ErrorsPageProps = {
  searchParams: DashboardSearchParams;
};

export default async function ErrorsPage({ searchParams }: ErrorsPageProps) {
  const { range, data, error } = await loadObservability(searchParams);
  const recentErrors = data.requests
    .filter((request) => request.status === "error")
    .slice(0, 25);

  return (
    <DashboardPage
      title="Errors"
      description="Failure volume, provider fallback pressure, and recent gateway errors."
      badge="Errors"
      range={range}
      error={error}
    >
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Errors"
          value={formatInteger(data.summary.error_count)}
          detail={`${formatPercent(data.summary.error_rate)} of requests`}
          icon={AlertTriangle}
        />
        <KpiCard
          title="Fallbacks"
          value={formatInteger(data.summary.fallback_count)}
          detail="Provider attempts skipped after failure"
          icon={RotateCcw}
        />
        <KpiCard
          title="Providers Involved"
          value={formatInteger(
            new Set(data.errors.flatMap((item) => item.providers)).size
          )}
          detail="Providers present in error groups"
          icon={Radio}
        />
        <KpiCard
          title="p95 Failed Latency"
          value={formatMilliseconds(
            percentile(recentErrors.map((request) => request.latency_ms), 95)
          )}
          detail="Recent failed request latency"
          icon={BadgeAlert}
        />
      </section>

      <TrendChart
        title="Error Volume"
        description="Daily request failures"
        data={data.series}
        type="bar"
        valueFormatter={formatNumberTick}
        series={[{ key: "error_count", label: "Errors", color: "#fb7185" }]}
      />

      <section className="grid gap-4 xl:grid-cols-2">
        <Panel title="Error Groups" description="Grouped by error message.">
          <DataTable
            columns={["Message", "Count", "Last Seen", "Providers"]}
            empty={data.errors.length === 0}
            rows={data.errors.map((item) => (
              <tr key={item.message}>
                <TableCell>
                  <span className="block max-w-96 truncate">{item.message}</span>
                </TableCell>
                <TableCell numeric>{formatInteger(item.count)}</TableCell>
                <TableCell>{formatDateTime(item.last_seen)}</TableCell>
                <TableCell>{item.providers.join(", ") || "none"}</TableCell>
              </tr>
            ))}
          />
        </Panel>

        <Panel title="Recent Failures" description="Newest failed request logs.">
          <DataTable
            columns={["Time", "Provider", "Model", "Latency", "Error"]}
            empty={recentErrors.length === 0}
            rows={recentErrors.map((request) => (
              <tr key={request.id}>
                <TableCell>{formatDateTime(request.timestamp)}</TableCell>
                <TableCell>
                  <StatusPill tone="danger">{request.provider}</StatusPill>
                </TableCell>
                <TableCell>
                  <span className="block max-w-48 truncate">{request.model}</span>
                </TableCell>
                <TableCell numeric>{formatMilliseconds(request.latency_ms)}</TableCell>
                <TableCell>
                  <span className="block max-w-80 truncate">
                    {request.error || "Unknown error"}
                  </span>
                </TableCell>
              </tr>
            ))}
          />
        </Panel>
      </section>
    </DashboardPage>
  );
}

function percentile(values: number[], percentileValue: number) {
  if (!values.length) return 0;

  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.ceil((percentileValue / 100) * sorted.length) - 1;

  return sorted[Math.max(index, 0)] ?? 0;
}
