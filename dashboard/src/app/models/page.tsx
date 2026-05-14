import { Boxes, CircleDollarSign, Hash, Sparkles } from "lucide-react";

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

type ModelsPageProps = {
  searchParams: DashboardSearchParams;
};

export default async function ModelsPage({ searchParams }: ModelsPageProps) {
  const { range, data, error } = await loadObservability(searchParams);
  const topModel = data.models[0];

  return (
    <DashboardPage
      title="Models"
      description="Model usage, token volume, cost, cache hit rate, and latency."
      badge="Models"
      range={range}
      error={error}
    >
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Models"
          value={formatInteger(data.summary.model_count)}
          detail="Models observed in request logs"
          icon={Boxes}
        />
        <KpiCard
          title="Top Model"
          value={topModel?.name ?? "none"}
          detail={`${formatInteger(topModel?.request_count ?? 0)} requests`}
          icon={Sparkles}
        />
        <KpiCard
          title="Total Tokens"
          value={formatInteger(data.summary.total)}
          detail={`${formatInteger(data.summary.input)} input, ${formatInteger(data.summary.output)} output`}
          icon={Hash}
        />
        <KpiCard
          title="Model Cost"
          value={formatUsd(data.summary.cost)}
          detail="Provider cost for selected range"
          icon={CircleDollarSign}
        />
      </section>

      <TrendChart
        title="Token Usage"
        description="Daily input and output token volume"
        data={data.series}
        type="bar"
        valueFormatter={formatNumberTick}
        series={[
          { key: "input", label: "Input", color: "#a78bfa" },
          { key: "output", label: "Output", color: "#fb7185" },
        ]}
      />

      <Panel title="Model Breakdown" description="Grouped request metrics by model.">
        <DataTable
          columns={[
            "Model",
            "Requests",
            "Tokens",
            "Cost",
            "Hit Rate",
            "Avg Latency",
            "Error Rate",
          ]}
          empty={data.models.length === 0}
          rows={data.models.map((model) => (
            <tr key={model.name}>
              <TableCell>
                <span className="block max-w-80 truncate">{model.name}</span>
              </TableCell>
              <TableCell numeric>{formatInteger(model.request_count)}</TableCell>
              <TableCell numeric>{formatInteger(model.total)}</TableCell>
              <TableCell numeric>{formatUsd(model.cost)}</TableCell>
              <TableCell numeric>{formatPercent(model.cache_hit_rate)}</TableCell>
              <TableCell numeric>{formatMilliseconds(model.avg_latency_ms)}</TableCell>
              <TableCell numeric>
                <StatusPill tone={model.error_count > 0 ? "warning" : "neutral"}>
                  {formatPercent(model.error_rate)}
                </StatusPill>
              </TableCell>
            </tr>
          ))}
        />
      </Panel>
    </DashboardPage>
  );
}
