import { CircleDollarSign, Radio, RotateCcw, Server } from "lucide-react";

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
  formatInteger,
  formatMilliseconds,
  formatPercent,
  formatUsd,
} from "@/lib/format";

export const dynamic = "force-dynamic";

type ProvidersPageProps = {
  searchParams: DashboardSearchParams;
};

export default async function ProvidersPage({ searchParams }: ProvidersPageProps) {
  const { range, data, error } = await loadObservability(searchParams);
  const topProvider = data.providers[0];

  return (
    <DashboardPage
      title="Providers"
      description="Provider split, health signals, fallbacks, latency, and spend."
      badge="Providers"
      range={range}
      error={error}
    >
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Providers"
          value={formatInteger(data.summary.provider_count)}
          detail="Providers observed in selected range"
          icon={Server}
        />
        <KpiCard
          title="Top Provider"
          value={topProvider?.name ?? "none"}
          detail={`${formatInteger(topProvider?.request_count ?? 0)} requests`}
          icon={Radio}
        />
        <KpiCard
          title="Fallbacks"
          value={formatInteger(data.summary.fallback_count)}
          detail="Failed provider attempts before success"
          icon={RotateCcw}
        />
        <KpiCard
          title="Provider Cost"
          value={formatUsd(data.summary.cost)}
          detail="Spend from provider-served requests"
          icon={CircleDollarSign}
        />
      </section>

      <TrendChart
        title="Provider Request Volume"
        description="Daily provider-served and cache-served traffic"
        data={data.series}
        type="bar"
        valueFormatter={formatNumberTick}
        series={[
          { key: "cache_miss_count", label: "Provider served", color: "#38bdf8" },
          { key: "cache_hit_count", label: "Cache served", color: "#34d399" },
        ]}
      />

      <Panel title="Provider Breakdown" description="Grouped request metrics by provider.">
        <DataTable
          columns={[
            "Provider",
            "Requests",
            "Error Rate",
            "Hit Rate",
            "Avg Latency",
            "Fallbacks",
            "Cost",
          ]}
          empty={data.providers.length === 0}
          rows={data.providers.map((provider) => (
            <tr key={provider.name}>
              <TableCell>
                <StatusPill tone={provider.error_count > 0 ? "warning" : "neutral"}>
                  {provider.name}
                </StatusPill>
              </TableCell>
              <TableCell numeric>{formatInteger(provider.request_count)}</TableCell>
              <TableCell numeric>{formatPercent(provider.error_rate)}</TableCell>
              <TableCell numeric>{formatPercent(provider.cache_hit_rate)}</TableCell>
              <TableCell numeric>{formatMilliseconds(provider.avg_latency_ms)}</TableCell>
              <TableCell numeric>{formatInteger(provider.fallback_count)}</TableCell>
              <TableCell numeric>{formatUsd(provider.cost)}</TableCell>
            </tr>
          ))}
        />
      </Panel>
    </DashboardPage>
  );
}
