"use client";
import React, { useEffect, useState } from "react";
import { useTerminal } from "@/context/TerminalContext";
import { Sparkline } from "@/components/charts/Sparkline";
import { apiGet, formatINR } from "@/lib/api";

export default function MutualFundsPage() {
  const { data, dark } = useTerminal();
  const [sipMonthly, setSipMonthly] = useState(15000);
  const [sipYears, setSipYears] = useState(10);
  const [sipStepUp, setSipStepUp] = useState(10);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("ALL");
  const [sortBy, setSortBy] = useState("cagr_3y");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [funds, setFunds] = useState<any[]>(() => data.mutual_funds || []);
  const [totalAmfi, setTotalAmfi] = useState<number>(2500);
  const [loading, setLoading] = useState(false);

  const card = dark ? "bg-[#0B0F17] border-slate-800" : "bg-white border-slate-200";

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({ search, category, sort_by: sortBy, order: sortDir });
    apiGet<any>(`/api/mutual-funds?${params.toString()}`, 25000).then((res) => {
      if (active && res?.funds) {
        setFunds(res.funds);
        if (res.total_amfi_schemes) setTotalAmfi(res.total_amfi_schemes);
      }
      if (active) setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [search, category, sortBy, sortDir]);

  const toggleSort = (col: string) => {
    if (sortBy === col) setSortDir(sortDir === "desc" ? "asc" : "desc");
    else { setSortBy(col); setSortDir("desc"); }
  };

  const calcSIP = (annualRate: number) => {
    let invested = 0, corpus = 0, monthly = sipMonthly;
    const r = annualRate / 12 / 100;
    for (let y = 1; y <= sipYears; y++) {
      for (let m = 1; m <= 12; m++) {
        invested += monthly;
        corpus = (corpus + monthly) * (1 + r);
      }
      monthly *= (1 + sipStepUp / 100);
    }
    return { invested: Math.round(invested), corpus: Math.round(corpus), gains: Math.round(corpus - invested) };
  };

  const cons = calcSIP(9.0), mod = calcSIP(12.5), opt = calcSIP(15.5);

  return (
    <div className="space-y-5">
      <div className={`rounded-xl border p-5 ${card}`}>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs mb-4">
          <div>
            <label className="text-slate-400">Monthly SIP: <b>{formatINR(sipMonthly, 0)}</b></label>
            <input type="range" min={2000} max={100000} step={1000} value={sipMonthly} onChange={(e) => setSipMonthly(Number(e.target.value))} className="w-full mt-1" />
          </div>
          <div>
            <label className="text-slate-400">Duration: <b>{sipYears} Years</b></label>
            <input type="range" min={3} max={25} value={sipYears} onChange={(e) => setSipYears(Number(e.target.value))} className="w-full mt-1" />
          </div>
          <div>
            <label className="text-slate-400">Annual Step-Up: <b>{sipStepUp}%</b></label>
            <input type="range" min={0} max={20} value={sipStepUp} onChange={(e) => setSipStepUp(Number(e.target.value))} className="w-full mt-1" />
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono text-xs">
          {[
            ["Conservative (9.0% p.a.)", cons, "text-cyan-300"],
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

      <div className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3 ${card}`}>
        <div className="flex flex-wrap gap-2 flex-1 text-xs">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search all ${totalAmfi.toLocaleString("en-IN")}+ AMFI Direct-Growth schemes (e.g. Parag Parikh, Quant, Nippon, HDFC)...`}
            className="flex-1 min-w-[250px] rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-slate-100"
          />
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2">
            {["ALL", "Large Cap", "Mid Cap", "Small Cap", "Flexi", "Index", "ELSS", "Hybrid", "Debt"].map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <span className="text-xs font-mono text-emerald-400">{loading ? "Computing NAV metrics..." : `${totalAmfi.toLocaleString("en-IN")}+ Live AMFI Schemes`}</span>
      </div>

      <div className={`rounded-xl border overflow-x-auto ${card}`}>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 text-slate-400 uppercase select-none">
            <tr>
              <th className="p-3.5">Scheme (Direct Growth)</th>
              <th className="p-3.5">3Y NAV Curve</th>
              <th onClick={() => toggleSort("nav")} className="p-3.5 text-right cursor-pointer hover:text-cyan-300">Live NAV</th>
              <th onClick={() => toggleSort("cagr_1y")} className="p-3.5 text-right cursor-pointer hover:text-cyan-300">1Y CAGR</th>
              <th onClick={() => toggleSort("cagr_3y")} className="p-3.5 text-right cursor-pointer hover:text-cyan-300">3Y CAGR</th>
              <th onClick={() => toggleSort("cagr_5y")} className="p-3.5 text-right cursor-pointer hover:text-cyan-300">5Y CAGR</th>
              <th onClick={() => toggleSort("sharpe_ratio")} className="p-3.5 text-right cursor-pointer hover:text-cyan-300">Sharpe</th>
              <th onClick={() => toggleSort("sortino_ratio")} className="p-3.5 text-right cursor-pointer hover:text-cyan-300">Sortino</th>
              <th onClick={() => toggleSort("max_drawdown")} className="p-3.5 text-right cursor-pointer hover:text-cyan-300">Max DD</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {funds.map((mf: any) => (
              <tr key={mf.scheme_code} className="hover:bg-slate-800/40">
                <td className="p-3.5 font-semibold">{mf.name} <span className="block font-normal text-[11px] text-slate-400">{mf.category} • {mf.nav_date || "AMFI Live"}</span></td>
                <td className="p-3.5"><Sparkline values={mf.nav_history_sparkline} positive={true} width={76} height={24} /></td>
                <td className="p-3.5 text-right font-mono">{formatINR(mf.nav)}</td>
                <td className="p-3.5 text-right font-mono text-emerald-400">{mf.cagr_1y}%</td>
                <td className="p-3.5 text-right font-mono font-bold text-emerald-400">{mf.cagr_3y}%</td>
                <td className="p-3.5 text-right font-mono text-emerald-400">{mf.cagr_5y}%</td>
                <td className="p-3.5 text-right font-mono text-cyan-300">{mf.sharpe_ratio}</td>
                <td className="p-3.5 text-right font-mono text-violet-300">{mf.sortino_ratio}</td>
                <td className="p-3.5 text-right font-mono text-rose-400">{mf.max_drawdown}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
