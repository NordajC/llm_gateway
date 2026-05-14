import type { LucideIcon } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { cn } from "@/lib/utils";

export const cardSurface =
  "border-white/10 bg-[#15181d]/95 shadow-[0_18px_46px_rgba(0,0,0,0.22)]";

type KpiCardProps = {
  title: string;
  value: string;
  detail: string;
  icon: LucideIcon;
};

export function KpiCard({ title, value, detail, icon: Icon }: KpiCardProps) {
  return (
    <Card className={cn("min-h-36", cardSurface)}>
      <CardHeader className="!flex items-start justify-between gap-3">
        <div className="min-w-0">
          <CardDescription className="text-zinc-400">{title}</CardDescription>
          <CardTitle className="mt-2 text-3xl font-semibold tabular-nums text-zinc-50">
            {value}
          </CardTitle>
        </div>
        <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/[0.06] text-zinc-300">
          <Icon className="size-4" />
        </div>
      </CardHeader>
      <CardContent className="text-sm text-zinc-400">{detail}</CardContent>
    </Card>
  );
}

type PanelProps = {
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
};

export function Panel({ title, description, children, className }: PanelProps) {
  return (
    <Card className={cn(cardSurface, className)}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        {description ? <CardDescription>{description}</CardDescription> : null}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex min-h-32 items-center justify-center rounded-lg border border-dashed border-white/10 px-4 py-8 text-center text-sm text-zinc-500">
      {message}
    </div>
  );
}

export function StatusPill({
  tone,
  children,
}: {
  tone: "success" | "warning" | "danger" | "neutral";
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center rounded-md px-2 text-xs font-medium",
        tone === "success" && "bg-emerald-400/10 text-emerald-200",
        tone === "warning" && "bg-amber-300/10 text-amber-100",
        tone === "danger" && "bg-rose-400/10 text-rose-200",
        tone === "neutral" && "bg-white/[0.06] text-zinc-300"
      )}
    >
      {children}
    </span>
  );
}

export function DataTable({
  columns,
  rows,
  empty,
}: {
  columns: string[];
  rows: React.ReactNode;
  empty: boolean;
}) {
  if (empty) {
    return <EmptyState message="No records for the selected range yet." />;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] border-separate border-spacing-0 text-left text-sm">
        <thead>
          <tr className="text-xs text-zinc-500">
            {columns.map((column) => (
              <th
                key={column}
                className="border-b border-white/10 px-3 pb-2 font-medium first:pl-0 last:pr-0"
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="text-zinc-300">{rows}</tbody>
      </table>
    </div>
  );
}

export function TableCell({
  children,
  numeric = false,
  className,
}: {
  children: React.ReactNode;
  numeric?: boolean;
  className?: string;
}) {
  return (
    <td
      className={cn(
        "border-b border-white/[0.06] px-3 py-3 first:pl-0 last:pr-0",
        numeric && "text-right tabular-nums",
        className
      )}
    >
      {children}
    </td>
  );
}
