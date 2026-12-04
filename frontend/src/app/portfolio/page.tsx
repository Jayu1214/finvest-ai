"use client";
import React from "react";
import Link from "next/link";
import { useTerminal } from "@/context/TerminalContext";
import { formatINR, formatPct } from "@/lib/api";

export default function PortfolioPage() {
  const { data, dark } = useTerminal();
  const card = dark ? "bg-[#0B0F17] border-slate-800" : "bg-white border-slate-200";
  const p = data.portfolio || {};
  const s = p.summary || {};

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 font-mono">
        <div className={`rounded-xl border p-4 ${card}`}>
          <div className="text-xs font-sans text-slate-400">Current Portfolio Value</div>
          <div className="text-xl font-bold mt-1">{formatINR(s.current_value)}</div>
          <div className="text-xs text-emerald-400 mt-0.5">Unrealized: {formatINR(s.unrealized_pnl)} ({formatPct(s.unrealized_pnl_pct)})</div>
        </div>
        <div className={`rounded-xl border p-4 ${card}`}>
          <div className="text-xs font-sans text-slate-400">Total Invested</div>
          <div className="text-xl font-bold text-blue-400 mt-1">{formatINR(s.total_invested)}</div>
          <div className="text-xs text-slate-400 mt-0.5">Dividends: {formatINR(s.dividends_received)}</div>
        </div>
        <div className={`rounded-xl border p-4 ${card}`}>
          <div className="text-xs font-sans text-slate-400">Sharpe / Portfolio Beta</div>
          <div className="text-xl font-bold text-violet-400 mt-1">{s.sharpe_ratio} / {s.portfolio_beta}</div>
          <div className="text-xs text-slate-400 mt-0.5">Ann. Vol: {s.annualized_volatility_pct}%</div>
        </div>
        <div className={`rounded-xl border p-4 ${card}`}>
          <div className="text-xs font-sans text-slate-400">Historical Max Drawdown</div>
          <div className="text-xl font-bold text-rose-400 mt-1">{s.max_drawdown_pct}%</div>
          <div className="text-xs text-slate-400 mt-0.5">Realized P&L: {formatINR(s.realized_pnl)}</div>
        </div>
      </div>

      <div className={`rounded-xl border overflow-x-auto ${card}`}>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-800 text-slate-400 uppercase">
            <tr>
              <th className="p-3.5">Holding</th>
              <th className="p-3.5">Sector</th>
              <th className="p-3.5 text-right">Qty</th>
              <th className="p-3.5 text-right">Avg Cost</th>
              <th className="p-3.5 text-right">LTP</th>
              <th className="p-3.5 text-right">Current Value</th>
              <th className="p-3.5 text-right">Unrealized P&L</th>
              <th className="p-3.5 text-right">Weight</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70 font-mono">
            {(p.holdings || []).map((h: any) => (
              <tr key={h.symbol}>
                <td className="p-3.5 font-sans font-bold text-blue-400"><Link href={`/stocks/${h.symbol}`} className="hover:underline">{h.symbol}</Link></td>
                <td className="p-3.5 font-sans">{h.sector}</td>
                <td className="p-3.5 text-right">{h.quantity}</td>
                <td className="p-3.5 text-right">{formatINR(h.avg_buy_price)}</td>
                <td className="p-3.5 text-right">{formatINR(h.current_price)}</td>
                <td className="p-3.5 text-right font-semibold">{formatINR(h.current_value)}</td>
                <td className={`p-3.5 text-right ${h.unrealized_pnl >= 0 ? "text-emerald-400" : "text-rose-400"}`}>
                  {formatINR(h.unrealized_pnl)} ({formatPct(h.unrealized_pnl_pct)})
                </td>
                <td className="p-3.5 text-right">{h.weight_pct}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
