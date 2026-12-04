"use client";
import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useTerminal } from "@/context/TerminalContext";

export default function RecommendationsPage() {
  const { data, dark } = useTerminal();
  const [horizon, setHorizon] = useState("medium_term");
  const card = dark ? "bg-[#0B0F17] border-slate-800" : "bg-white border-slate-200";
  const presets = data.horizon_weights || {};
  const w = presets[horizon] || data.default_weights;

  const ranked = useMemo(() => {
    return (data.recommendations || [])
      .map((r: any) => {
        const f = r.factor_scores;
        const score =
          f.fundamental * w.fundamental +
          f.technical * w.technical +
          f.valuation * w.valuation +
          f.momentum * w.momentum +
          f.growth * w.growth +
          f.sentiment * w.sentiment +
          f.market_sector * w.market_sector;
        const rounded = Math.round(score * 10) / 10;
        const cls = rounded >= 76 ? "Strong positive setup" : rounded >= 65 ? "Positive setup" : rounded >= 52 ? "Neutral" : "Caution";
        return { ...r, dynamic_score: rounded, dynamic_class: cls };
      })
      .sort((a: any, b: any) => b.dynamic_score - a.dynamic_score);
  }, [data, w]);

  return (
    <div className="space-y-5">
      <div className={`rounded-xl border p-5 ${card}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold">Explainable Multi-Factor Stock Research Rankings</h2>
            <p className="text-xs text-slate-400 mt-0.5">Horizon-specific scoring across all 30 NSE equities. Research ranking aid only — not personalized investment advice.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[["short_term", "Short-Term"], ["medium_term", "Medium-Term"], ["long_term", "Long-Term"], ["value", "Value"], ["growth", "Growth"]].map(([key, label]) => (
              <button key={key} onClick={() => setHorizon(key)} className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${horizon === key ? "bg-blue-600 text-white" : "bg-slate-800 text-slate-300"}`}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 sm:grid-cols-7 gap-2 text-center text-xs">
          {Object.entries(w).map(([k, val]: any) => (
            <div key={k} className="rounded-lg bg-slate-900/80 border border-slate-800 p-2">
              <div className="uppercase text-[10px] text-slate-400">{k.replace("_", " ")}</div>
              <div className="font-mono font-bold text-blue-400 mt-0.5">{Math.round(val * 100)}%</div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {ranked.map((r: any, idx: number) => (
          <Link key={r.symbol} href={`/stocks/${r.symbol}`} className={`rounded-xl border p-5 block hover:border-blue-500/60 ${card}`}>
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300">#{idx + 1}</span>
                  <h3 className="text-base font-bold">{r.symbol}</h3>
                  <span className="text-xs text-slate-400">{r.sector}</span>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">{r.name}</p>
              </div>
              <div className="text-right">
                <div className="text-xl font-bold font-mono text-violet-400">{r.dynamic_score}/100</div>
                <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-semibold">{r.dynamic_class}</span>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-xs font-mono bg-slate-900/60 p-2.5 rounded-lg">
              <div>Entry: ₹{r.trade_levels.entry_zone[0]}–{r.trade_levels.entry_zone[1]}</div>
              <div className="text-emerald-400">Target 1: ₹{r.trade_levels.target_1}</div>
              <div className="text-rose-400">Stop Ref: ₹{r.trade_levels.stop_loss_reference}</div>
            </div>
            <p className="mt-2.5 text-xs text-slate-300">{r.bullish_scenario}</p>
            {r.conflicting_signals?.length > 0 && (
              <div className="mt-2 text-[11px] text-amber-300 bg-amber-500/10 px-2.5 py-1 rounded">Signal Divergence: {r.conflicting_signals[0]}</div>
            )}
          </Link>
        ))}
      </div>
    </div>
  );
}
