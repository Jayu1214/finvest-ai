"use client";
import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sidebar, NAV_ROUTES } from "./Sidebar";
import { useTerminal } from "@/context/TerminalContext";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { dark, setDark, data, apiStatus, lastFetchedAt, refreshLiveData } = useTerminal();
  const pathname = usePathname();
  const current =
    NAV_ROUTES.find((r) => r.href === pathname) ||
    (pathname?.startsWith("/stocks/") ? { label: "Company Research Workspace" } : { label: "FINVEST AI Terminal" });

  return (
    <div className="flex min-h-screen">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0">
        <header
          className={`sticky top-0 z-30 border-b px-4 py-3 flex flex-wrap items-center justify-between gap-3 ${
            dark ? "bg-[#06090F]/95 border-slate-800/90 backdrop-blur" : "bg-white/95 border-slate-200"
          }`}
        >
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden px-2.5 py-1.5 rounded bg-slate-800 text-xs">
              ☰
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-bold">{current.label}</h1>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-semibold ${
                    apiStatus === "live"
                      ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                      : apiStatus === "connecting"
                      ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                      : "bg-slate-800 text-slate-400"
                  }`}
                >
                  {apiStatus === "live"
                    ? `● LIVE RUNTIME API (${lastFetchedAt})`
                    : apiStatus === "connecting"
                    ? "● FETCHING LIVE API..."
                    : "● CACHED SNAPSHOT"}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Source: {data.meta?.source_attribution} • Timestamp: {data.meta?.as_of_timestamp}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <button
              onClick={() => refreshLiveData()}
              className="px-3 py-1.5 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 font-semibold hover:bg-emerald-600/30"
            >
              ↻ Refresh Live Data
            </button>
            <Link
              href="/assistant"
              className="px-3 py-1.5 rounded-lg bg-violet-600/20 border border-violet-500/40 text-violet-300 font-semibold hover:bg-violet-600/30"
            >
              AI Assistant
            </Link>
            <button
              onClick={() => setDark(!dark)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800"
            >
              {dark ? "☀ Light" : "🌙 Dark"}
            </button>
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-5">{children}</main>
      </div>
    </div>
  );
}
