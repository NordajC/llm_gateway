import { resolveDateRange } from "@/lib/dates";
import { fetchObservabilityRange } from "@/lib/gateway-api";

export type DashboardSearchParams = Promise<{
  start?: string | string[];
  end?: string | string[];
  days?: string | string[];
}>;

export async function loadObservability(searchParams: DashboardSearchParams) {
  const range = resolveDateRange(await searchParams);
  const result = await fetchObservabilityRange(range.start, range.end);

  return {
    range,
    data: result.data,
    error: result.error,
  };
}
