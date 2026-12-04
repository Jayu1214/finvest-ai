"use client";
import React from "react";
import { useTerminal } from "@/context/TerminalContext";

export default function MacroPage() {
  const { data, dark } = useTerminal();
  const card = dark ? "bg-[#0B0F17] border-slate-800" : "bg-white border-slate-200";

  return (
    <div className={`rounded-xl border p-5 ${card}`}>
      <h2 className="text-lg font-bold mb-1">Indian Macroeconomic & RBI Monetary Policy Dashboard</h2>
      <p className="text-xs text-slate-400 mb-4">{data.macro?.source_attribution}</p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {(data.macro?.indicators || []).map((m: any) => (
          <div key={m.name} className="p-3.5 rounded-xl bg-slate-900/70 border border-slate-800">
            <div className="text-xs text-slate-400">{m.name}</div>
            <div className="text-lg font-bold font-mono text-blue-300 mt-1">{m.value}</div>
            <div className="text-[11px] font-mono text-amber-300 mt-0.5">{m.delta}</div>
            <p className="text-xs text-slate-300 mt-2">{m.impact}</p>
          </div>
        ))}
      </div>
      <h3 className="text-sm font-bold uppercase tracking-wider text-violet-400 mt-6 mb-3">Upcoming Macro & Policy Event Calendar</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
        {(data.macro?.event_calendar || []).map((ev: any) => (
          <div key={ev.event} className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 flex items-center justify-between">
            <div>
              <span className="font-mono text-blue-400 mr-2">{ev.date}</span>
              <span className="font-semibold">{ev.event}</span>
            </div>
            <span className="px-2 py-0.5 rounded bg-violet-500/15 text-violet-300">{ev.importance}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
