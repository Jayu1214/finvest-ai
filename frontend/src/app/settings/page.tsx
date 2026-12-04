"use client";
import React from "react";
import { useTerminal } from "@/context/TerminalContext";

export default function SettingsPage() {
  const { dark, setDark, geminiKey, setGeminiKey } = useTerminal();
  const card = dark ? "bg-[#0B0F17] border-slate-800" : "bg-white border-slate-200";

  return (
    <div className={`rounded-xl border p-5 space-y-4 ${card}`}>
      <h2 className="text-lg font-bold">Platform Settings, API Keys & Compliance Controls</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 space-y-3">
          <div className="font-bold text-blue-400">Appearance & Optional Gemini API Key</div>
          <button onClick={() => setDark(!dark)} className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 font-semibold">
            Switch to {dark ? "Light Mode" : "Dark Institutional Mode"}
          </button>
          <div>
            <label className="block text-slate-400 mb-1">Optional Google Gemini API Key (for live LLM RAG synthesis)</label>
            <input
              type="password"
              value={geminiKey}
              onChange={(e) => setGeminiKey(e.target.value)}
              placeholder="AIzaSy..."
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100"
            />
          </div>
        </div>
        <div className="p-4 rounded-xl bg-slate-900/70 border border-slate-800 space-y-1.5">
          <div className="font-bold text-emerald-400">Hybrid Data Infrastructure Status</div>
          <p>Active Mode: <b>DEV SAMPLE SNAPSHOT (30 NSE Equities)</b></p>
          <p>Pluggable Provider Adapters: Twelve Data, Alpha Vantage, Zerodha Kite Connect, Upstox, Angel One SmartAPI, AMFI, Gemini AI.</p>
        </div>
      </div>
    </div>
  );
}
