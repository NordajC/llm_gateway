import { Banknote, CircleDollarSign, Gauge, ReceiptText } from "lucide-react";

import { TrendChart, formatCurrencyTick } from "@/components/dashboard-charts";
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
  formatPercent,
  formatUsd,
} from "@/lib/format";

export const dynamic = "force-dynamic";

type CostsPageProps = {
  searchParams: DashboardSearchParams;
};

export default async function CostsPage({ searchParams }: CostsPageProps) {
  const { range, data, error } = await loadObservability(searchParams);
  const avgCost = data.summary.request_count
    ? data.summary.cost / data.summary.request_count
    : 0;

  return (
    <DashboardPage
      title="Costs"
      description="Provider spend, cache savings, ROI, and model-level cost breakdowns."
      badge="Costs"
      range={range}
      error={error}
    >
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Total Cost"
          value={formatUsd(data.summary.cost)}
          detail="Provider-served request spend"
          icon={CircleDollarSign}
        />
        <KpiCard
          title="Cost Saved"
          value={formatUsd(data.summary.cost_saved)}
          detail="Estimated cache value"
          icon={Banknote}
        />
        <KpiCard
          title="Avg Cost/Request"
          value={formatUsd(avgCost)}
          detail={`${formatInteger(data.summary.request_count)} requests in range`}
          icon={ReceiptText}
        />
        <KpiCard
          title="Cache ROI"
          value={formatPercent(data.summary.cache_roi)}
          detail="Saved over served plus saved cost"
          icon={Gauge}
        />
      </section>

      <TrendChart
        title="Cost And Savings"
        description="Daily provider spend versus estimated cache value"
        data={data.series}
        type="bar"
        valueFormatter={formatCurrencyTick}
        series={[
          { key: "cost", label: "Cost", color: "#38bdf8" },
          { key: "cost_saved", label: "Saved", color: "#34d399" },
        ]}
      />

      <Panel title="Model Cost Breakdown" description="Spend grouped by model.">
        <DataTable
          columns={["Model", "Requests", "Tokens", "Cost", "Saved", "Avg Cost"]}
          empty={data.models.length === 0}
          rows={data.models.map((model) => {
            const modelAvgCost = model.request_count
              ? model.cost / model.request_count
              : 0;

            return (
              <tr key={model.name}>
                <TableCell>
                  <span className="block max-w-96 truncate">{model.name}</span>
                </TableCell>
                <TableCell numeric>{formatInteger(model.request_count)}</TableCell>
                <TableCell numeric>{formatInteger(model.total)}</TableCell>
                <TableCell numeric>{formatUsd(model.cost)}</TableCell>
                <TableCell numeric>{formatUsd(model.cost_saved)}</TableCell>
                <TableCell numeric>{formatUsd(modelAvgCost)}</TableCell>
              </tr>
            );
          })}
        />
      </Panel>
    </DashboardPage>
  );
}
