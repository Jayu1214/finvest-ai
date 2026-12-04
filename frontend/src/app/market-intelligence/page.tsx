"use client";
import React from "react";
import { useTerminal } from "@/context/TerminalContext";
import { formatPct } from "@/lib/api";

export default function MarketIntelligencePage() {
  const { data, dark } = useTerminal();
  const card = dark ? "bg-[#0B0F17] border-slate-800" : "bg-white border-slate-200";
  const stocks = data.stocks || [];
  const sectorMap: Record<string, number[]> = {};
  stocks.forEach((s: any) => {
    if (!sectorMap[s.sector]) sectorMap[s.sector] = [];
    sectorMap[s.sector].push(s.day_change_pct);
  });
  const sectors = Object.entries(sectorMap)
    .map(([sector, arr]) => ({
      sector,
      avg: arr.reduce((a, b) => a + b, 0) / arr.length,
      quadrant: arr.reduce((a, b) => a + b, 0) / arr.length > 0.8 ? "Leading" : arr.reduce((a, b) => a + b, 0) / arr.length > 0 ? "Improving" : "Weakening",
    }))
    .sort((a, b) => b.avg - a.avg);

  return (
    <div className="space-y-5">
      <div className={`rounded-xl border p-5 ${card}`}>
        <h2 className="text-lg font-bold mb-1">Market Breadth, Volatility & Sector Rotation Matrix</h2>
        <p className="text-xs text-slate-400 mb-4">Distinguishes observed exchange figures from quantitative quadrant classification.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {sectors.map((s) => (
            <div key={s.sector} className="p-4 rounded-xl bg-slate-900/70 border border-slate-800">
              <div className="flex justify-between text-xs">
                <span className="font-semibold">{s.sector}</span>
                <span className={`px-2 py-0.5 rounded font-mono ${s.quadrant === "Leading" ? "bg-emerald-500/15 text-emerald-400" : s.quadrant === "Improving" ? "bg-blue-500/15 text-blue-300" : "bg-rose-500/15 text-rose-400"}`}>
                  {s.quadrant}
                </span>
              </div>
              <div className={`text-xl font-bold font-mono mt-2 ${s.avg >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                {formatPct(s.avg)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
