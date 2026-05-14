import { Banknote, Database, Gauge, Percent } from "lucide-react";

import { TrendChart, formatNumberTick, formatPercentTick } from "@/components/dashboard-charts";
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
  formatPercent,
  formatUsd,
} from "@/lib/format";

export const dynamic = "force-dynamic";

type CachePageProps = {
  searchParams: DashboardSearchParams;
};

export default async function CachePage({ searchParams }: CachePageProps) {
  const { range, data, error } = await loadObservability(searchParams);
  const cacheEvents = data.requests
    .filter((request) => request.cache_status === "hit" || request.cache_status === "miss")
    .slice(0, 25);
  const hitRateSeries = data.series.map((day) => ({
    ...day,
    hit_rate_percent: Number((day.cache_hit_rate * 100).toFixed(1)),
  }));

  return (
    <DashboardPage
      title="Cache"
      description="Semantic cache effectiveness, hit mix, saved cost, and recent cache outcomes."
      badge="Cache"
      range={range}
      error={error}
    >
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Cache Hit Rate"
          value={formatPercent(data.summary.cache_hit_rate)}
          detail={`${formatInteger(data.summary.cache_hit_count)} hits, ${formatInteger(data.summary.cache_miss_count)} misses`}
          icon={Percent}
        />
        <KpiCard
          title="Cost Saved"
          value={formatUsd(data.summary.cost_saved)}
          detail="Estimated provider cost avoided"
          icon={Banknote}
        />
        <KpiCard
          title="Cache ROI"
          value={formatPercent(data.summary.cache_roi)}
          detail="Saved over served plus saved cost"
          icon={Gauge}
        />
        <KpiCard
          title="Cache Events"
          value={formatInteger(cacheEvents.length)}
          detail="Recent hit/miss records retained"
          icon={Database}
        />
      </section>

      <section className="grid gap-4 xl:grid-cols-2">
        <TrendChart
          title="Hit Rate"
          description="Daily semantic cache effectiveness"
          data={hitRateSeries}
          valueFormatter={formatPercentTick}
          series={[
            { key: "hit_rate_percent", label: "Hit rate", color: "#f59e0b" },
          ]}
        />
        <TrendChart
          title="Hit Mix"
          description="Daily cache hits and misses"
          data={data.series}
          type="bar"
          valueFormatter={formatNumberTick}
          series={[
            { key: "cache_hit_count", label: "Hits", color: "#34d399" },
            { key: "cache_miss_count", label: "Misses", color: "#fb7185" },
          ]}
        />
      </section>

      <Panel title="Recent Cache Outcomes" description="Newest cache hit and miss records.">
        <DataTable
          columns={["Time", "Outcome", "Provider", "Model", "Tokens", "Saved"]}
          empty={cacheEvents.length === 0}
          rows={cacheEvents.map((request) => (
            <tr key={request.id}>
              <TableCell>{formatDateTime(request.timestamp)}</TableCell>
              <TableCell>
                <StatusPill tone={request.cache_status === "hit" ? "success" : "neutral"}>
                  {request.cache_status}
                </StatusPill>
              </TableCell>
              <TableCell>{request.provider}</TableCell>
              <TableCell>
                <span className="block max-w-72 truncate">{request.model}</span>
              </TableCell>
              <TableCell numeric>{formatInteger(request.total)}</TableCell>
              <TableCell numeric>{formatUsd(request.cost_saved)}</TableCell>
            </tr>
          ))}
        />
      </Panel>
    </DashboardPage>
  );
}
