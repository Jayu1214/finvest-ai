"use client";
import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Sidebar, NAV_ROUTES } from "./Sidebar";
import { useTerminal } from "@/context/TerminalContext";
import { apiGet, formatINR, formatPct } from "@/lib/api";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searchFocused, setSearchFocused] = useState(false);
  const { dark, setDark, data, apiStatus, lastFetchedAt, refreshLiveData, setSelectedSymbol } = useTerminal();
  const pathname = usePathname();
  const router = useRouter();

  const current =
    NAV_ROUTES.find((r) => r.href === pathname) ||
    (pathname?.startsWith("/stocks/") ? { label: "Company Research Terminal" } : { label: "FINVEST AI Terminal" });

  const totalUniverse = data.total_nse_universe || data.stocks?.length || 2100;

  const handleSearchInput = async (val: string) => {
    setSearchQuery(val);
    const q = val.trim();
    if (!q) {
      setSearchResults([]);
      return;
    }
    const local = (data.stocks || []).filter(
      (s: any) => s.symbol.toLowerCase().includes(q.toLowerCase()) || s.name.toLowerCase().includes(q.toLowerCase())
    );
    setSearchResults(local.slice(0, 6));
    const remote = await apiGet<any>(`/api/stocks?search=${encodeURIComponent(q)}&limit=8`, 8000);
    if (remote?.stocks) {
      setSearchResults(remote.stocks);
    }
  };

  const goToSymbol = (sym: string) => {
    const clean = sym.toUpperCase().trim();
    if (!clean) return;
    setSelectedSymbol(clean);
    setSearchQuery("");
    setSearchFocused(false);
    router.push(`/stocks/${clean}`);
  };

  return (
    <div className="flex min-h-screen">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex-1 flex flex-col min-w-0">
        <div className="bg-[#080C14] border-b border-slate-800/80 px-4 py-1.5 flex items-center gap-5 overflow-x-auto text-[11px] font-mono whitespace-nowrap">
          {(data.indices || []).slice(0, 6).map((idx: any) => (
            <div key={idx.symbol} className="flex items-center gap-1.5">
              <span className="text-slate-400">{idx.symbol}</span>
              <span className="font-bold text-slate-100">{idx.value.toLocaleString("en-IN")}</span>
              <span className={idx.change_pct >= 0 ? "text-emerald-400" : "text-rose-400"}>{formatPct(idx.change_pct)}</span>
            </div>
          ))}
        </div>

        <header
          className={`sticky top-0 z-30 border-b px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 ${
            dark ? "bg-[#06090F]/95 border-slate-800/90 backdrop-blur-xl" : "bg-white/95 border-slate-200"
          }`}
        >
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden px-2.5 py-1.5 rounded bg-slate-800 text-xs">
              ☰
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm sm:text-base font-bold tracking-tight">{current.label}</h1>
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
                    ? `● LIVE (${totalUniverse.toLocaleString("en-IN")} NSE • ${lastFetchedAt})`
                    : apiStatus === "connecting"
                    ? "● SYNCING LIVE..."
                    : `● READY (${totalUniverse.toLocaleString("en-IN")} NSE)`}
                </span>
              </div>
            </div>
          </div>

          <div className="relative flex-1 max-w-md">
            <input
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              onChange={(e) => handleSearchInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && goToSymbol(searchQuery)}
              placeholder={`Search all ${totalUniverse.toLocaleString("en-IN")}+ NSE stocks (e.g. KAYNES, IREDA, TRENT, HAL)...`}
              className="w-full rounded-lg border border-slate-700/90 bg-slate-900/90 px-3.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
            />
            {searchFocused && searchQuery.trim() && (
              <div className="absolute left-0 right-0 mt-1 rounded-xl border border-slate-700 bg-[#0B0F17] shadow-2xl overflow-hidden z-50 text-xs">
                {searchResults.map((m: any) => (
                  <button
                    key={m.symbol}
                    onMouseDown={() => goToSymbol(m.symbol)}
                    className="w-full px-3.5 py-2 flex items-center justify-between hover:bg-slate-800/80 text-left border-b border-slate-800/60"
                  >
                    <div className="truncate pr-2">
                      <span className="font-bold text-cyan-400 mr-2">{m.symbol}</span>
                      <span className="text-slate-300">{m.name}</span>
                    </div>
                    <span className={`font-mono shrink-0 ${m.day_change_pct >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                      {m.last_price > 0 ? `${formatINR(m.last_price)} (${formatPct(m.day_change_pct)})` : "Open Chart →"}
                    </span>
                  </button>
                ))}
                <button
                  onMouseDown={() => goToSymbol(searchQuery)}
                  className="w-full px-3.5 py-2 text-left text-violet-300 hover:bg-slate-800/80 font-mono"
                >
                  ↗ Analyze &quot;{searchQuery.toUpperCase()}&quot; on NSE
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <button
              onClick={() => refreshLiveData()}
              className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 font-semibold hover:bg-emerald-600/30"
            >
              ↻ Sync
            </button>
            <Link
              href="/assistant"
              className="px-2.5 py-1.5 rounded-lg bg-violet-600/20 border border-violet-500/40 text-violet-300 font-semibold hover:bg-violet-600/30"
            >
              AI Copilot
            </Link>
            <button
              onClick={() => setDark(!dark)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-700 text-slate-300 hover:bg-slate-800"
            >
              {dark ? "☀" : "🌙"}
            </button>
          </div>
        </header>
        <main className="flex-1 p-4 sm:p-5 max-w-[1440px] w-full mx-auto space-y-5">{children}</main>
      </div>
    </div>
  );
}
