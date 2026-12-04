"use client";
import React, { useState } from "react";
import { useTerminal } from "@/context/TerminalContext";

export default function IPOPage() {
  const { data, dark } = useTerminal();
  const [statusFilter, setStatusFilter] = useState("ALL");
  const card = dark ? "bg-[#0B0F17] border-slate-800" : "bg-white border-slate-200";
  const ipos = (data.ipos || []).filter((i: any) => statusFilter === "ALL" || i.status === statusFilter);

  return (
    <div className="space-y-4">
      <div className={`rounded-xl border p-5 flex flex-wrap items-center justify-between gap-3 ${card}`}>
        <div>
          <h2 className="text-lg font-bold">Mainboard & SME IPO Research Intelligence</h2>
          <p className="text-xs text-slate-400 mt-0.5">Evaluates DRHP fundamentals, Fresh Issue vs OFS mix, peer P/E, and QIB/NII/Retail subscription. Listing gains are never guaranteed.</p>
        </div>
        <div className="flex gap-2 text-xs">
          {["ALL", "Open", "Upcoming", "Recently Closed", "Listed"].map((st) => (
            <button key={st} onClick={() => setStatusFilter(st)} className={`px-3 py-1.5 rounded-lg font-semibold ${statusFilter === st ? "bg-blue-600 text-white" : "bg-slate-800 text-slate-300"}`}>
              {st}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {ipos.map((ipo: any) => (
          <div key={ipo.id} className={`rounded-xl border p-5 ${card}`}>
            <div className="flex items-start justify-between">
              <div>
                <span className="text-xs px-2 py-0.5 rounded bg-blue-500/15 text-blue-300 font-semibold mr-2">{ipo.segment}</span>
                <span className="text-xs px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-semibold">{ipo.status}</span>
                <h3 className="text-base font-bold mt-2">{ipo.company}</h3>
                <p className="text-xs text-slate-400">{ipo.sector} • Open: {ipo.open_date} to {ipo.close_date}</p>
              </div>
              <div className="text-right font-mono">
                <div className="text-lg font-bold text-violet-400">{ipo.research_score}/100</div>
                <div className="text-[11px] text-slate-400">Research Score</div>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-xs font-mono bg-slate-900/70 p-3 rounded-lg">
              <div>Band: ₹{ipo.price_band[0]}–{ipo.price_band[1]}</div>
              <div>Lot: {ipo.lot_size} sh</div>
              <div>Size: ₹{ipo.issue_size_cr} Cr</div>
              <div>P/E: {ipo.pe_post_issue}x (Peer {ipo.peer_avg_pe}x)</div>
              <div>ROE: {ipo.roe_pct}%</div>
              <div>Sub: {ipo.subscription.total}x</div>
            </div>
            <p className="mt-2.5 text-xs text-slate-300"><b>Objectives:</b> {ipo.objectives}</p>
            <p className="mt-1 text-xs text-rose-300/90"><b>Key Risk:</b> {ipo.key_risks}</p>
            <div className="mt-2 text-[11px] text-amber-300 bg-amber-500/10 px-2.5 py-1 rounded">
              Unofficial GMP Ref: +{ipo.unofficial_gmp_pct}% — {ipo.gmp_disclaimer}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
