"use client";
import React from "react";
import Link from "next/link";
import { useTerminal } from "@/context/TerminalContext";
import { formatINR, formatPct } from "@/lib/api";

export default function OverviewPage() {
  const { data, dark } = useTerminal();
  const card = dark ? "bg-[#0B0F17] border-slate-800" : "bg-white border-slate-200";
  const sub = dark ? "text-slate-400" : "text-slate-600";
  const stocks = data.stocks || [];
  const sortedChg = [...stocks].sort((a, b) => b.day_change_pct - a.day_change_pct);
  const gainers = sortedChg.slice(0, 6);
  const losers = [...sortedChg].reverse().slice(0, 6);

  const sectorMap: Record<string, number[]> = {};
  stocks.forEach((s: any) => {
    if (!sectorMap[s.sector]) sectorMap[s.sector] = [];
    sectorMap[s.sector].push(s.day_change_pct);
  });
  const sectors = Object.entries(sectorMap)
    .map(([sector, arr]) => ({ sector, avg: arr.reduce((a, b) => a + b, 0) / arr.length }))
    .sort((a, b) => b.avg - a.avg);

  const advances = stocks.filter((s: any) => s.day_change_pct > 0).length;
  const declines = stocks.filter((s: any) => s.day_change_pct < 0).length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {(data.indices || []).map((idx: any) => {
          const pos = idx.change_pct >= 0;
          return (
            <div key={idx.symbol} className={`rounded-xl border p-4 ${card}`}>
              <div className="flex items-center justify-between text-xs font-medium">
                <span className={sub}>{idx.symbol}</span>
                <span className={`px-2 py-0.5 rounded-full font-mono ${pos ? "bg-emerald-500/15 text-emerald-400" : "bg-rose-500/15 text-rose-400"}`}>
                  {formatPct(idx.change_pct)}
                </span>
              </div>
              <div className="mt-2 text-2xl font-bold font-mono tracking-tight">
                {idx.symbol === "INDIA VIX" ? idx.value.toFixed(2) : idx.value.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
              </div>
              <div className={`mt-1 text-xs font-mono ${pos ? "text-emerald-400" : "text-rose-400"}`}>
                {pos ? "+" : ""}{idx.change.toFixed(2)} pts {idx.pe ? `• P/E ${idx.pe}x` : ""}
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className={`rounded-xl border p-5 ${card}`}>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-blue-400">Market Breadth & Regime</h3>
          <div className="mt-4 flex items-center justify-between text-sm">
            <span className="text-emerald-400 font-semibold">Advances: {advances}</span>
            <span className="font-mono text-xs px-2 py-1 rounded bg-blue-500/10 text-blue-300">A/D: {(advances / Math.max(declines, 1)).toFixed(2)}</span>
            <span className="text-rose-400 font-semibold">Declines: {declines}</span>
          </div>
          <div className="mt-2 h-2.5 w-full rounded-full bg-rose-500/30 overflow-hidden">
            <div className="h-full bg-emerald-500" style={{ width: `${(advances / Math.max(stocks.length, 1)) * 100}%` }} />
          </div>
          <p className={`mt-3 text-xs leading-relaxed ${sub}`}>
            Broad NSE large-cap breadth across {stocks.length} monitored constituents. IT (+1.52%) and Private Banks (+1.49%) led following the RBI MPC 50 bps repo rate hike to 6.00% and FY27 GDP growth upgrade to 7.50%.
          </p>
          <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
            <span className={sub}>Portfolio Value</span>
            <Link href="/portfolio" className="font-mono font-semibold text-emerald-400 hover:underline">
              {formatINR(data.portfolio?.summary?.current_value)} ({formatPct(data.portfolio?.summary?.unrealized_pnl_pct)}) →
            </Link>
          </div>
        </div>

        <div className={`rounded-xl border p-5 lg:col-span-2 ${card}`}>
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-violet-400">12-Sector Performance Heatmap</h3>
            <Link href="/market-intelligence" className="text-xs text-blue-400 hover:underline">Sector Rotation →</Link>
          </div>
          <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
            {sectors.map((s) => {
              const pos = s.avg >= 0;
              return (
                <div key={s.sector} className={`rounded-lg p-3 border ${pos ? "bg-emerald-500/10 border-emerald-500/30" : "bg-rose-500/10 border-rose-500/30"}`}>
                  <div className="text-xs font-medium truncate" title={s.sector}>{s.sector}</div>
                  <div className={`mt-1 text-base font-bold font-mono ${pos ? "text-emerald-400" : "text-rose-400"}`}>{formatPct(s.avg)}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className={`rounded-xl border p-5 ${card}`}>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-emerald-400">Top Gainers</h3>
            <Link href="/screener" className="text-xs text-blue-400 hover:underline">Screener →</Link>
          </div>
          <div className="space-y-2">
            {gainers.map((s: any) => (
              <Link key={s.symbol} href={`/stocks/${s.symbol}`} className="flex items-center justify-between p-2 rounded-lg hover:bg-slate-800/50">
                <div>
                  <div className="font-semibold text-sm">{s.symbol}</div>
                  <div className={`text-xs ${sub}`}>{s.sector}</div>
                </div>
                <div className="text-right font-mono">
                  <div className="text-sm font-semibold">{formatINR(s.last_price)}</div>
                  <div className="text-xs text-emerald-400">{formatPct(s.day_change_pct)}</div>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className={`rounded-xl border p-5 ${card}`}>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-rose-400">Top Pullbacks</h3>
            <Link href="/technical" className="text-xs text-blue-400 hover:underline">Technicals →</Link>
          </div>
          <div className="space-y-2">
            {losers.map((s: any) => (
              <Link key={s.symbol} href={`/stocks/${s.symbol}`} className="flex items-center justify-between p-2 rounded-lg hover:bg-slate-800/50">
                <div>
                  <div className="font-semibold text-sm">{s.symbol}</div>
                  <div className={`text-xs ${sub}`}>{s.sector}</div>
                </div>
                <div className="text-right font-mono">
                  <div className="text-sm font-semibold">{formatINR(s.last_price)}</div>
                  <div className={`text-xs ${s.day_change_pct >= 0 ? "text-emerald-400" : "text-rose-400"}`}>{formatPct(s.day_change_pct)}</div>
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className={`rounded-xl border p-5 ${card}`}>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-blue-400">Top AI Research Setups</h3>
            <Link href="/recommendations" className="text-xs text-blue-400 hover:underline">All 30 Ranks →</Link>
          </div>
          <div className="space-y-2">
            {(data.recommendations || []).slice(0, 6).map((r: any) => (
              <Link key={r.symbol} href={`/stocks/${r.symbol}`} className="flex items-center justify-between p-2 rounded-lg hover:bg-slate-800/50">
                <div>
                  <div className="font-semibold text-sm">{r.symbol}</div>
                  <div className="text-xs text-emerald-400">{r.classification}</div>
                </div>
                <span className="px-2.5 py-1 rounded-md bg-blue-500/15 text-blue-300 font-mono text-xs font-bold">{r.overall_score}/100</span>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
