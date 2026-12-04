"use client";
import React, { useState } from "react";
import { useTerminal } from "@/context/TerminalContext";

export default function AlertsPage() {
  const { data, dark, alerts, addAlert } = useTerminal();
  const [symbol, setSymbol] = useState("TCS");
  const [condition, setCondition] = useState("Price crosses ₹2,600 breakout zone");
  const card = dark ? "bg-[#0B0F17] border-slate-800" : "bg-white border-slate-200";

  return (
    <div className={`rounded-xl border p-5 space-y-4 ${card}`}>
      <h2 className="text-lg font-bold">Smart Price, Indicator & Event Alerts</h2>
      <div className="flex flex-wrap gap-2 text-xs">
        <select value={symbol} onChange={(e) => setSymbol(e.target.value)} className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2">
          {(data.stocks || []).map((s: any) => <option key={s.symbol} value={s.symbol}>{s.symbol}</option>)}
        </select>
        <input value={condition} onChange={(e) => setCondition(e.target.value)} className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2" />
        <button
          onClick={() => addAlert({ symbol, type: "Custom Rule", condition, channel: "In-App + Email" })}
          className="px-4 py-2 rounded-lg bg-emerald-600 text-white font-semibold"
        >
          Create Alert
        </button>
      </div>
      <div className="space-y-2 text-xs">
        {alerts.map((a) => (
          <div key={a.id} className="p-3 rounded-lg bg-slate-900/70 border border-slate-800 flex items-center justify-between">
            <div>
              <span className="font-bold text-blue-400 mr-2">{a.symbol}</span>
              <span className="px-2 py-0.5 rounded bg-slate-800 mr-2">{a.type}</span>
              <span>{a.condition}</span>
            </div>
            <span className="text-emerald-400 font-mono">{a.channel} • ACTIVE</span>
          </div>
        ))}
      </div>
    </div>
  );
}
