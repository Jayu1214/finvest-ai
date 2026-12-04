"use client";
import React, { useState } from "react";
import Link from "next/link";
import { useTerminal } from "@/context/TerminalContext";
import { formatINR } from "@/lib/api";

export default function WatchlistPage() {
  const { data, dark, watchlist, addToWatchlist, removeFromWatchlist } = useTerminal();
  const [newSym, setNewSym] = useState("TCS");
  const card = dark ? "bg-[#0B0F17] border-slate-800" : "bg-white border-slate-200";

  return (
    <div className={`rounded-xl border p-5 space-y-4 ${card}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">Monitored Research Watchlist ({watchlist.length})</h2>
        <div className="flex gap-2 text-xs">
          <select value={newSym} onChange={(e) => setNewSym(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5">
            {(data.stocks || []).map((s: any) => <option key={s.symbol} value={s.symbol}>{s.symbol}</option>)}
          </select>
          <button onClick={() => addToWatchlist(newSym)} className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold">+ Add Symbol</button>
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {watchlist.map((sym) => {
          const b = data.stock_bundles?.[sym];
          if (!b) return null;
          return (
            <div key={sym} className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 space-y-2">
              <div className="flex justify-between font-bold">
                <Link href={`/stocks/${sym}`} className="text-blue-400 hover:underline">{sym}</Link>
                <span className="font-mono">{formatINR(b.stock.last_price)}</span>
              </div>
              <div className="text-xs text-slate-400">{b.stock.name}</div>
              <div className="flex justify-between text-xs font-mono pt-1 border-t border-slate-800">
                <span className="text-emerald-400">Score: {b.recommendation.overall_score}/100</span>
                <button onClick={() => removeFromWatchlist(sym)} className="text-rose-400 hover:underline font-sans">Remove</button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
