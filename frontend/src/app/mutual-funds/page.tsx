"use client";
import React, { useState } from "react";
import { useTerminal } from "@/context/TerminalContext";
import { formatINR } from "@/lib/api";

export default function MutualFundsPage() {
  const { data, dark } = useTerminal();
  const [sipMonthly, setSipMonthly] = useState(15000);
  const [sipYears, setSipYears] = useState(10);
  const [sipStepUp, setSipStepUp] = useState(10);
  const card = dark ? "bg-[#0B0F17] border-slate-800" : "bg-white border-slate-200";

  const calcSIP = (annualRate: number) => {
    let invested = 0;
    let corpus = 0;
    let monthly = sipMonthly;
    const r = annualRate / 12 / 100;
    for (let y = 1; y <= sipYears; y++) {
      for (let m = 1; m <= 12; m++) {
        invested += monthly;
        corpus = (corpus + monthly) * (1 + r);
      }
      monthly = monthly * (1 + sipStepUp / 100);
    }
    return { invested: Math.round(invested), corpus: Math.round(corpus), gains: Math.round(corpus - invested) };
  };

  const cons = calcSIP(9.0);
  const mod = calcSIP(12.5);
  const opt = calcSIP(15.5);

  return (
    <div className="space-y-5">
      <div className={`rounded-xl border p-5 ${card}`}>
        <h2 className="text-lg font-bold mb-1">Interactive Step-Up SIP & Goal Scenario Planner</h2>
        <p className="text-xs text-slate-400 mb-4">Models Conservative (9%), Moderate (12.5%), and Optimistic (15.5%) illustrative compounding assumptions.</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs mb-4">
          <div>
            <label className="text-slate-400">Monthly SIP: <b>{formatINR(sipMonthly, 0)}</b></label>
            <input type="range" min={2000} max={100000} step={1000} value={sipMonthly} onChange={(e) => setSipMonthly(Number(e.target.value))} className="w-full mt-1" />
          </div>
          <div>
            <label className="text-slate-400">Horizon: <b>{sipYears} Years</b></label>
            <input type="range" min={3} max={25} value={sipYears} onChange={(e) => setSipYears(Number(e.target.value))} className="w-full mt-1" />
          </div>
          <div>
            <label className="text-slate-400">Annual Step-Up: <b>{sipStepUp}%</b></label>
            <input type="range" min={0} max={20} value={sipStepUp} onChange={(e) => setSipStepUp(Number(e.target.value))} className="w-full mt-1" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono text-xs">
          {[
            ["Conservative (9.0% p.a.)", cons, "text-blue-300"],
            ["Moderate Base (12.5% p.a.)", mod, "text-emerald-400"],
            ["Optimistic (15.5% p.a.)", opt, "text-violet-300"],
          ].map(([title, res, color]: any) => (
            <div key={title} className="p-4 rounded-xl bg-slate-900/80 border border-slate-800">
              <div className="font-sans font-semibold text-slate-300">{title}</div>
              <div className={`text-xl font-bold mt-1 ${color}`}>{formatINR(res.corpus, 0)}</div>
              <div className="text-slate-400 mt-1">Invested: {formatINR(res.invested, 0)} • Est. Gain: {formatINR(res.gains, 0)}</div>
            </div>
          ))}
        </div>
      </div>

      <div className={`rounded-xl border overflow-x-auto ${card}`}>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 text-slate-400 uppercase">
            <tr>
              <th className="p-3.5">Scheme Name (Direct Growth)</th>
              <th className="p-3.5">Category</th>
              <th className="p-3.5 text-right">AUM (₹ Cr)</th>
              <th className="p-3.5 text-right">TER %</th>
              <th className="p-3.5 text-right">3Y CAGR</th>
              <th className="p-3.5 text-right">5Y CAGR</th>
              <th className="p-3.5 text-right">Sharpe</th>
              <th className="p-3.5 text-right">Max DD</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {(data.mutual_funds || []).map((mf: any) => (
              <tr key={mf.scheme_code} className="hover:bg-slate-800/40">
                <td className="p-3.5 font-semibold">{mf.name} <span className="block font-normal text-slate-400">Mgr: {mf.fund_manager}</span></td>
                <td className="p-3.5">{mf.category}</td>
                <td className="p-3.5 text-right font-mono">{mf.aum_cr.toLocaleString("en-IN")}</td>
                <td className="p-3.5 text-right font-mono">{mf.expense_ratio}%</td>
                <td className="p-3.5 text-right font-mono text-emerald-400">{mf.cagr_3y}%</td>
                <td className="p-3.5 text-right font-mono text-emerald-400">{mf.cagr_5y}%</td>
                <td className="p-3.5 text-right font-mono">{mf.sharpe_ratio}</td>
                <td className="p-3.5 text-right font-mono text-rose-400">{mf.max_drawdown}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
