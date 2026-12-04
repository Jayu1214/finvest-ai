"use client";
import React, { useState } from "react";
import Link from "next/link";
import { useTerminal } from "@/context/TerminalContext";
import { formatINR, formatPct } from "@/lib/api";

export default function ScreenerPage() {
  const { data, dark } = useTerminal();
  const [sector, setSector] = useState("ALL");
  const [maxPE, setMaxPE] = useState(80);
  const [minROE, setMinROE] = useState(0);
  const [minScore, setMinScore] = useState(0);
  const [search, setSearch] = useState("");

  const card = dark ? "bg-[#0B0F17] border-slate-800" : "bg-white border-slate-200";
  const stocks = data.stocks || [];
  const bundles = data.stock_bundles || {};
  const sectors = ["ALL", ...Array.from(new Set(stocks.map((s: any) => s.sector))) as string[]];

  const filtered = stocks.filter((s: any) => {
    const b = bundles[s.symbol] || {};
    const score = b.recommendation?.overall_score || 0;
    if (sector !== "ALL" && s.sector !== sector) return false;
    if (s.fundamentals.pe > maxPE) return false;
    if (s.fundamentals.roe < minROE) return false;
    if (score < minScore) return false;
    if (search && !s.symbol.toLowerCase().includes(search.toLowerCase()) && !s.name.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const exportCSV = () => {
    const headers = ["Symbol", "Name", "Sector", "Price", "ChangePct", "PE", "ROE", "Score"];
    const rows = filtered.map((s: any) => [
      s.symbol, `"${s.name}"`, `"${s.sector}"`, s.last_price, s.day_change_pct, s.fundamentals.pe, s.fundamentals.roe, bundles[s.symbol]?.recommendation?.overall_score || "",
    ]);
    const csv = [headers.join(","), ...rows.map((r: any[]) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "finvest_ai_screener_30.csv";
    a.click();
  };

  return (
    <div className="space-y-5">
      <div className={`rounded-xl border p-5 ${card}`}>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="text-lg font-bold">Multi-Factor Indian Stock Screener ({filtered.length} / {stocks.length} Matches)</h2>
          <button onClick={exportCSV} className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold">
            Export CSV ({filtered.length})
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          <div>
            <label className="block text-slate-400 mb-1">Search Symbol / Name</label>
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="e.g. HDFC, TCS, TITAN..." className="w-full rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-2 text-slate-100" />
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Sector</label>
            <select value={sector} onChange={(e) => setSector(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-2 text-slate-100">
              {sectors.map((sec) => <option key={sec} value={sec}>{sec}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Max P/E Ratio: {maxPE}x</label>
            <input type="range" min={10} max={80} value={maxPE} onChange={(e) => setMaxPE(Number(e.target.value))} className="w-full" />
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Min ROE: {minROE}%</label>
            <input type="range" min={0} max={60} value={minROE} onChange={(e) => setMinROE(Number(e.target.value))} className="w-full" />
          </div>
          <div>
            <label className="block text-slate-400 mb-1">Min AI Score: {minScore}</label>
            <input type="range" min={0} max={85} value={minScore} onChange={(e) => setMinScore(Number(e.target.value))} className="w-full" />
          </div>
        </div>
      </div>

      <div className={`rounded-xl border overflow-x-auto ${card}`}>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 text-slate-400 uppercase">
            <tr>
              <th className="p-3.5">Symbol</th>
              <th className="p-3.5">Sector</th>
              <th className="p-3.5 text-right">CMP (₹)</th>
              <th className="p-3.5 text-right">1D %</th>
              <th className="p-3.5 text-right">P/E</th>
              <th className="p-3.5 text-right">ROE %</th>
              <th className="p-3.5 text-right">RSI(14)</th>
              <th className="p-3.5 text-right">AI Score</th>
              <th className="p-3.5">Research Setup</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {filtered.map((s: any) => {
              const b = bundles[s.symbol] || {};
              const rec = b.recommendation || {};
              return (
                <tr key={s.symbol} className="hover:bg-slate-800/40">
                  <td className="p-3.5 font-bold text-blue-400">
                    <Link href={`/stocks/${s.symbol}`} className="hover:underline">{s.symbol}</Link>
                    <span className="block font-normal text-slate-400">{s.name}</span>
                  </td>
                  <td className="p-3.5">{s.sector}</td>
                  <td className="p-3.5 text-right font-mono font-semibold">{formatINR(s.last_price)}</td>
                  <td className={`p-3.5 text-right font-mono ${s.day_change_pct >= 0 ? "text-emerald-400" : "text-rose-400"}`}>{formatPct(s.day_change_pct)}</td>
                  <td className="p-3.5 text-right font-mono">{s.fundamentals.pe}x</td>
                  <td className="p-3.5 text-right font-mono">{s.fundamentals.roe}%</td>
                  <td className="p-3.5 text-right font-mono">{b.technical?.indicators?.rsi_14}</td>
                  <td className="p-3.5 text-right font-mono font-bold text-violet-300">{rec.overall_score}/100</td>
                  <td className="p-3.5"><span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-medium">{rec.classification}</span></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
