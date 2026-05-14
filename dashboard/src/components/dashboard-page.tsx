import Link from "next/link";
import { CalendarDays } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { DateRange } from "@/lib/dates";
import { dateRangeLabel } from "@/lib/dates";
import { cn } from "@/lib/utils";

const rangeOptions = [7, 14, 30];

type DashboardPageProps = {
  title: string;
  description: string;
  badge: string;
  range: DateRange;
  error?: string;
  children: React.ReactNode;
};

export function DashboardPage({
  title,
  description,
  badge,
  range,
  error,
  children,
}: DashboardPageProps) {
  return (
    <main className="mx-auto grid w-full max-w-7xl gap-5 px-4 py-5 sm:px-6 lg:px-8">
      <section className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="border-zinc-600 text-zinc-200">
              {badge}
            </Badge>
            <span className="text-xs text-zinc-500">
              {dateRangeLabel(range)}
            </span>
          </div>
          <h1 className="mt-3 text-3xl font-semibold tracking-normal text-zinc-50 sm:text-4xl">
            {title}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-400">
            {description}
          </p>
        </div>

        <form
          action={`/${badge.toLowerCase()}`}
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
            href={`/${badge.toLowerCase()}?days=${days}`}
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

      {error ? (
        <div className="rounded-xl border border-amber-300/25 bg-amber-300/10 px-4 py-3 text-sm text-amber-100">
          Metrics API unavailable: {error}
        </div>
      ) : null}

      {children}
    </main>
  );
}
