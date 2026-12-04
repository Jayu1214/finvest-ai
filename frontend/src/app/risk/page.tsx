"use client";
import React from "react";
import { useTerminal } from "@/context/TerminalContext";
import { formatINR, formatPct } from "@/lib/api";

export default function RiskAnalysisPage() {
  const { data, dark } = useTerminal();
  const card = dark ? "bg-[#0B0F17] border-slate-800" : "bg-white border-slate-200";
  const p = data.portfolio || {};
  const s = p.summary || {};
  const corr = p.correlation_matrix || {};
  const syms = Object.keys(corr);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 font-mono">
        <div className={`rounded-xl border p-4 ${card}`}>
          <div className="text-xs font-sans text-slate-400">1-Day 95% Value-at-Risk</div>
          <div className="text-xl font-bold text-amber-400 mt-1">{formatINR(s.var_95_1d)}</div>
        </div>
        <div className={`rounded-xl border p-4 ${card}`}>
          <div className="text-xs font-sans text-slate-400">1-Day 99% Tail VaR</div>
          <div className="text-xl font-bold text-rose-400 mt-1">{formatINR(s.var_99_1d)}</div>
        </div>
        <div className={`rounded-xl border p-4 ${card}`}>
          <div className="text-xs font-sans text-slate-400">Portfolio Beta / Volatility</div>
          <div className="text-xl font-bold text-blue-400 mt-1">{s.portfolio_beta} / {s.annualized_volatility_pct}%</div>
        </div>
        <div className={`rounded-xl border p-4 ${card}`}>
          <div className="text-xs font-sans text-slate-400">Max Historical Drawdown</div>
          <div className="text-xl font-bold text-rose-400 mt-1">{s.max_drawdown_pct}%</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className={`rounded-xl border p-5 ${card}`}>
          <h3 className="text-sm font-bold uppercase tracking-wider text-amber-400 mb-3">Concentration & Risk Diagnostics</h3>
          <div className="space-y-2.5 text-xs">
            {(p.diagnostics || []).map((d: any, i: number) => (
              <div key={i} className="p-3 rounded-lg bg-slate-900/70 border border-slate-800">
                <div className="font-bold text-amber-300">{d.title}</div>
                <p className="text-slate-300 mt-1">{d.detail}</p>
              </div>
            ))}
          </div>
        </div>
        <div className={`rounded-xl border p-5 ${card}`}>
          <h3 className="text-sm font-bold uppercase tracking-wider text-rose-400 mb-3">Macro Stress-Test Scenarios</h3>
          <div className="space-y-2.5 text-xs font-mono">
            {(p.stress_scenarios || []).map((st: any) => (
              <div key={st.scenario} className="p-3 rounded-lg bg-slate-900/70 border border-slate-800 flex items-center justify-between">
                <span className="font-sans text-slate-200">{st.scenario}</span>
                <span className={st.estimated_impact_pct >= 0 ? "text-emerald-400" : "text-rose-400"}>
                  {formatPct(st.estimated_impact_pct)} ({formatINR(st.estimated_pnl)})
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {syms.length > 0 && (
        <div className={`rounded-xl border p-5 overflow-x-auto ${card}`}>
          <h3 className="text-sm font-bold uppercase tracking-wider text-violet-400 mb-3">Pairwise Return Correlation Matrix</h3>
          <table className="w-full text-center text-xs font-mono">
            <thead>
              <tr className="text-slate-400">
                <th className="p-2 text-left">Symbol</th>
                {syms.map((sym) => <th key={sym} className="p-2">{sym}</th>)}
              </tr>
            </thead>
            <tbody>
              {syms.map((r) => (
                <tr key={r} className="border-t border-slate-800/70">
                  <td className="p-2 text-left font-bold text-blue-400">{r}</td>
                  {syms.map((c) => {
                    const v = corr[r]?.[c] ?? 0;
                    const bg = v > 0.65 ? "bg-rose-500/20 text-rose-300" : v > 0.35 ? "bg-amber-500/15 text-amber-200" : "bg-emerald-500/10 text-emerald-300";
                    return <td key={c} className={`p-2 ${bg}`}>{v.toFixed(2)}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
