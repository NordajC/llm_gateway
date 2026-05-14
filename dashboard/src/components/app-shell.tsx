"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Boxes,
  Braces,
  Clock3,
  Database,
  DollarSign,
  Gauge,
  LayoutDashboard,
  Radio,
  Server,
} from "lucide-react";
import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

const navigation = [
  { href: "/overview", label: "Overview", icon: LayoutDashboard },
  { href: "/metrics", label: "Metrics", icon: BarChart3 },
  { href: "/costs", label: "Costs", icon: DollarSign },
  { href: "/cache", label: "Cache", icon: Database },
  { href: "/models", label: "Models", icon: Boxes },
  { href: "/providers", label: "Providers", icon: Radio },
  { href: "/latency", label: "Latency", icon: Clock3 },
  { href: "/requests", label: "Requests", icon: Braces },
  { href: "/errors", label: "Errors", icon: AlertTriangle },
];

type GatewayState = "checking" | "online" | "offline";

function GatewayStatus() {
  const [state, setState] = useState<GatewayState>("checking");

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 2500);
    const baseUrl =
      process.env.NEXT_PUBLIC_GATEWAY_API_URL ?? "http://localhost:3000";

    fetch(`${baseUrl.replace(/\/$/, "")}/health`, {
      cache: "no-store",
      signal: controller.signal,
    })
      .then((response) => setState(response.ok ? "online" : "offline"))
      .catch(() => setState("offline"))
      .finally(() => window.clearTimeout(timeout));

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, []);

  return (
    <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs text-zinc-300">
      <span
        className={cn(
          "size-2 rounded-full",
          state === "online" && "bg-emerald-400 shadow-[0_0_14px_rgba(52,211,153,0.55)]",
          state === "offline" && "bg-rose-400 shadow-[0_0_14px_rgba(251,113,133,0.5)]",
          state === "checking" && "animate-pulse bg-amber-300"
        )}
      />
      <span className="font-medium">
        {state === "online"
          ? "Gateway online"
          : state === "offline"
            ? "Gateway offline"
            : "Checking"}
      </span>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-dvh bg-[#0d0f12] text-zinc-100">
      <div className="pointer-events-none fixed inset-0 bg-[linear-gradient(rgba(255,255,255,0.018)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.018)_1px,transparent_1px)] bg-[size:56px_56px]" />

      <div className="relative grid min-h-dvh min-w-0 overflow-x-hidden lg:grid-cols-[248px_1fr]">
        <aside className="min-w-0 border-b border-white/10 bg-[#101216]/95 backdrop-blur-xl lg:sticky lg:top-0 lg:h-dvh lg:border-b-0 lg:border-r">
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between gap-3 px-4 py-4 lg:block lg:px-5 lg:py-6">
              <Link href="/overview" className="flex items-center gap-3">
                <div className="flex size-9 items-center justify-center rounded-lg bg-zinc-100 text-zinc-950">
                  <Gauge className="size-5" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-zinc-100">
                    LLM Gateway
                  </div>
                  <div className="text-xs text-zinc-500">
                    Ops console
                  </div>
                </div>
              </Link>
              <div className="lg:mt-5">
                <GatewayStatus />
              </div>
            </div>

            <nav className="flex max-w-full min-w-0 gap-1 overflow-x-auto px-4 pb-4 lg:flex-col lg:overflow-visible lg:px-3">
              {navigation.map((item) => {
                const Icon = item.icon;
                const active =
                  pathname === item.href ||
                  (item.href !== "/overview" && pathname.startsWith(item.href));

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={cn(
                      "flex h-9 shrink-0 items-center gap-2 rounded-lg px-3 text-sm text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100",
                      active &&
                        "bg-white text-zinc-950 shadow-[0_12px_30px_rgba(0,0,0,0.22)] hover:bg-white hover:text-zinc-950"
                    )}
                  >
                    <Icon className="size-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="mt-auto hidden border-t border-white/10 p-5 lg:block">
              <div className="rounded-lg border border-white/10 bg-white/[0.03] p-3">
                <div className="flex items-center gap-2 text-xs font-medium text-zinc-300">
                  <Server className="size-3.5 text-amber-300" />
                  Redis-backed cache
                </div>
                <div className="mt-2 flex items-center gap-2 text-xs text-zinc-500">
                  <Activity className="size-3" />
                  Semantic metrics
                </div>
              </div>
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-col">
          <header className="sticky top-0 z-20 border-b border-white/10 bg-[#0d0f12]/90 px-4 py-3 backdrop-blur-xl sm:px-6 lg:px-8">
            <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="text-xs font-medium text-zinc-500">
                  Observability
                </div>
                <div className="truncate text-sm text-zinc-300">
                  Traffic, cache value, and token spend
                </div>
              </div>
              <div className="hidden items-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs text-zinc-500 sm:flex">
                <span className="size-1.5 rounded-full bg-cyan-300" />
                Live Redis metrics
              </div>
            </div>
          </header>
          <div className="min-w-0 flex-1">{children}</div>
        </div>
      </div>
    </div>
  );
}
