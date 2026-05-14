import { Activity, Clock3, Database, TriangleAlert } from "lucide-react";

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
  formatUsd,
} from "@/lib/format";

export const dynamic = "force-dynamic";

type RequestsPageProps = {
  searchParams: DashboardSearchParams;
};

export default async function RequestsPage({ searchParams }: RequestsPageProps) {
  const { range, data, error } = await loadObservability(searchParams);
  const recentRequests = data.requests.slice(0, 25);

  return (
    <DashboardPage
      title="Requests"
      description="Recent gateway traffic with cache state, provider, tokens, cost, and latency."
      badge="Requests"
      range={range}
      error={error}
    >
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Requests"
          value={formatInteger(data.summary.request_count)}
          detail={`${formatInteger(data.summary.total)} tokens in range`}
          icon={Activity}
        />
        <KpiCard
          title="Cache Hit Rate"
          value={formatPercent(data.summary.cache_hit_rate)}
          detail={`${formatInteger(data.summary.cache_hit_count)} hits`}
          icon={Database}
        />
        <KpiCard
          title="Avg Latency"
          value={formatMilliseconds(data.summary.avg_latency_ms)}
          detail={`p95 ${formatMilliseconds(data.summary.p95_latency_ms)}`}
          icon={Clock3}
        />
        <KpiCard
          title="Errors"
          value={formatInteger(data.summary.error_count)}
          detail={`${formatPercent(data.summary.error_rate)} error rate`}
          icon={TriangleAlert}
        />
      </section>

      <Panel
        title="Recent Requests"
        description="Newest request-level observations retained by Redis."
      >
        <DataTable
          columns={[
            "Time",
            "Status",
            "Cache",
            "Provider",
            "Model",
            "Tokens",
            "Cost",
            "Latency",
          ]}
          empty={recentRequests.length === 0}
          rows={recentRequests.map((request) => (
            <tr key={request.id}>
              <TableCell>{formatDateTime(request.timestamp)}</TableCell>
              <TableCell>
                <StatusPill tone={request.status === "success" ? "success" : "danger"}>
                  {request.status}
                </StatusPill>
              </TableCell>
              <TableCell>
                <StatusPill
                  tone={
                    request.cache_status === "hit"
                      ? "success"
                      : request.cache_status === "error"
                        ? "danger"
                        : "neutral"
                  }
                >
                  {request.cache_status}
                </StatusPill>
              </TableCell>
              <TableCell>{request.provider}</TableCell>
              <TableCell>
                <span className="block max-w-56 truncate">{request.model}</span>
              </TableCell>
              <TableCell numeric>{formatInteger(request.total)}</TableCell>
              <TableCell numeric>{formatUsd(request.cost)}</TableCell>
              <TableCell numeric>{formatMilliseconds(request.latency_ms)}</TableCell>
            </tr>
          ))}
        />
      </Panel>
    </DashboardPage>
  );
}
