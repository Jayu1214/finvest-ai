"use client";
import React, { useState } from "react";
import { useTerminal } from "@/context/TerminalContext";
import { formatINR, formatPct, postAssistantQuery } from "@/lib/api";

export default function AssistantPage() {
  const { data, dark, geminiKey } = useTerminal();
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<Array<{ role: "user" | "assistant"; text: string }>>([
    {
      role: "assistant",
      text: "Welcome to FINVEST AI Research Assistant. Ask me to analyze any of the 30 NSE stocks (e.g., 'Analyze RELIANCE'), compare peers ('Compare HDFCBANK and ICICIBANK'), review RBI macro impact, or inspect portfolio risk. Grounded in dataset timestamp 2026-12-04 15:30 IST.",
    },
  ]);
  const card = dark ? "bg-[#0B0F17] border-slate-800" : "bg-white border-slate-200";

  const handleSend = async (promptText?: string) => {
    const q = (promptText || input).trim();
    if (!q || loading) return;
    setInput("");
    setMessages((prev) => [...prev, { role: "user", text: q }]);
    setLoading(true);

    const apiRes = await postAssistantQuery(q, geminiKey);
    if (apiRes && apiRes.answer) {
      setMessages((prev) => [...prev, { role: "assistant", text: `[${apiRes.engine}]\n${apiRes.answer}` }]);
      setLoading(false);
      return;
    }

    const ql = q.toLowerCase();
    const stocks = data.stocks || [];
    const recs = data.recommendations || [];
    const matched = stocks.filter((s: any) => ql.includes(s.symbol.toLowerCase()) || ql.includes(s.name.split(" ")[0].toLowerCase()));

    let reply = "";
    if (matched.length >= 2) {
      const [a, b] = matched;
      const ra = recs.find((r: any) => r.symbol === a.symbol);
      const rb = recs.find((r: any) => r.symbol === b.symbol);
      reply = `Comparative Research (${a.symbol} vs ${b.symbol} — As of 2026-12-04 15:30 IST):\n• ${a.symbol}: CMP ${formatINR(a.last_price)} (${formatPct(a.day_change_pct)}), P/E ${a.fundamentals.pe}x, ROE ${a.fundamentals.roe}%, 3Y EPS CAGR ${a.fundamentals.eps_growth_3y}%, DCF Est. ${formatINR(a.fundamentals.intrinsic_value_dcf)}, Multi-Factor Score ${ra?.overall_score}/100 (${ra?.classification}).\n• ${b.symbol}: CMP ${formatINR(b.last_price)} (${formatPct(b.day_change_pct)}), P/E ${b.fundamentals.pe}x, ROE ${b.fundamentals.roe}%, 3Y EPS CAGR ${b.fundamentals.eps_growth_3y}%, DCF Est. ${formatINR(b.fundamentals.intrinsic_value_dcf)}, Multi-Factor Score ${rb?.overall_score}/100 (${rb?.classification}).`;
    } else if (matched.length === 1) {
      const s = matched[0];
      const r = recs.find((x: any) => x.symbol === s.symbol);
      reply = `${s.name} (${s.symbol}) Research Dossier:\n• Price: ${formatINR(s.last_price)} (${formatPct(s.day_change_pct)}) | Market Cap: ₹${s.market_cap_cr.toLocaleString("en-IN")} Cr\n• Multi-Factor Score: ${r?.overall_score}/100 (${r?.classification})\n• Fundamentals: P/E ${s.fundamentals.pe}x, ROE ${s.fundamentals.roe}%, Operating Margin ${s.fundamentals.operating_margin}%, Base DCF ${formatINR(s.fundamentals.intrinsic_value_dcf)}\n• Reference Zones: Entry ₹${r?.trade_levels.entry_zone[0]}–₹${r?.trade_levels.entry_zone[1]} | Target 1 ₹${r?.trade_levels.target_1} | Stop Ref ₹${r?.trade_levels.stop_loss_reference}.`;
    } else if (ql.includes("portfolio") || ql.includes("risk")) {
      const ps = data.portfolio?.summary || {};
      reply = `Portfolio Risk Diagnostics:\n• Current Value: ${formatINR(ps.current_value)} (Unrealized P&L: ${formatINR(ps.unrealized_pnl)} / ${formatPct(ps.unrealized_pnl_pct)})\n• Portfolio Beta: ${ps.portfolio_beta} | Annualized Volatility: ${ps.annualized_volatility_pct}% | Sharpe Ratio: ${ps.sharpe_ratio} | 1-Day 95% VaR: ${formatINR(ps.var_95_1d)}.`;
    } else {
      const top5 = recs.slice(0, 5).map((r: any, i: number) => `${i + 1}. ${r.symbol} (${r.overall_score}/100 — ${r.classification}, CMP ${formatINR(r.last_price)})`).join("\n");
      reply = `Top Quantitative Research Setups (2026-12-04 15:30 IST):\n${top5}\nMacro Context: RBI Repo Rate at 6.00% (+50 bps), FY27E GDP upgraded to 7.50%.`;
    }

    setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
    setLoading(false);
  };

  return (
    <div className={`rounded-xl border p-5 flex flex-col h-[580px] ${card}`}>
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
        <div>
          <h2 className="text-base font-bold">RAG-Grounded AI Financial Research Assistant</h2>
          <p className="text-xs text-slate-400">Connected to FINVEST AI scoring, technical, fundamental, macro & portfolio engines.</p>
        </div>
        <div className="flex flex-wrap gap-1.5 text-xs">
          {["Compare HDFCBANK and ICICIBANK", "Analyze RELIANCE", "Evaluate portfolio risk"].map((q) => (
            <button key={q} onClick={() => handleSend(q)} className="px-2.5 py-1 rounded bg-blue-500/15 text-blue-300 hover:bg-blue-500/25">
              {q}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto py-4 space-y-3 text-xs">
        {messages.map((m, idx) => (
          <div key={idx} className={`p-3.5 rounded-xl whitespace-pre-line max-w-3xl ${m.role === "user" ? "bg-blue-600 text-white ml-auto" : "bg-slate-900 border border-slate-800 text-slate-200"}`}>
            {m.text}
          </div>
        ))}
      </div>

      <div className="pt-3 border-t border-slate-800 flex gap-2">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSend()}
          placeholder="Ask about any NSE stock, valuation, macro indicator, IPO, or portfolio risk..."
          className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs text-slate-100"
        />
        <button onClick={() => handleSend()} className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold">
          {loading ? "Thinking..." : "Ask Assistant"}
        </button>
      </div>
    </div>
  );
}
