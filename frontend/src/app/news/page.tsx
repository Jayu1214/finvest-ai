"use client";
import React, { useState } from "react";
import { useTerminal } from "@/context/TerminalContext";

export default function NewsPage() {
  const { data, dark } = useTerminal();
  const [sentiment, setSentiment] = useState("ALL");
  const card = dark ? "bg-[#0B0F17] border-slate-800" : "bg-white border-slate-200";
  const articles = data.news || [];
  const filtered = sentiment === "ALL" ? articles : articles.filter((a: any) => a.sentiment === sentiment);

  return (
    <div className="space-y-4">
      <div className={`rounded-xl border p-4 flex flex-wrap items-center justify-between gap-3 ${card}`}>
        <div>
          <h2 className="text-lg font-bold">Financial News & Entity Sentiment Engine</h2>
          <p className="text-xs text-slate-400">Permitted exchange disclosures & financial feeds mapped to NSE symbols. Sentiment is informational, not a return guarantee.</p>
        </div>
        <div className="flex gap-2 text-xs">
          {["ALL", "Positive", "Mixed", "Negative"].map((s) => (
            <button key={s} onClick={() => setSentiment(s)} className={`px-3 py-1.5 rounded-lg font-semibold ${sentiment === s ? "bg-blue-600 text-white" : "bg-slate-800 text-slate-300"}`}>
              {s}
            </button>
          ))}
        </div>
      </div>

      {filtered.map((n: any) => (
        <div key={n.id} className={`rounded-xl border p-5 ${card}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-400">{n.publisher} • {n.published_at}</span>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300">{n.category}</span>
              <span className={`px-2 py-0.5 rounded font-semibold ${n.sentiment === "Positive" ? "bg-emerald-500/15 text-emerald-400" : n.sentiment === "Negative" ? "bg-rose-500/15 text-rose-400" : "bg-amber-500/15 text-amber-300"}`}>
                {n.sentiment} ({n.sentiment_score}/100)
              </span>
            </div>
          </div>
          <h3 className="text-base font-bold mt-2">{n.headline}</h3>
          <p className="text-xs text-slate-300 mt-2 leading-relaxed">{n.ai_summary}</p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap gap-1.5">
              {n.related_symbols.map((sym: string) => (
                <span key={sym} className="px-2 py-0.5 rounded bg-blue-500/15 text-blue-300 font-mono">{sym}</span>
              ))}
            </div>
            <a href={n.source_url} target="_blank" rel="noreferrer" className="text-blue-400 hover:underline">Verify Original Source ↗</a>
          </div>
        </div>
      ))}
    </div>
  );
}
